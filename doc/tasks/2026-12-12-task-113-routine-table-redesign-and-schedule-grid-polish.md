# Task 113 — Routine Table Redesign, Notification Ack Modal & Incident Category Hardening

- **Date**: 2026-12-12
- **Task ID**: `TASK-113`
- **Status**: Implemented and type-checked
- **Scope**: Redesign the schedule/routine table layout, add schedule-change acknowledgement & notification endpoints, and align incident/workstation fault category workflows

## Changes

- **Routine Table & Schedule Grid Redesign**:
  - Redesigned the timetable matrix cell hierarchy, slot spacing, and session controls across `app/(dashboard)/schedules/advanced-calendar.tsx`, `app/(dashboard)/schedules/schedules-client.tsx`, `components/schedules/session-action-modal.tsx`, `hooks/use-routine-state.ts`, and `app/actions/schedules.ts`.
- **Notifications & Schedule-Change Acknowledgement**:
  - Added `app/api/notifications/` and `components/layout/schedule-change-ack-modal.tsx`, and refined `components/layout/notification-bell.tsx`, `app/(dashboard)/layout.tsx`, `app/api/push/subscribe/route.ts`, `lib/push/web-push-server.ts`, and `public/sw.js`.
- **Incident & Workstation Fault Category Workflows**:
  - Updated incident and fault triage forms, drawers, managers, and server actions across `app/(dashboard)/incidents/page.tsx`, `app/(dashboard)/records/incidents/page.tsx`, `app/actions/incidents.ts`, `app/actions/workstations.ts`, `hooks/use-incident-state.ts`, `components/admin/incident-categories-manager.tsx`, `components/admin/workstation-fault-categories-manager.tsx`, `components/dashboard/incident-drawer.tsx`, `components/dashboard/report-incident-modal.tsx`, `components/records/incident-detail-drawer.tsx`, `components/records/incident-records-table.tsx`, `types/database.ts`, `types/records.ts`, and `types/workstations.ts`.

## Validation

- `npx tsc --noEmit` — passed with zero errors.
