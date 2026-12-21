# Ithuru

A personal finance app that answers one question first: how much money do I have across my accounts?
*Ithuru* (ඉතුරු) means "what's left over". See [PLAN.md](PLAN.md) for the design.

## Setup

Needs Node 22+, pnpm and Docker. Sign-in uses Firebase (email and Google).

```sh
pnpm install
cp .env.example .env          # set SESSION_SECRET and the Firebase web config
pnpm db:up                    # Postgres on 127.0.0.1:54340
pnpm db:migrate
pnpm dev                      # http://localhost:3210
pnpm db:seed you@example.com  # optional fake data, after signing up in the app
```

In Firebase, turn on the **Email/Password** and **Google** sign-in providers. Password reset emails are sent by Firebase.

## Checks

```sh
pnpm check                              # type check, lint, unit and integration tests
pnpm exec playwright install chromium   # once
pnpm test:e2e                           # production build, then flows and accessibility, mobile and desktop
```

## How data is protected

- The app connects as `ithuru_app`, which cannot bypass row-level security.
- All user data is read and written through `src/server/repos`, which sets the signed-in user
  for each database transaction.
- The database rejects half-written transfers and splits that do not add up.

The browser tests use a local stand-in for Firebase (`tests/firebase-stub.mjs`) and add test users to the
development database. `docker compose down -v` empties it.

## Using it

- Press **N** anywhere, or tap **Add**, then type `450 lunch cash`, `salary +85000 bank` or `5000 bank to cash`.
  "cash" and "bank" are the short names you give accounts.
- **First sign-in** walks through name, currency, payday and starting balances, then a short tour of Home.
  Progress is saved, and the tour can be taken again from Settings.
- **Home** shows the total balance across your cash, bank and savings accounts.
- **Import** takes `.csv` and `.xlsx` (not `.xls`), up to 2000 rows and 2 MB.
- **Paste a bank message** reads the text in your browser. It was written without real samples from any
  bank, so check each draft.
- **Offline** you can add entries; they are sent once you reconnect. Editing needs a connection.
- **Install:** run a production build (`pnpm build && pnpm start`); installing and offline use are off in `pnpm dev`.
  On a phone this also needs HTTPS.

## Hosting on Vercel and Supabase

1. Create a Supabase project (Data API off).
2. Put `SUPABASE_URL=<Session pooler connection string, with the password>` in `.env.supabase`.
3. `pnpm db:supabase` creates the restricted app role, runs the migrations and writes `vercel.env`.
4. Import the repository into Vercel and paste `vercel.env` into its environment variables.
5. In Firebase, add the Vercel address under Authentication, Settings, Authorized domains.

After adding a migration, run `pnpm db:supabase:migrate` **before** deploying the code that needs it. It
changes nothing but the database structure. (`pnpm db:supabase` also issues a new database password and
session secret, so only use it for first-time setup.)

- Never set `NEXT_PUBLIC_FIREBASE_EMULATOR_URL` in production.
- A sign-in lasts 14 days; resetting the password does not end sessions that are already open.
- The database connection is encrypted but does not verify Supabase's certificate.
- Receipts are stored in the database (4 MB each), so they count towards its size limit.
