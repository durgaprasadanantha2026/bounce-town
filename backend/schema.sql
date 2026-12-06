CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      varchar(24)  NOT NULL UNIQUE CHECK (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  email         varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text         NOT NULL,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE levels (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id  uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       varchar(80) NOT NULL,
  slug        char(10)    NOT NULL UNIQUE CHECK (slug ~ '^[0-9A-Za-z]{10}$'),
  level_json  jsonb       NOT NULL,
  is_official boolean     NOT NULL DEFAULT false,
  is_public   boolean     NOT NULL DEFAULT true,
  plays_count int         NOT NULL DEFAULT 0 CHECK (plays_count >= 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX levels_list_idx ON levels (is_official, is_public, created_at DESC);

CREATE TABLE scores (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id       uuid  NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  user_id        uuid  NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  score          int   NOT NULL CHECK (score >= 0),
  shots_used     int   NOT NULL CHECK (shots_used BETWEEN 1 AND 25),
  max_combo      int   NOT NULL CHECK (max_combo BETWEEN 1 AND 20),
  duration_ms    int   NOT NULL CHECK (duration_ms > 0),
  input_log_json jsonb NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scores_lb_idx ON scores (level_id, score DESC, shots_used ASC, created_at ASC);

-- family_id is an addition to the spec: needed to revoke a whole token family on reuse.
CREATE TABLE refresh_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id  uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_family_idx ON refresh_tokens (family_id);
