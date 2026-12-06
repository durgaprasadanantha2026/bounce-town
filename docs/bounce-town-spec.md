# BOUNCE TOWN — Complete 2D Entertaining Arcade Concept, Figma UI/UX & Master Build Prompt

## 1. Concept Overview: Why **BOUNCE TOWN** Is Instantly Entertaining
**BOUNCE TOWN** is a **2D Chaotic Physics Toybox & Trick-Shot Mini-Arcade** built for immediate fun within three seconds of landing on the page. Instead of dry menus or steep tutorials, visitors aim a slingshot, fire expressive bouncy pucks into a Saturday-morning comic arena, trigger chain reactions across bumpers, portals, gravity wells, and spinners, rack up musical combo multipliers, and build/share their own ridiculous contraptions.

### Core Entertainment Pillars
* **Immediate Tactile Play:** Click-and-drag slingshot aiming with dotted trajectory preview, squash-and-stretch impact physics, micro hit-stop, screen-shake, and confetti explosions.
* **Procedural Web Audio Juice:** Built-in Web Audio API synthesizer plays velocity-scaled boings, portal whooshes, and ascending pentatonic chimes as combos climb (`x1` to `x20`)—no external audio files required.
* **Two Ways to Play:**
  * **Challenge Mode:** 10 handcrafted trick-shot levels with par shot targets, 3-star ratings, and verified leaderboards.
  * **Sandbox Toybox Mode:** Drag, drop, rotate, and wire up gizmos freely, toggle **Chaos Mutators** (*Normal*, *Moon Gravity*, *Super Jelly*, *Turbo Chaos*), and publish playable share links.

---

## 2. Figma UI/UX Design Specification
Build the complete design system and interactive prototypes in **Figma** before writing application code so every token, auto-layout frame, outline stroke, and interactive state matches 1:1 in production.

### A. Art Direction & Visual Identity
* **Aesthetic:** Tactile Neo-Arcade / Saturday-Morning Comic Vector.
* **Line & Shadow Language:** Crisp `2.5px` dark ink outlines (`#111827`) with hard offset comic shadows (`4px 4px 0px #111827`) on buttons, cards, and gizmos against a deep indigo arena canvas.
* **Expressive Bouncer Character:** Playable puck/orb features dynamic 2D procedural eyes tracking velocity direction, normal-aligned squash-and-stretch deformation on bounce, and reactive facial states (`Idle`, `Excited` on `>= 3x` combo, `Dizzy` on heavy spin/impacts, `Victory` on level clear).

### B. Figma Frames & Auto-Layout Structure
Design three responsive frames using Figma Auto Layout (`Shift + A`) and Variables:
1. **Desktop Primary:** `1440 x 900`
2. **Tablet Landscape:** `1024 x 768`
3. **Mobile Portrait:** `390 x 844` (bottom drawer toybox + touch slingshot controls)

#### Desktop (`1440 x 900`) Zone Breakdown
* **Top Arcade HUD Bar (`56px` fixed height, `#1A1633` fill, `2px` bottom border `#111827`):**
  * **Left (`10px` gap):** **BOUNCE TOWN** logo badge, Mode Pill Switcher (**Challenge** / **Sandbox**), Level Selector dropdown (`Level 1–10` or `Community`).
  * **Center (`16px` gap):** Live **Score** (`tabular-nums`), **Combo Badge** (`x1`–`x20` with spring scale variant), **Shots / Par** counter (`Shots: 1 / 3`).
  * **Right (`10px` gap):** **Chaos Mutator** selector (`Normal`, `Moon Gravity`, `Super Jelly`, `Turbo Chaos`), **Audio Mute/Unmute** toggle, **Save / Share** button, **Player Account** pill.
* **Left Toybox Dock (`232px` width in Sandbox/Edit mode; auto-collapses to `48px` icon rail during active shot flight):**
  * Grouped into **Launchers**, **Gizmos**, and **Goals & Hazards** (`16px` section spacing, `8px` card gap).
  * Each Gizmo Card contains: `28x28` vector icon, Gizmo Name (`13px` Bold), and 1-line fun behavior tag (`11px` `#CBD5E1`). Supports drag-to-arena and click-to-spawn.
* **Center 2D Arena Canvas (`flex: 1`, `#131026` fill):**
  * Subtle diagonal arcade grid (`#221D42`) with soft camera-shake parallax.
  * Rounded arena walls with corner bumpers, glowing hazard zones, and animated target bells.
  * **Slingshot Reticle:** Dragging from launcher renders an `8`-dot parabolic trajectory preview + power ring (`#22D3EE` -> `#FACC15` -> `#F43F5E`).
  * **Sandbox Selection Gizmo Box:** Dashed `#FACC15` selection ring with a top **Rotate Handle** (`15°` snap) and corner **Delete (`X`)** badge.
* **Right Inspector / Leaderboard Drawer (`260px` width, collapsible):**
  * **Sandbox Selection State:** Gizmo rotation angle input, bounce/force slider, color variant swatches, and **Delete Gizmo** button.
  * **Challenge / Default State:** Top 10 **Level Leaderboard** (`Rank`, `Username`, `Score`, `Shots`, `Max Combo`) + **Watch Best Replay** button.
* **Bottom Action & Chaos Strip (`36px` height, `#1A1633` fill, `2px` top border `#111827`):**
  * **Left:** **Reset Shot (`R`)**, **Clear Arena**, **Slow-Mo Toggle (`0.35x` / `Shift`)**.
  * **Center:** Live arcade announcer ticker (e.g., *"TRIPLE BANK SHOT! +450"*, *"PINBALL WIZARD!"*, *"OOPS — SPIKED!"*).
  * **Right:** **Undo (`Ctrl/Cmd+Z`)**, **Redo (`Ctrl/Cmd+Y`)**, **Export / Import Level JSON**.

### C. Figma Variables (Color & Typography Tokens)
Create a Figma Variable Collection named `BounceTown_Tokens`:

| Token Name | Hex Value | Role / Usage |
| :--- | :--- | :--- |
| `bg/arena` | `#131026` | Main 2D physics canvas fill |
| `bg/arena-grid` | `#221D42` | Subtle arcade background pattern |
| `bg/hud` | `#1A1633` | Top HUD bar, bottom strip, side panels |
| `bg/card` | `#26204B` | Toybox gizmo cards, leaderboard rows, modals |
| `ink/outline` | `#111827` | `2.5px` vector outlines and comic drop shadows |
| `text/primary` | `#F8FAFC` | Primary headings, labels, active scores |
| `text/muted` | `#CBD5E1` | Secondary hints, subtitles, metadata |
| `accent/yellow` | `#FACC15` | Primary CTA buttons, combo multipliers, selection rings |
| `accent/pink` | `#F43F5E` | Round bumpers, hazard spikes, high-energy hits |
| `accent/cyan` | `#22D3EE` | Portals, boost rings, slingshot trajectory dots |
| `accent/mint` | `#34D399` | Target bells, goal zones, victory banners |
| `accent/purple` | `#A855F7` | Gravity wells, active Chaos Mutator indicator |

* **Typography Styles in Figma:**
  * `Display / Logo & Callouts`: **Fredoka** or **Space Grotesk** — `700 Bold`, uppercase tracking `+0.04em`.
  * `UI / Body & Controls`: **Inter** — `500 Medium` / `600 SemiBold`.
  * `Mono / Score & HUD`: **JetBrains Mono** — `700 Bold` with `tabular-nums` enabled.

### D. Figma Component Sets & Interactive Prototypes
* **Component Variants:** Build every button, gizmo card, toggle, and modal with 5 states: `Default`, `Hover` (`-2px` Y lift), `Pressed` (`+2px` X/Y shift into shadow), `Active/Selected`, and `Disabled`.
* **4 Prototype Flows (`120ms–200ms` spring easing):**
  1. **Instant Play Loop:** Land on Level 1 -> drag slingshot -> bounce off 3 bumpers -> ring target bells -> Victory confetti modal + score submission.
  2. **Sandbox Creation:** Switch to Sandbox -> drag bumper, portal pair, and gravity well onto arena -> rotate -> click **Test Launch** -> toggle **Moon Gravity**.
  3. **Leaderboard & Replay:** Open right drawer -> inspect Top 10 -> click **Watch Best Replay** to watch recorded shot parameters execute deterministically.
  4. **Save & Share:** Save custom arena -> copy generated short URL slug -> open in public play view.

---

## 3. Physics Engine, Procedural Audio & 8 Interactive Gizmos

### A. Deterministic Fixed-Timestep 2D Physics Engine
* **Fixed Timestep:** Run physics at `FIXED_DT = 1 / 60` sec (clamping frame delta at `0.1s` max) with `4` collision sub-steps per tick so high-velocity pucks never tunnel through thin paddles or arena walls.
* **Chaos Mutators:**
  * `normal`: Standard gravity (`980 px/s²`), `1.0x` restitution.
  * `moon_gravity`: Low gravity (`320 px/s²`), floaty long-arc trick shots.
  * `super_jelly`: Multiplies all gizmo restitution by `1.35x` for wild pinball chains.
  * `turbo_chaos`: `1.4x` simulation speed + periodic random gravity pulses every `4s`.
* **Game Feel & Juice:**
  * Normal-aligned squash-and-stretch deformation (`140ms` spring recovery).
  * Micro hit-stop (`25ms`) on `>= 5x` combo impacts + decaying trauma-based screen shake.
  * Object-pooled spark particles, expanding shockwave rings, and velocity ribbon trails.

### B. Shared Level & Contraption Schema (JSON)
All built-in levels, sandbox creations, exports, and API payloads must strictly conform to this schema:
```json
{
  "schemaVersion": 1,
  "title": "Pinball Alley",
  "mode": "challenge",
  "parShots": 3,
  "mutator": "normal",
  "arena": { "width": 1200, "height": 720 },
  "launcher": { "x": 140, "y": 560, "maxPower": 1400 },
  "gizmos": [
    {
      "id": "gz_1",
      "type": "round_bumper",
      "x": 480,
      "y": 320,
      "angleDeg": 0,
      "params": { "radius": 34, "bounceForce": 950, "points": 100 }
    },
    {
      "id": "gz_2",
      "type": "target_bell",
      "x": 960,
      "y": 240,
      "angleDeg": 0,
      "params": { "radius": 28, "requiredHits": 1, "points": 500 }
    }
  ]
}