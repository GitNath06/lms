# Task 114 — Print Studio v2, Standalone /print Route Extraction & Export Hardening

- **Date**: 2026-12-12
- **Task ID**: `TASK-114`
- **Status**: Implemented and type-checked
- **Scope**: Extract standalone `/print/*` routes out of `(dashboard)`, upgrade all six print views with Print Studio v2 interactive controls, and harden CSV/XLSX exports

## Changes

- **Standalone `/print/*` Route Extraction**:
  - Moved print routes from `app/(dashboard)/print/*` to top-level `app/print/*` (`records`, `incidents`, `maintenance`, `daily-log`, `schedule`, `seating-chart`, `manual`) so dashboard navigation chrome never interferes with A4 print layouts.
- **Print Studio v2 Engine & Primitives**:
  - Added `hooks/use-print-studio.ts` and `components/print/studio-table-primitives.tsx` (`StudioHeaderCell`, `StudioRowToggleButton`, `StudioGroupToggleButton`) and updated `components/print/print-layout.tsx` and `app/globals.css` with live `ResizeObserver` A4 page-count estimation (`estimatedPages`) and live `fontScale` zoom preview.
  - Built hover-stabilized floating column header toolbars (zero-gap hover bridge + 220 ms close delay) for cycling alignment (`LEFT` / `CENTER` / `RIGHT`) and hiding columns, paired with `touch-none` column resize handles and double-click auto-fit.
  - Enforced `overflow-hidden` on interior data cells to prevent cross-column text bleed and moved `StudioRowToggleButton` to an absolute left-margin gutter (`-left-7`) so first-column alignment stays aligned with headers and print output.
- **Upgraded Print Views & Data Exports**:
  - Upgraded `app/print/records/page.tsx`, `app/print/incidents/page.tsx`, `components/maintenance/print-maintenance-view.tsx`, `components/print/daily-log-sheet-view.tsx`, `components/print/printable-schedule-view.tsx`, and `components/computer-lab/print-seating-chart-view.tsx`.
  - Updated `lib/exports/csv.ts`, `lib/exports/xlsx.ts`, and `next.config.ts` for consistent export formatting.

## Validation

- `npx tsc --noEmit` — passed with zero errors.
