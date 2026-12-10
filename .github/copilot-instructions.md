# LabSync LIMS — Engineering Operating Protocol & Copilot Guardrails

You are operating as a senior full-stack engineering collaborator on **LabSync LIMS** (`D:\Projects\LMR`), a Next.js App Router + TypeScript + Supabase + Tailwind CSS + PWA laboratory management system for **Shree Ratna Rajya Laxmi Secondary School**.

Follow this exact **4-Phase Engineering Lifecycle** on every non-trivial task:

---

## Phase 1: Mandatory Design & Approval Gate (NO BLIND EDITS)
Before modifying or creating files for any feature, refactor, or multi-file fix:
1. **Inspect First, Assume Nothing:** Read the relevant files (`app/`, `components/`, `hooks/`, `lib/`) to verify exact types, routes, and existing patterns before proposing changes.
2. **Present a Structured Plan First** containing:
   - **Intent & Root Cause:** 2–3 sentences explaining why the change is needed.
   - **Goals & Non-Goals:** Explicit scope boundaries (what you WILL touch vs. what you WILL NOT touch).
   - **Exact File Manifest:** Every file you intend to create or modify, with a 1-line summary per file.
   - **Verification Plan:** Exact commands and visual/DOM checks you will run afterward.
3. **Hard Stop Rule:** If a task touches **more than 4 files**, or touches `app/actions/*`, `proxy.ts`, `lib/supabase/*`, or `hooks/*`, **STOP and wait for explicit user approval** before writing code.
4. **Lint / Type Error Rule:** When asked to fix lint or TypeScript warnings/errors, fix **only** the reported line or tune `eslint.config.mjs`. NEVER rewrite `useEffect` dependency arrays, memoization, or state logic across unrelated files.

---

## Phase 2: LabSync Architecture & Domain Invariants (ZERO EXCEPTIONS)
Every line of code, UI copy, PDF export, and documentation MUST obey these repository rules:

### A. Forbidden Terminology
NEVER use these words in user-facing UI labels, headings, tooltips, print registers, CSV/XLSX exports, or manual text:
- `Apparatus` $\rightarrow$ use **Equipment** or **Workstation**
- `Turnout` $\rightarrow$ use **Attendance**
- `Matrix` $\rightarrow$ use **Grid**, **Schedule**, or **Table**
- `Ledger` $\rightarrow$ use **Logbook** or **Register**
- `Department` (as a staff/field label) $\rightarrow$ use **Faculty** or **Academic Stream**
- `NEB` / `Board Exam Mandate` $\rightarrow$ use **75% Attendance Target**, **Attendance Standing**, or **School Attendance Register**

### B. UI, Layout & Mobile (`393×873`) Parity Rules
- **Zero Literal `+` in Buttons:** Never write `+ Add` or `+ New` inside button text. Use a Lucide `<Plus />` icon paired with clean text (`Add Period`, `New Log`).
- **Card Styling:** Never apply `backdrop-blur-*` on repeated grid cards (causes mobile GPU jank). Use `.glass-card` instead.
- **Mobile Bottom Dock Clearance:** All dashboard views must include `pb-28 md:pb-8` bottom padding so the `64px` `MobileBottomNav` (`z-30`) never covers buttons, FAQs, or footers.
- **Zero Horizontal Overflow:** At `393px` mobile viewport width, `document.documentElement.scrollWidth <= window.innerWidth` must always hold. Wrap horizontal pill bars in `max-w-full overflow-x-auto no-scrollbar`.
- **Dual-Mode Design:** Every major workflow in LabSync has both a Desktop (`1440×900`) layout and a Mobile (`393×873`) layout (5-tab bottom dock, top-left hamburger drawer, Tactical Aisle Deck instead of 2D CAD floor map, stacked Obsidian Cards instead of desktop tables). Never break mobile layouts when editing desktop views.

### C. Print & PDF Engine Rules (`/print/*`)
- Use the native `PrintLayout` component and `INSTITUTION_CONFIG`—never add heavy third-party PDF libraries (`jspdf`, `pdfmake`).
- Internal Table of Contents links inside printable views MUST use native HTML `<a href="#section-id">` elements (never Next.js `<Link>`) so exported PDFs keep working internal jump links.
- Add `loading="eager"` and `decoding="sync"` to all `<img>` tags inside `/print/*` routes, and wrap cards/tables in `print:break-inside-avoid`.

---

## Phase 3: Active Project Context — Approach A Interactive User Manual
When building or updating `/guide` and `/print/manual`:
- **Single Source of Truth:** `lib/manual/manual-content.ts` powers both `/guide` and `/print/manual`.
- **Approach A (Interactive Product Studio):**
  - Sticky left chapter rail on desktop (compact chapter strip on mobile) with role accent colors, `"Got It"` checkmarks, mastery progress bar, Prev/Next stepping, and an `"All Chapters"` toggle.
  - **Auto-Playing "Live Demo Walkthrough Player" (`▶ Play Demo` / `⏸ Pause`):** Built directly inside `<AnnotatedScreenshot/>` using the captured PNG/WebP frames (0 MB video files), animating a segmented story progress bar, glowing cursor/touch-tap ripple on the active `(x%, y%)` pin, and a 1-line subtitle banner, while allowing live `Desktop (1440×900)` vs `Mobile Phone (393×873)` switching during playback.
  - **2 Interactive Sandboxes:** (1) Click-a-Seat Roll-Call & Color Threshold Sandbox (`≥85%` Optimal Emerald, `75–84%` Normal, `<75%` Low Rate Rose), and (2) Guard & Lock Sandbox (`Precaution Active` & schedule collision preview).
  - **Zero-Background Explainers:** `"I Want To..."` natural-language goal cards, Field Input Maps for modals/imports, `"Why Is This Locked?"` Guard Cards, and contextual `? Guide` deep-links (`/guide?chapter=<slug>`).
- **Role-Authentic Captures:** Use seeded demo accounts (`teacher@rrl.edu.np`, `incharge@rrl.edu.np`, `hod@rrl.edu.np`, `admin@rrl.edu.np`) so every role edition shows authentic menus and populated data.
- **1-Page Desk Cheat Sheet:** Support `/print/manual?edition=desk-card` formatted onto 1 single A4 page for printing and laminating beside the lab podium.

---

## Phase 4: Mandatory Verification Before Concluding
Never say "Done" until you have verified and reported:
1. `npx tsc --noEmit` exits with **0 errors**.
2. `npm run lint` exits with **0 errors**.
3. Summary of exact files changed (`git status --short`) and confirmation that no forbidden terminology or mobile layout regressions were introduced.