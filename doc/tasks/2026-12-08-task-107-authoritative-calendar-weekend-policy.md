# Task 107 — Authoritative Calendar Weekend Policy

- **Date**: 2026-12-08
- **Task ID**: `TASK-107`
- **Status**: Implemented and validated
- **Scope**: Admin-controlled Saturday/Sunday policy persistence and server enforcement

## Changes

- Centralized the calendar settings type, Nepal baseline, and value validation in `lib/calendar-settings.ts`.
- Added `getCalendarSettingsAction()` to read `institution_settings.value` for `key = 'calendar_settings'` directly from PostgreSQL, bypassing process and client caches.
  - An absent row uses the declared baseline.
  - A malformed row or database error is returned as a verification failure; server-side date checks fail closed.
- Updated the Admin hook to reconcile from that strict reader and to roll back optimistic state and local caches when PostgreSQL rejects a save. The Admin confirmation waits for persistence, displays failures, and records success only after the save succeeds.
- Kept the existing explicit JSON booleans `saturdayWeekend` and `sundayWeekend`, so the Admin toggles and policy evaluator continue to share one setting shape.
- Added an idempotent migration that inserts the baseline when the row is absent and preserves existing Sunday choices and extra keys when enforcing Saturday as fixed.
- Included that migration in the clean-bootstrap generator and adjusted its verification to allow only the baseline policy row while rejecting other institutional seed rows.

The canonical weekend-policy source is `public.institution_settings` with `key = 'calendar_settings'`. The separate legacy `public.calendar_settings` table is not used as a second source.

## Validation

- `npx tsc --noEmit` — passed.
- Focused calendar and clean-bootstrap tests — 9 passed.
- Tests use a mocked PostgreSQL pool; no production database was queried or changed.

