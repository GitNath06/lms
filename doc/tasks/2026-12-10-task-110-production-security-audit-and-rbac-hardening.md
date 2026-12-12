# Task 110 — Production Security Audit, Session Claim & RBAC Hardening

- **Date**: 2026-12-10
- **Task ID**: `TASK-110`
- **Status**: Implemented and committed (`60aacd3`, `8ca73a2`, `0d520a1`, `167c96c`)
- **Scope**: Pre-merge production security audit, ESLint rules, production session claim enforcement, and server-action RBAC hardening

## Changes

- **Pre-Merge Security Audit & Linting (`8ca73a2`, `60aacd3`)**:
  - Added `SECURITY-REVIEW.md` documenting pre-merge security findings, trust boundaries, and remediation checklist.
  - Configured `eslint.config.mjs` ignores and lint rules without altering application behavior.
- **Session Claim & Active User Checks (`0d520a1`)**:
  - Enforced production claim secret validation in `lib/security/session-claim.ts` and active user status verification across `proxy.ts` and `lib/context/server-user-scope.ts`.
  - Added repository workflow guardrails in `.github/copilot-instructions.md`, `.github/skills/plan-feature/SKILL.md`, and `.github/skills/verify-build/SKILL.md`.
- **Incident & Record RBAC Enforcement (`167c96c`)**:
  - Hardened authorization and role-based access checks in `app/actions/incidents.ts` and `app/actions/records.ts` so users can only mutate records and incidents permitted by their institutional role and facility scope.

## Validation

- Security audit checklist verified against `proxy.ts`, `lib/security/session-claim.ts`, `app/actions/incidents.ts`, and `app/actions/records.ts`.
- `npx tsc --noEmit` passed prior to commit.
