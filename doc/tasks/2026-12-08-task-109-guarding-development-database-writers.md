# Task 109 — Guarding Development Database Writers

- **Date**: 2026-12-08
- **Task ID**: `TASK-109`
- **Status**: Implemented and validated
- **Scope**: Prevent seed and data-writing scripts from targeting an unintended Supabase project

## Changes

- Added a shared target validator that requires an explicit `ALLOWED_DEV_SUPABASE_REF`, verifies `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`) and every configured direct PostgreSQL URL against that reference, and fails closed when a target cannot be identified.
- The guard reads `.env` and `.env.local`, rejects conflicting target values, and does not print connection strings or credentials. Guarded scripts load local environment values only after the target checks pass.
- Added the guard as the first import to seeders, data-writing migrations, setup/demo writers, and the database-writing maintenance test. Schema-only migrations remain unguarded; their hard-coded database URL fallbacks were removed.
- Removed the unused clean-production bootstrap generator, generated SQL, and bootstrap-specific test. Replaced its test references with target-guard tests.
- Added synthetic tests for matching/mismatched API and database targets, environment-source conflicts, fail-closed behavior, and guard placement.

## Local Configuration

Before running a guarded script, configure the same development project reference in the local environment:

```env
ALLOWED_DEV_SUPABASE_REF=<20-character-development-project-ref>
NEXT_PUBLIC_SUPABASE_URL=https://<same-ref>.supabase.co
DATABASE_URL=<direct-or-pooler-connection-for-the-same-project>
```

Keep `.env` and `.env.local` targets consistent. Do not set `ALLOWED_DEV_SUPABASE_REF` to the production project. Pooler URLs must identify the project through a `postgres.<ref>` username; direct URLs must use `db.<ref>.supabase.co`.

## Validation

- `node --experimental-strip-types --import ./tests/register-hooks.mjs --test ./tests/dev-supabase-target.test.mjs` — passed.
- `npm run test:unit` — passed (67 tests), and `npx tsc --noEmit` — passed.
- No guarded seed/migration script or SQL was executed. The existing unit suite includes a read-only PostgreSQL `SELECT` assertion using the configured `.env.local` connection; no database writes were performed.
