# Bounce Town

A 2D physics trick-shot arcade game. Aim the puck, launch it, and ring every bell.

## Contents

| Folder | What it is |
| --- | --- |
| `game/` | The playable game as one HTML file. Open `game/bounce-town.html` in any modern browser. |
| `android/` | Android app (Android Studio project) that wraps the game in a WebView. See `android/README.md`. |
| `backend/` | Node.js + Express + PostgreSQL API for accounts, levels and leaderboards. See below. |
| `docs/` | The original game design specification. |

## Playing

- Drag anywhere to aim. The dotted line shows the trajectory. Release to launch.
- Arrow keys fine-tune aim, Space launches, R resets the shot, Shift slows time.
- Challenge mode has 20 levels. Ring every bell to clear a level, and fewer shots earns more stars.
- A shot that touches no target restarts the level automatically.
- Sandbox mode lets you place gizmos, rotate them with Q/E, and delete with Delete.

## Status

- **Game:** complete for 20 challenge levels, with sandbox mode.
- **Android:** builds with Android Studio (see `android/README.md`).
- **Backend:** written against the spec and typechecked, but not yet run against a live PostgreSQL database, and the game does not call it yet. Leaderboards and sharing are not connected to the game.

## Backend setup (when you're ready)

    cd backend
    cp .env.example .env          # then fill in real secrets
    npm install
    psql "$DATABASE_URL" -f schema.sql
    npm run dev

Never commit `.env` or any keystore file. The `.gitignore` already excludes them.
