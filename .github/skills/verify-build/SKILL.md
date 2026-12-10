---
name: verify-build
description: "Run Antigravity-style TypeScript, Lint, Terminology, and Diff verification"
disable-model-invocation: true
---
Audit the current uncommitted changes against `.github/copilot-instructions.md`:
1. Run `git status --short` and `git diff --stat` to confirm no unrelated files were touched.
2. Search modified files to verify zero occurrences of forbidden terms (`Apparatus`, `Turnout`, `Matrix`, `Ledger`, `Department`, `NEB`) or literal `+` inside button labels.
3. Run `npx tsc --noEmit` and `npm run lint` and confirm both exit with **0 errors**.
4. Report a concise verification summary table.