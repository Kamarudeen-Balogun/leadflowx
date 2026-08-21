# Database & Prisma workflow

> **Last reviewed:** 2026-08-21. Read this before touching the schema or the database — it exists so any developer or agent stays correct across sessions.

## TL;DR (read this first)

- **Source of truth is [`schema.prisma`](./schema.prisma)** — *not* the files in [`migrations/`](./migrations/).
- **Schema changes are applied with `prisma db push`, never `prisma migrate deploy`.**
- **Deploying code does not touch the database.** Vercel runs `next build` + `prisma generate` (client only). Applying a schema change to the DB is a **separate, manual step** you run yourself.
- The `migrations/` directory is a **frozen baseline** (last entry `20260720000000_add_meeting_manage_codes`, 2026-07-20). It is intentionally out of date, is never replayed by any pipeline, and **cannot** rebuild the current schema on its own.
- **`npx prisma migrate status` cannot confirm sync here.** It only compares the files in `migrations/` against the `_prisma_migrations` history table — it never looks at `schema.prisma` or the actual columns. So it can say "up to date" (the baseline was resolved as applied on 2026-07-20) while the live DB is really behind `schema.prisma`. Use the `migrate diff` command below instead.

## How schema reaches each environment

- **Vercel install** → `postinstall` runs `prisma generate` (generates the client from `schema.prisma`; does **not** connect to or alter the DB).
- **Vercel build** → `next build`. No DB access.
- **Applying schema is manual and out-of-band**: whoever holds `DATABASE_URL` runs `npm run db:push` against the target database. Push to a dev/staging DB first, then prod.

## The standard "I changed the schema" workflow

1. Edit `prisma/schema.prisma`.
2. `npm run db:push` — applies the change to the DB in your shell's `DATABASE_URL`. Prisma prints exactly what it will alter; review it before confirming.
3. `npx prisma generate` — refresh the client (also runs automatically on `npm install`).
4. Commit `prisma/schema.prisma`. **No migration file is created or expected.**
5. Verify sync (see below).

Do **not** run `prisma migrate dev` / `prisma migrate deploy`, and do **not** hand-author migration files — they can desync from what `db push` already applied and make a future `migrate deploy` fail with "already exists".

## Verify `schema.prisma` ↔ live DB are in sync

Needs `DATABASE_URL` in your shell. `DATABASE_URL` is a secret — never paste its value into chat, a PR, or a command literal.

```
npx prisma migrate diff --from-schema-datamodel prisma/schema.prisma --to-schema-datasource prisma/schema.prisma --exit-code
```

- `No difference detected.` (exit 0) → schema and live DB match. ✅
- Any printed diff (exit 2) → the DB is behind the schema; run `npm run db:push`.

## Why the migration files are stale (the "drift")

The project moved to `db push` after the 2026-07-20 baseline. Since then, schema commits have been applied to the DB via `db push` with **no** corresponding migration file — e.g. `organizations.pendingPlan` (SEC-006) and `users.sessionEpoch` (SEC-A15). This is expected and harmless: nothing in the deploy path runs the migration files, so they cannot cause a bad deploy. They are kept only as historical context.

**Consequence:** you cannot recreate the current database from `prisma/migrations/` alone. To provision a fresh DB, run `npm run db:push` (applies `schema.prisma` directly). The `npm run db:migrate` script (`prisma migrate deploy`) exists but would replay only the stale baseline — do **not** use it to provision.

## Data migrations / backfills

`db push` handles *structure*. For *data* changes (backfills, re-encryption, cleanups) write a one-off script under [`scripts/`](../scripts/), following [`scripts/reencrypt-credentials-v2.ts`](../scripts/reencrypt-credentials-v2.ts):

- reads `DATABASE_URL` / secrets from the environment (loads no dotenv),
- dry-run by default, `--apply` to write,
- idempotent and anti-clobber,
- take a Supabase PITR snapshot before the first `--apply`.

## Connection & secrets

- Prod DB: Supabase Postgres via the **transaction pooler** (`…pooler.supabase.com:6543`, `connection_limit=1`).
- `DATABASE_URL` and other secrets live only in the deploy environment and the operator's shell. **Never commit them; never paste secret values anywhere.**

## Handy scripts (`package.json`)

| Script | Command | Use |
| --- | --- | --- |
| `npm run db:push` | `prisma db push` | **Apply `schema.prisma` to the DB** (the normal path). |
| `npm run db:studio` | `prisma studio` | Browse/edit data in a GUI. |
| `npm run db:seed` | `tsx prisma/seed.ts` | Seed baseline data. |
| `npm run db:reset` | `tsx scripts/reset-database.ts` | Destructive local reset. |
| `npm run db:migrate` | `prisma migrate deploy` | **Avoid** — replays only the stale baseline. |

## If the team ever wants real migration history

Not the current workflow — don't introduce it unilaterally. If adopted, snapshot the current schema as a new baseline:

```
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > baseline.sql
```

then reconcile it with the existing baseline and switch deploys to `prisma migrate deploy`.
