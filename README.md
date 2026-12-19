# Ithuru

A personal finance app that answers one question first: how much can I safely spend today?
*Ithuru* (ඉතුරු) means "what's left over". See [PLAN.md](PLAN.md) for the design.

## Setup

Needs Node 22+, pnpm and Docker.

```sh
pnpm install
cp .env.example .env          # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm db:up                    # Postgres on 127.0.0.1:54340
pnpm db:migrate
pnpm db:seed                  # optional fake data: demo@ithuru.test / demo-password-123
pnpm dev                      # http://localhost:3210
```

**Google sign-in** (optional): create an OAuth client with redirect URI
`http://localhost:3210/api/auth/callback/google` and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

**Password reset:** no mail provider is configured yet, so the reset link is printed in the server log.

The database passwords here are for local development only. Change them before hosting anywhere.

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

The browser tests add test users to the development database. `docker compose down -v` empties it.

## Using it

- Press **N** anywhere, or tap **Add**, then type `450 lunch cash`, `salary +85000 bank` or `5000 bank to cash`.
  "cash" and "bank" are the short names you give accounts.
- **Home** shows what is safe to spend today and how that was worked out.
- **Import** takes `.csv` and `.xlsx` (not `.xls`), up to 2000 rows and 2 MB.
- **Paste a bank message** reads the text in your browser. It was written without real samples from any
  bank, so check each draft.
- **Offline** you can add entries; they are sent once you reconnect. Editing needs a connection.
- **Install:** run a production build (`pnpm build && pnpm start`); installing and offline use are off in `pnpm dev`.
  On a phone this also needs HTTPS.

## Before hosting

- Change the database passwords in `docker/init.sql` and `.env`, and set `BETTER_AUTH_URL` to the real address.
- Add a mail provider. Until then password reset links only appear in the server log, and email addresses are not verified.
- Receipts are stored on local disk (`storage/`). Keep it on a persistent volume or replace `src/server/storage.ts`.
