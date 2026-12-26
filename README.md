# Vazionix — Premium SMM Panel

Original SMM panel build. Node.js + Express + SQLite (`node:sqlite`), with a single-page frontend and an immersive animated 3D background (Three.js).

## Features

- **Public site**: hero, live stats, price list by category, features, how it works, FAQ.
- **Auth**: sign-up, sign-in, sign-out. Passwords hashed with scrypt. HttpOnly session cookie.
- **User panel**: overview with wallet balance, new order (live charge calculator), orders list, add funds, support tickets with replies, developer API key, account page.
- **Admin panel**: overview stats, users (balance adjust, role toggle), services (add, edit, enable/disable), orders (status, start count, remains), deposits (approve/reject), tickets (read and reply).
- **SMM API v2**: single POST endpoint `/api/v2` with `balance`, `services`, `add`, `status`.
- **Ledger**: every balance change writes a transaction row.
- **Seed data**: 7 categories and ~18 services.

## Run locally

```bash
npm install
npm start
# open http://localhost:3000
```

Environment variables (all optional):

| Name | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `DB_PATH` | `./data/vazionix.db` | SQLite file path |
| `ADMIN_EMAIL` | `admin@vazionix.local` | Seeded admin email |
| `ADMIN_PASSWORD` | `VazionixAdmin!2026` | Seeded admin password |
| `DEMO_PASSWORD` | `VazionixDemo!2026` | Seeded demo user password |

Seeded accounts:

- Admin: `admin@vazionix.local` / `VazionixAdmin!2026`
- User: `demo@vazionix.local` / `VazionixDemo!2026` (starts with $50)

**Change the admin password** with the `ADMIN_PASSWORD` variable before going live.

## API v2

`POST /api/v2` with JSON body `{ key, action, ... }`:

| action | extra fields | returns |
| --- | --- | --- |
| `balance` | — | `{ balance, currency }` |
| `services` | — | array of services |
| `add` | `service`, `link`, `quantity` | `{ order: id }` |
| `status` | `order` | `{ charge, start_count, status, remains, currency }` |

The API key is shown on the API tab in the user dashboard.

## Project layout

```
server.js          Express app: auth, user, admin, API v2, static SPA
db.js              SQLite schema, seeding, password hashing
public/index.html  SPA shell
public/app.js      SPA (landing, auth, user panel, admin panel)
public/style.css   Theme and layout
public/scene.js    Three.js 3D background
```

## Deploy on Altare

Apps are created in the Altare console (the API token cannot create apps).

1. Push this folder to GitHub (already done: `AYTechOfficial/vazionix-smm`).
2. Open the Altare console → **Apps → New app → GitHub repository**.
3. Pick the repo and branch `main`. Root directory is the repo root.
4. Altare detects Node.js. Start command: `npm start` (or it reads `package.json`).
5. Choose a region and size, then create. The first deploy starts at once.
6. The app gets an HTTPS address like `vazionix-smm.go.altare.global`.

### Notes for production

- SQLite lives on the app filesystem. A redeploy may reset it. For durable data, connect a Postgres database and swap `db.js` to Postgres later.
- Change `ADMIN_PASSWORD` in the app variables.
- Add funds are manual: a user submits a deposit, an admin approves it. Hook a real payment provider later.
- Orders do not call an external provider yet. Admin updates status manually. Add a provider bridge later.
