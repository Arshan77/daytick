# DayTick

A calm daily task tracker: plan today, tick the boxes, keep a note, record why a task was missed, and watch your consistency over time.

Live: https://daytick-sage.vercel.app

## Features

- Daily tasks with categories, done toggle, and optional reason for missed tasks
- Daily notes that save as you type
- Calendar view with per-day status colours
- Consistency line graph (completed vs planned)
- Streak tracking
- Private admin console behind a secret slug (not linked publicly)
- Landing page with login / register

## Tech stack

- Next.js 16 (App Router, Turbopack) + React 19 + TypeScript
- Tailwind CSS v4 + custom CSS
- Drizzle ORM + Neon Postgres (`@neondatabase/serverless`)
- Zod validation
- Vitest + PGlite for tests

## Security

- Passwords hashed with scrypt
- Opaque session tokens stored hashed; cookie is `httpOnly`, `Secure`, `SameSite=Lax` (`__Host-daytick` in production)
- Login lockouts and rate limiting
- Generic auth errors (no account enumeration)
- Strict CSP with per-request nonces, HSTS, frame denial, nosniff, referrer policy (see `src/proxy.ts`)
- Admin routes re-resolve the user from the DB and audit-log actions

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in values
npm run db:migrate           # apply migrations
npm run create-admin         # create the admin account from env vars
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `ADMIN_PANEL_SLUG` | Secret path segment for the admin console (`/ops/<slug>`) |
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD` | Admin login password |

### Local dev database

`scripts/dev-db.mjs` runs a PGlite database over the Neon HTTP protocol on `http://localhost:5433/daytick`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run test` | Run the test suite |
| `npm run db:generate` | Generate Drizzle migration |
| `npm run db:migrate` | Apply migrations |
| `npm run create-admin` | Create the admin user |

## Project structure

```
src/
  app/          routes, server actions, API routes, styles
  components/   client and server UI components
  db/           Drizzle schema and client
  lib/          auth, sessions, validation, services
  proxy.ts      security headers, CSP nonce
drizzle/        SQL migrations
scripts/        migration, admin, local dev DB helpers
tests/          security and behaviour tests
```
