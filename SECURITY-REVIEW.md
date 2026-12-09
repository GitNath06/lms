# Pre-Merge Production Audit

**Branch reviewed:** `feature/student-terminal-agent` against `main`
**Mode:** Read-only audit. No application or database files were changed.
**Decision:** **NO-GO** until the high-severity issues below are resolved.

The review covered Server Actions and `proxy.ts`, terminal and kiosk endpoints, secrets and error handling, offline synchronization and live-session writes, repository invariants, build checks, and the database changes present on this branch.

## Findings

### 🔴 CRITICAL

No critical findings were reported.

### 🟠 HIGH

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | [lib/security/session-claim.ts](./lib/security/session-claim.ts), [lib/context/server-user-scope.ts](./lib/context/server-user-scope.ts), [proxy.ts](./proxy.ts) | 30-42; 40-74; 79-83 | If configured signing secrets are absent, a committed fallback key is used. A forged approved administrator claim may be accepted by Server Actions; deployment secret configuration was not verifiable. | 9/10 |
| 2 | 🟠 HIGH | [app/actions/terminal.ts](./app/actions/terminal.ts), [lib/security/terminal-handshake.ts](./lib/security/terminal-handshake.ts), [proxy.ts](./proxy.ts) | 85-95, 362-379, 723-824, 829-879; 120-134; 79-83 | Exported terminal actions expose pairing credentials and student context without validating the caller; assistance reads and mutations also lack authorization. Page-level gating does not secure direct action calls. | 9/10 |
| 3 | 🟠 HIGH | [app/api/terminal/agent/download/route.ts](./app/api/terminal/agent/download/route.ts), [scripts/client-agent/Setup-LabTerminal.bat](./scripts/client-agent/Setup-LabTerminal.bat) | 60-82; 13-18 | Query-controlled installer parameters are interpolated into batch commands, permitting command injection if an authorized user or pairing token is used to generate a malicious installer and an administrator runs it. | 8/10 |
| 4 | 🟠 HIGH | [scripts/client-agent/Setup-LabTerminal.bat](./scripts/client-agent/Setup-LabTerminal.bat) | 13-18, 73-76, 134-135 | The elevated installer disables TLS certificate validation, downloads a script without integrity verification, then executes it with execution-policy bypass. | 9/10 |
| 5 | 🟠 HIGH | [supabase/schema.sql](./supabase/schema.sql), [scripts/setup-new-database.mjs](./scripts/setup-new-database.mjs) | 1883-1887, 1999-2002, 2267-2270; 229-232 | Fresh database setup installs broad public write policies for calendar settings, labs, and teacher substitutions. The bootstrap path does not run the separate hardening scripts. | 8/10 |
| 6 | 🟠 HIGH | [scripts/migrate-atomic-rpc-and-rls.mjs](./scripts/migrate-atomic-rpc-and-rls.mjs) | 180-279, 283-354 | `SECURITY DEFINER` write RPCs lack caller authorization checks and the script does not revoke default `PUBLIC` execution, potentially bypassing table RLS if applied with standard grants. | 8/10 |

### 🟡 MEDIUM

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 7 | 🟡 MEDIUM | [supabase/migrations/20261015_harden_rls_policies.sql](./supabase/migrations/20261015_harden_rls_policies.sql), [supabase/migrations/20261024_production_security_hardening.sql](./supabase/migrations/20261024_production_security_hardening.sql), [supabase/schema.sql](./supabase/schema.sql), [scripts/migrate-staff-access-hardening.mjs](./scripts/migrate-staff-access-hardening.mjs) | 15-24; 27-35; 1538-1545; 160-167 | Schedule mutation policy checks teacher role but not approval or active status. Pending accounts default to the teacher role; the separate correction is not in the versioned migration sequence. | 8/10 |
| 8 | 🟡 MEDIUM | [app/actions/records.ts](./app/actions/records.ts) | 1351-1379, 1409-1411, 1464-1500, 174-182 | Incident reporting writes an incident and notifications without enforcing authenticated, approved role and scope, allowing false records and alerts. | 9/10 |
| 9 | 🟡 MEDIUM | [app/actions/incidents.ts](./app/actions/incidents.ts) | 673-692, 695-727, 730-740 | Notification actions accept caller-supplied IDs and roles without ownership checks, allowing alerts for other roles to be marked read or deleted. | 9/10 |
| 10 | 🟡 MEDIUM | [scripts/setup-storage-buckets.mjs](./scripts/setup-storage-buckets.mjs) | 24-31, 51-80 | Incident photos are configured for public reads; any authenticated user can insert or update objects without ownership or path restrictions. | 9/10 |
| 11 | 🟡 MEDIUM | [lib/security/session-claim.ts](./lib/security/session-claim.ts), [lib/context/server-user-scope.ts](./lib/context/server-user-scope.ts), [proxy.ts](./proxy.ts) | 7-8; 45-74; 79-83 | Server Action scope resolution trusts a still-valid claim without checking current active status. Deactivated users may retain access until the five-minute claim expires. | 8/10 |
| 12 | 🟡 MEDIUM | [lib/offline/sync-manager.ts](./lib/offline/sync-manager.ts), [lib/offline/offline-store.ts](./lib/offline/offline-store.ts), [components/layout/user-profile-menu.tsx](./components/layout/user-profile-menu.tsx) | 120-131, 232-254; 200-211; 461-468 | Outbox flushing does not pass a user ID even though the store supports UID filtering. On shared devices, verify queued records cannot replay as a different user; logout purge errors are suppressed. | Needs verification |
| 13 | 🟡 MEDIUM | [app/actions/live-session.ts](./app/actions/live-session.ts) | 495-535, 604-651 | Live-session duplicate detection is not backed by a consumed idempotency key or atomic uniqueness guard, so concurrent retries may create duplicate logs. | Needs verification |

### ⚪ LOW

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 14 | ⚪ LOW | [app/actions/terminal.ts](./app/actions/terminal.ts), [app/api/export/[type]/route.ts](./app/api/export/[type]/route.ts) | 78, 382; 252 | Some responses return raw `err.message`; this may expose internal details. No stack-trace response or confirmed secret disclosure was found. | Needs verification |
| 15 | ⚪ LOW | [lib/offline/sync-manager.ts](./lib/offline/sync-manager.ts) | 232-254 | Resilient mutation handling may still reject if queueing fails after a network error; callers need to handle that rejection. | Needs verification |
| 16 | ⚪ LOW | [components/maintenance/plan-health-matrix.tsx](./components/maintenance/plan-health-matrix.tsx), [app/(dashboard)/records/new/log-form.tsx](./app/(dashboard)/records/new/log-form.tsx), [components/print/print-layout.tsx](./components/print/print-layout.tsx), [components/admin/dual-calendar-picker.tsx](./components/admin/dual-calendar-picker.tsx), [app/(auth)/login/page.tsx](./app/(auth)/login/page.tsx), [components/admin/academic-years-manager.tsx](./components/admin/academic-years-manager.tsx), [components/dashboard/incident-drawer.tsx](./components/dashboard/incident-drawer.tsx) | 73; 834; 330; 534; 662; 873, 925; 69, 186 | User-visible labels contain terminology prohibited by repository guidance. No literal plus-prefixed Add/New button labels were reported. | 9/10 |

## Other checks

- **Authentication and RBAC:** The issues above identify missing or incomplete server-side checks. The review did not report exhaustive evidence that every mutating action was individually safe.
- **Secrets and error exposure:** No obvious public service-role/SMTP secret exposure or stack-trace response was reported. Runtime environment configuration cannot be verified from the repository.
- **Build:** `npx tsc --noEmit --incremental false` and `npm run lint` passed. A production `npm run build` was not run; build readiness is therefore not fully verified.
- **Migration state:** The repository cannot confirm which migrations or manual setup scripts have been applied to the production Supabase project.
- **Schema snapshot:** [supabase/schema.sql](./supabase/schema.sql) identifies itself as generated on 2026-09-24 despite later migrations, so it may not represent the current production schema.

## Database changes to reconcile before deployment

### Versioned migrations added on this branch

1. `20260920_harden_maintenance_rls.sql`
2. `20260920_practical_logs_logged_by_rls.sql`
3. `20260921_create_print_selection_tokens.sql`
4. `20260921_create_rate_limit_events.sql`
5. `20260921_harden_email_tables_rls.sql`
6. `20261003_add_student_photo_url.sql`
7. `20261004_add_profile_photo_url.sql`
8. `20261008_add_workstation_position_id.sql`
9. `20261008_create_lab_layout_templates.sql`
10. `20261015_add_workstation_machine_guid_and_specs.sql`
11. `20261015_harden_rls_policies.sql`
12. `20261024_production_security_hardening.sql`
13. `20261208_calendar_weekend_policy_defaults.sql`

### Additional unversioned/manual migration and setup files

- `scripts/apply-idempotency-migration.mjs`
- `scripts/apply-migration-phase6.mjs`
- `scripts/apply-migration-stage1.mjs`
- `scripts/apply-migration-stage2.mjs`
- `scripts/migrate-academic-holidays.mjs`
- `scripts/migrate-add-fleet-maintenance.mjs`
- `scripts/migrate-add-profile-photo-url.mjs`
- `scripts/migrate-add-seating-snapshot.mjs`
- `scripts/migrate-add-student-photo-url.mjs`
- `scripts/migrate-and-seed-auth.mjs`
- `scripts/migrate-atomic-rpc-and-rls.mjs`
- `scripts/migrate-base64-to-storage.mjs`
- `scripts/migrate-email-dispatch-logs.mjs`
- `scripts/migrate-enrollment-status-constraint.mjs`
- `scripts/migrate-hardened-seating-rls.mjs`
- `scripts/migrate-incidents-failproof.mjs`
- `scripts/migrate-labs-status.mjs`
- `scripts/migrate-normalized-schema.mjs`
- `scripts/migrate-notifications-fix.mjs`
- `scripts/migrate-otp-and-approval.mjs`
- `scripts/migrate-phase1-terminal.mjs`
- `scripts/migrate-phase3c.mjs`
- `scripts/migrate-production-hardening-phase1-2.mjs`
- `scripts/migrate-records-rbac.mjs`
- `scripts/migrate-roster-clean-slate-rpc.mjs`
- `scripts/migrate-roster-rpc-v3.mjs`
- `scripts/migrate-roster-rpc.mjs`
- `scripts/migrate-staff-access-hardening.mjs`
- `scripts/migrate-students-seat-planning.mjs`
- `scripts/migrate-workstations.mjs`
- `scripts/migrate_institution_settings.mjs`
- `scripts/migrate_maintenance_engine.mjs`
- `scripts/migration-phase4-5-stage1-add-columns.sql`
- `scripts/migration-phase4-5-stage2-enforce-integrity.sql`
- `scripts/migration-phase6-engine-integrity.sql`
- `scripts/migrations/20261103_performance_composite_indexes.sql`
- `scripts/migrations/20261104_offline_idempotency_keys.sql`
- `scripts/setup-storage-buckets.mjs`
- `scratch/apply_email_rls_migration.mjs`
- `scratch/apply_print_tokens_migration.mjs`
- `scratch/apply_rate_limit_migration.mjs`
- `scratch/migrate-admin-options.mjs`
- `scratch/migrate_classes_streams.mjs`

### Reported schema objects and changes

The branch introduces or modifies the following objects according to the repository migration inventory. Confirm each against `main` and the target database’s migration history before deployment:

- **Tables:** `print_selection_tokens`, `rate_limit_events`, `lab_layout_templates`, `academic_holidays`, `email_otps`, `email_dispatch_logs`, `academic_years`, `students`, `student_enrollments`, `workstation_seat_plans`, `session_seat_overrides`, `lab_floor_elements`, `workstations`, `workstation_issues`, `issue_categories`, `maintenance_plans`, `maintenance_reminders`, `maintenance_logs`, `institution_settings`, `lab_incidents`, `lab_notifications`, `faculty_substitutions`, `teacher_substitutions`, `streams`, `classes`, `subjects`, `class_subjects`, and `log_attendance`.
- **Columns:** profile approval, active, permissions, photo, and teaching-profile fields; student photo fields; workstation position, LAN, pairing-token, machine-GUID, and hardware fields; practical-log seating snapshots, class/year references, and idempotency keys; schedule class/year references; attendance student/enrollment references; fleet-maintenance fields; and incident circumstances, fine, reporter/resolver, and class/subject fields.
- **RPCs/functions:** student/enrollment creation, seat-plan swaps, roster ingestion, profile, attendance-sync, and maintenance trigger/function changes.
- **Storage buckets:** `avatars` and `incident-photos`; a base64-to-storage migration is also present.
- **Schema files:** `supabase/schema.sql` is modified and root `schema.sql` is added.

The list above is an inventory to reconcile, not proof that every item is new relative to the live database or applied in production.

## Pre-Merge Go/No-Go Checklist

- [ ] Remove the production signing-key fallback and verify all required secrets are configured.
- [ ] Bind Server Action authorization to current authenticated identity and active/approved status.
- [ ] Protect terminal actions; do not expose pairing credentials to unauthenticated callers.
- [ ] Validate installer inputs, preserve TLS verification, and verify downloaded artifact integrity.
- [ ] Make restrictive RLS and RPC grants part of the versioned bootstrap path.
- [ ] Require authorization and scope checks for incident and notification mutations.
- [ ] Make incident-photo storage private and scope object writes.
- [ ] Confirm offline outbox isolation and live-session idempotency.
- [ ] Reconcile all versioned and manual schema changes with `main` and production migration history.
- [ ] Resolve the user-visible terminology findings.
- [ ] Run `npm run build` before merge.
