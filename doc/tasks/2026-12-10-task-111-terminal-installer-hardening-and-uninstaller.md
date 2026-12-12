# Task 111 — Terminal Installer Hardening & Client Uninstaller

- **Date**: 2026-12-10
- **Task ID**: `TASK-111`
- **Status**: Implemented and committed (`fe89bbb`)
- **Scope**: Harden lab workstation terminal actions, validate installer bundle downloads, and provide a clean Windows client uninstaller

## Changes

- **Server Action & Download Route Hardening**:
  - Updated `app/actions/terminal.ts` and `app/api/terminal/agent/download/route.ts` to validate download parameters, enforce authorization, and prevent malformed installer payload generation.
- **Admin Download Modal & Client Scripts**:
  - Updated `components/admin/agent-download-modal.tsx` and `scripts/client-agent/Setup-LabTerminal.bat` to align installer provisioning with hardened handshake checks.
  - Added `scripts/client-agent/Uninstall-LabTerminal.bat` (refined in `2d0d7cf`) to cleanly unregister scheduled tasks, stop background agent processes, and remove client installation artifacts on lab PCs.

## Validation

- Verified terminal download route validation and setup/uninstall batch script flows against `tests/terminal-agent-handshake.test.mjs`.
