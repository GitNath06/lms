# Task 106: Database-Driven Facility Authority

> **Date**: 2026-12-07  
> **Status**: Completed and verified

## Objective

Use `public.labs` as the authoritative source for facility names, codes, types, capacities, and status. Remove stale labels and guessed room assignments that could display a facility that is not configured in the Admin Console.

## Changes

- Added a shared facility-name resolver. Subject displays now resolve `default_lab_id` against current facility records; unknown IDs remain visible as IDs and missing assignments display as unassigned.
- Updated infrastructure bootstrap, cache, realtime, audit, practical-filter, and timetable-booking paths to avoid treating an unassigned subject as Computer Lab.
- Reworked the Admin facility form and server actions to require a positive capacity, avoid guessed server-side facility defaults, reject duplicate creates, and refuse to create a guessed record during an update.
- Made Admin facility changes await database success before updating client state or showing success.
- Updated seeded subject defaults to use canonical facility IDs only. Seed subjects without a configured facility remain unassigned instead of referencing removed `bio` or `elec` facilities.
- Display unavailable capacity explicitly instead of showing a fabricated workstation count.

## Verification

- `npx tsc --noEmit` — passed.
- `node --experimental-strip-types --import ./tests/register-hooks.mjs --test tests/lab-facility-display.test.mjs tests/lab-status.test.mjs tests/audit-presenter.test.mjs` — 16 tests passed.
- `npx eslint lib/lab-facilities.ts` — passed.
- No production database or deployment was modified or queried.

## Remaining Assumptions

- The class-capacity fallback values are separate from facility capacity and were not changed.
- Computer-lab-specific terminal/reliability paths still use the stable `comp` identifier; these are IDs, not display-name fallbacks.
- Fixed workstation-layout presets and sample names in test/benchmark scripts remain fixtures.
- Institutional reporting time-base assumptions (including weekly hours, period duration, and monthly uptime baseline) remain unchanged pending policy confirmation.
