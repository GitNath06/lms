# Task 108 — Locking Saturday as a Fixed Weekly Holiday

- **Date**: 2026-12-08
- **Task ID**: `TASK-108`
- **Status**: Implemented and validated
- **Scope**: Prevent accidental Saturday laboratory scheduling

## Changes

- Replaced the configurable Saturday switch with a checked, disabled status control in Admin.
- Made Saturday suspension unconditional in the calendar evaluator. Stored `saturdayWeekend: false` is normalized to `true`, and settings writes cannot persist a disabled Saturday policy.
- Updated the calendar settings migration to set `saturdayWeekend` to `true` for existing rows while retaining other JSON settings, including the Admin-controlled Sunday choice.
- Added tests for fixed Saturday behavior, Sunday configurability, migration preservation, and attempted writes that try to disable Saturday.

## Validation

- `npx tsc --noEmit` — passed.
- Focused calendar and clean-bootstrap tests — passed.
- Test database access is mocked; no production database was queried or changed.

