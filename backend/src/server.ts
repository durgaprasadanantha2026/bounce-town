import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { z, ZodError } from 'zod';
import { Pool, PoolClient } from 'pg';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import pino from 'pino';

declare module 'express-serve-static-core' {
  interface Request { uid?: string; rid?: string }
}

/* ---------- config (fail fast) ---------- */
const PROD = process.env.NODE_ENV === 'production';
const need = (k: string, min = 1): string => {
  const v = process.env[k];
  if (!v || v.length < min) { console.error(`Missing or weak env var: ${k}`); process.exit(1); }
  return v;
};
const ACCESS_SECRET = need('JWT_ACCESS_SECRET', 32);
const REFRESH_SECRET = need('JWT_REFRESH_SECRET', 32);
const DATABASE_URL = need('DATABASE_URL');
const ORIGINS = need('CORS_ORIGIN').split(',').map(s => s.trim()).filter(Boolean);
if (ORIGINS.includes('*')) { console.error('CORS_ORIGIN must be an explicit allowlist'); process.exit(1); }

const log = pino({
  redact: { paths: ['req.headers.authorization', 'req.headers.cookie', 'password', '*.password', 'token', '*.token'], censor: '[redacted]' },
});
const pool = new Pool({ connectionString: DATABASE_URL, max: 10, statement_timeout: 5000 });

/* ---------- schemas (shared contract with the frontend) ---------- */
const num = (a: number, b: number) => z.number().min(a).max(b);
const GIZMO_TYPES = ['round_bumper', 'trampoline_plank', 'boost_ring', 'portal_pair', 'gravity_well', 'spinner_bar', 'target_bell', 'hazard_spike'] as const;
const PARAMS = {
  round_bumper: z.object({ radius: num(20, 60), bounceForce: num(400, 1600), points: num(50, 500) }).strict(),
  trampoline_plank: z.object({ width: num(60, 240), height: z.literal(18), restitution: num(1.1, 2.2) }).strict(),
  boost_ring: z.object({ radius: z.literal(36), boostSpeed: num(600, 1800) }).strict(),
  portal_pair: z.object({ pairId: z.enum(['A', 'B', 'C']), radius: z.literal(30), exitAngleDeg: num(0, 360) }).strict(),
  gravity_well: z.object({ radius: num(80, 220), strength: num(-1200, 1200) }).strict(),
  spinner_bar: z.object({ length: num(80, 200), angularSpeedDeg: num(-360, 360) }).strict(),
  target_bell: z.object({ radius: num(24, 40), requiredHits: z.number().int().min(1).max(3), points: z.literal(500) }).strict(),
  hazard_spike: z.object({ radius: num(24, 120) }).strict(),
};
const gizmo = z.object({
  id: z.string().regex(/^[\w-]{1,32}$/),
  type: z.enum(GIZMO_TYPES),
  x: num(0, 1200), y: num(0, 720), angleDeg: num(0, 360),
  params: z.record(z.string(), z.unknown()),
}).strict().superRefine((g, ctx) => {
  if (!PARAMS[g.type].safeParse(g.params).success) ctx.addIssue({ code: 'custom', message: 'bad params', path: ['params'] });
});
const levelJson = z.object({
  schemaVersion: z.literal(1),
  title: z.string().min(1).max(80),
  mode: z.enum(['challenge', 'sandbox']),
  parShots: z.number().int().min(1).max(20),
  mutator: z.enum(['normal', 'moon_gravity', 'super_jelly', 'turbo_chaos']),
  arena: z.object({ width: z.literal(1200), height: z.literal(720) }).strict(),
  launcher: z.object({ x: num(0, 1200), y: num(0, 720), maxPower: num(200, 1400) }).strict(),
  gizmos: z.array(gizmo).max(60),
}).strict().superRefine((l, ctx) => {
  const ids = new Set<string>(); const pairs: Record<string, number> = {};
  for (const g of l.gizmos) {
    if (ids.has(g.id)) ctx.addIssue({ code: 'custom', message: 'duplicate id' });
    ids.add(g.id);
    if (g.type === 'portal_pair') { const k = String(g.params.pairId); pairs[k] = (pairs[k] ?? 0) + 1; }
  }
  if (Object.values(pairs).some(n => n !== 2)) ctx.addIssue({ code: 'custom', message: 'each portal pair needs exactly 2 rings' });
});
type Level = z.infer<typeof levelJson>;

const registerBody = z.object({
  username: z.string().regex(/^[a-zA-Z0-9_]{3,24}$/),
  email: z.string().email().max(254).transform(s => s.toLowerCase()),
  password: z.string().min(10).max(128).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/),
}).strict();
const loginBody = z.object({ email: z.string().email().max(254).transform(s => s.toLowerCase()), password: z.string().min(1).max(128) }).strict();
const levelBody = z.object({ levelJson, isPublic: z.boolean().optional() }).strict();
const scoreBody = z.object({
  score: z.number().int().min(0).max(1_000_000),
  shotsUsed: z.number().int().min(1).max(25),
  maxCombo: z.number().int().min(1).max(20),
  durationMs: z.number().int().min(1).max(3_600_000),
  inputLog: z.array(z.object({ angleDeg: num(-360, 360), power: num(0, 1400), timestampMs: z.number().int().min(0) }).strict()).min(1).max(20),
}).strict();
type ScoreBody = z.infer<typeof scoreBody>;
const SLUG = z.string().regex(/^[0-9A-Za-z]{10}$/);
const UUID = z.string().uuid();
const listQuery = z.object({
  tab: z.enum(['official', 'community']).default('community'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
}).strict();

/* ---------- helpers ---------- */
const COOKIE = 'bt_rt';
const cookieOpts = { httpOnly: true, secure: PROD, sameSite: 'strict' as const, path: '/api/auth', maxAge: 30 * 864e5 };
const hashRt = (t: string) => crypto.createHmac('sha256', REFRESH_SECRET).update(t).digest('hex');
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const newSlug = () => Array.from({ length: 10 }, () => B62[crypto.randomInt(62)]).join('');
const accessFor = (uid: string) => jwt.sign({}, ACCESS_SECRET, { algorithm: 'HS256', subject: uid, expiresIn: '15m', issuer: 'bounce-town' });
const pgCode = (e: unknown) => (e as { code?: string }).code;
const ah = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };
type Q = { query: (t: string, p: unknown[]) => Promise<unknown> };
async function insertRefresh(c: Q, uid: string, family: string): Promise<string> {
  const t = crypto.randomBytes(32).toString('hex');
  await c.query("INSERT INTO refresh_tokens(user_id,family_id,token_hash,expires_at) VALUES($1,$2,$3,now() + interval '30 days')", [uid, family, hashRt(t)]);
  return t;
}

/* Anti-cheat: heuristic plausibility checks; a recorded-replay verifier would be stronger. */
function plausible(lv: Level, b: ScoreBody): boolean {
  const n = b.inputLog.length;
  if (b.shotsUsed !== n || n < 1 || n > lv.parShots + 5) return false;
  if (b.inputLog.some(s => s.power > lv.launcher.maxPower)) return false;
  if (b.durationMs < n * 300) return false;
  for (let i = 0; i < n; i++) {
    const t = b.inputLog[i].timestampMs;
    if (t > b.durationMs) return false;
    if (i > 0 && t - b.inputLog[i - 1].timestampMs < 300) return false;
  }
  const bells = lv.gizmos.filter(g => g.type === 'target_bell');
  if (bells.length === 0) return false;
  const bellMax = bells.reduce((a, g) => a + Number(g.params.points), 0) * 20;
  const bumpPts = Math.max(0, ...lv.gizmos.filter(g => g.type === 'round_bumper').map(g => Number(g.params.points)));
  const cap = bellMax + bumpPts * 20 * Math.floor(b.durationMs / 80); // at most ~12 bumper hits per second
  return b.score <= cap;
}

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
app.use((req, res, next) => {
  req.rid = crypto.randomUUID();
  const t0 = Date.now();
  res.on('finish', () => log.info({ rid: req.rid, method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - t0 }, 'req'));
  next();
});
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  frameguard: { action: 'deny' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.use(cors({ origin: (o, cb) => cb(null, !o || ORIGINS.includes(o)), credentials: true }));
app.use(express.json({ limit: '128kb' }));
app.use(cookieParser());

const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false });

const auth = (req: Request, res: Response, next: NextFunction) => {
  const h = req.headers.authorization;
  try {
    const p = jwt.verify(h?.startsWith('Bearer ') ? h.slice(7) : '', ACCESS_SECRET, { algorithms: ['HS256'], issuer: 'bounce-town' }) as jwt.JwtPayload;
    if (typeof p.sub !== 'string') throw new Error('no sub');
    req.uid = p.sub; next();
  } catch { res.status(401).json({ error: 'Unauthorized' }); }
};

let DUMMY_HASH = '';

app.get('/healthz', ah(async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
}));

/* ----- auth ----- */
app.post('/api/auth/register', authLimiter, ah(async (req, res) => {
  const b = registerBody.parse(req.body);
  const hash = await argon2.hash(b.password); // argon2id by default
  try {
    await pool.query('INSERT INTO users(username,email,password_hash) VALUES($1,$2,$3)', [b.username, b.email, hash]);
  } catch (e) { if (pgCode(e) !== '23505') throw e; } // duplicate: same 201, no account enumeration
  res.status(201).json({ ok: true });
}));

app.post('/api/auth/login', authLimiter, ah(async (req, res) => {
  const b = loginBody.parse(req.body);
  const { rows } = await pool.query('SELECT id,password_hash FROM users WHERE email=$1', [b.email]);
  const u = rows[0];
  const ok = await argon2.verify(u ? u.password_hash : DUMMY_HASH, b.password).catch(() => false);
  if (!u || !ok) return void res.status(401).json({ error: 'Invalid credentials' });
  const t = await insertRefresh(pool, u.id, crypto.randomUUID());
  res.cookie(COOKIE, t, cookieOpts).json({ accessToken: accessFor(u.id) });
}));

app.post('/api/auth/refresh', ah(async (req, res) => {
  const t = req.cookies?.[COOKIE];
  const deny = () => { res.clearCookie(COOKIE, { path: '/api/auth' }); res.status(401).json({ error: 'Unauthorized' }); };
  if (typeof t !== 'string' || t.length !== 64) return void deny();
  const c: PoolClient = await pool.connect();
  let uid: string | null = null; let next: string | null = null;
  try {
    await c.query('BEGIN');
    const { rows } = await c.query('SELECT id,user_id,family_id,expires_at,revoked_at FROM refresh_tokens WHERE token_hash=$1 FOR UPDATE', [hashRt(t)]);
    const row = rows[0];
    if (row) {
      if (row.revoked_at) {
        await c.query('UPDATE refresh_tokens SET revoked_at=now() WHERE family_id=$1 AND revoked_at IS NULL', [row.family_id]);
        log.warn({ rid: req.rid, uid: row.user_id }, 'refresh token reuse detected; family revoked');
      } else if (new Date(row.expires_at) > new Date()) {
        await c.query('UPDATE refresh_tokens SET revoked_at=now() WHERE id=$1', [row.id]);
        next = await insertRefresh(c, row.user_id, row.family_id);
        uid = row.user_id;
      }
    }
    await c.query('COMMIT');
  } catch (e) { await c.query('ROLLBACK').catch(() => undefined); throw e; } finally { c.release(); }
  if (!uid || !next) return void deny();
  res.cookie(COOKIE, next, cookieOpts).json({ accessToken: accessFor(uid) });
}));

app.post('/api/auth/logout', ah(async (req, res) => {
  const t = req.cookies?.[COOKIE];
  if (typeof t === 'string' && t.length === 64) await pool.query('UPDATE refresh_tokens SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL', [hashRt(t)]);
  res.clearCookie(COOKIE, { path: '/api/auth' }).status(204).end();
}));

/* ----- levels ----- */
app.get('/api/levels', ah(async (req, res) => {
  const q = listQuery.parse(req.query);
  const { rows } = await pool.query(
    `SELECT l.slug, l.title, l.is_official AS "isOfficial", l.plays_count AS "playsCount", l.created_at AS "createdAt", u.username AS creator
       FROM levels l JOIN users u ON u.id = l.creator_id
      WHERE l.is_public AND l.is_official = $1 ORDER BY l.created_at DESC LIMIT $2 OFFSET $3`,
    [q.tab === 'official', q.limit, q.offset]);
  res.json({ levels: rows });
}));

app.get('/api/levels/:slug', ah(async (req, res) => {
  const slug = SLUG.parse(req.params.slug);
  const { rows } = await pool.query('SELECT slug,title,is_official AS "isOfficial",level_json AS "levelJson" FROM levels WHERE slug=$1 AND is_public', [slug]);
  if (!rows[0]) return void res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
}));

app.post('/api/levels', apiLimiter, auth, ah(async (req, res) => {
  const b = levelBody.parse(req.body); // is_official / creator_id are never read from the body
  for (let i = 0; i < 5; i++) {
    const slug = newSlug();
    try {
      const { rows } = await pool.query(
        'INSERT INTO levels(creator_id,title,slug,level_json,is_public) VALUES($1,$2,$3,$4,$5) RETURNING id,slug',
        [req.uid, b.levelJson.title, slug, JSON.stringify(b.levelJson), b.isPublic ?? true]);
      return void res.status(201).json(rows[0]);
    } catch (e) { if (pgCode(e) !== '23505') throw e; }
  }
  throw new Error('slug generation failed');
}));

app.put('/api/levels/:id', apiLimiter, auth, ah(async (req, res) => {
  const id = UUID.parse(req.params.id); const b = levelBody.parse(req.body);
  const { rows } = await pool.query(
    'UPDATE levels SET title=$3, level_json=$4, is_public=COALESCE($5,is_public), updated_at=now() WHERE id=$1 AND creator_id=$2 RETURNING slug',
    [id, req.uid, b.levelJson.title, JSON.stringify(b.levelJson), b.isPublic ?? null]);
  if (!rows[0]) return void res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
}));

app.delete('/api/levels/:id', apiLimiter, auth, ah(async (req, res) => {
  const id = UUID.parse(req.params.id);
  const r = await pool.query('DELETE FROM levels WHERE id=$1 AND creator_id=$2', [id, req.uid]);
  if (!r.rowCount) return void res.status(404).json({ error: 'Not found' });
  res.status(204).end();
}));

/* ----- scores ----- */
app.get('/api/levels/:slug/leaderboard', ah(async (req, res) => {
  const slug = SLUG.parse(req.params.slug);
  const { rows } = await pool.query(
    `SELECT ROW_NUMBER() OVER (ORDER BY score DESC, shots_used ASC, created_at ASC)::int AS rank,
            username, score, shots_used AS "shotsUsed", max_combo AS "maxCombo"
       FROM (SELECT DISTINCT ON (s.user_id) u.username, s.score, s.shots_used, s.max_combo, s.created_at
               FROM scores s JOIN levels l ON l.id = s.level_id JOIN users u ON u.id = s.user_id
              WHERE l.slug = $1 AND l.is_public
              ORDER BY s.user_id, s.score DESC, s.shots_used ASC, s.created_at ASC) best
      ORDER BY rank LIMIT 20`, [slug]);
  res.json({ leaderboard: rows });
}));

app.post('/api/levels/:slug/scores', apiLimiter, auth, ah(async (req, res) => {
  const slug = SLUG.parse(req.params.slug); const b = scoreBody.parse(req.body);
  const { rows } = await pool.query('SELECT id,level_json FROM levels WHERE slug=$1 AND is_public', [slug]);
  if (!rows[0]) return void res.status(404).json({ error: 'Not found' });
  const lv = levelJson.safeParse(rows[0].level_json);
  if (!lv.success || !plausible(lv.data, b)) return void res.status(400).json({ error: 'Invalid submission' });
  await pool.query(
    'INSERT INTO scores(level_id,user_id,score,shots_used,max_combo,duration_ms,input_log_json) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [rows[0].id, req.uid, b.score, b.shotsUsed, b.maxCombo, b.durationMs, JSON.stringify(b.inputLog)]);
  res.status(201).json({ ok: true });
}));

/* ----- errors ----- */
app.use((_req, res) => { res.status(404).json({ error: 'Not found' }); });
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const e = err as { type?: string; status?: number };
  if (err instanceof ZodError) return void res.status(400).json({ error: 'Invalid request' });
  if (e.type === 'entity.too.large') return void res.status(413).json({ error: 'Payload too large' });
  if (e.type === 'entity.parse.failed') return void res.status(400).json({ error: 'Invalid request' });
  log.error({ rid: req.rid, err }, 'unhandled error');
  res.status(500).json({ error: 'Internal server error' });
});

/* ----- start ----- */
argon2.hash(crypto.randomBytes(16).toString('hex')).then(h => {
  DUMMY_HASH = h;
  const server = app.listen(Number(process.env.PORT ?? 3000), () => log.info('listening'));
  const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
});
