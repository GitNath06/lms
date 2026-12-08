# Design Document (v2): Zero-Knowledge Visual Atlas Manual (`/guide`) & Field Book PDF (`/print/manual`)

> **Date**: 2026-11-27  
> **Status**: Approved Expansion (Deep Coverage + Mobile-First UX + Lighter Login Guide)  
> **Branch**: `feature/student-terminal-agent`

---

## 1. Intent & Why

The initial v1 visual guide showed only 10 outer landing screens with short labels. While great for orienting top-level buttons, a complete beginner with zero prior background still needed to see **what happens inside modals, drawers, sub-tabs, mobile screens, and guard rules**.

v2 transforms `/guide` and `/print/manual` into a **complete Zero-Knowledge Visual Field Guide** covering **all 24 routes, nested dialogs/drawers, and mobile phone workflows**, while keeping login/signup coverage intentionally lightweight and keeping `/guide` effortless on `393px` mobile phones.

---

## 2. Goals & Constraints

- **Zero-Background Clarity**: Anyone can understand every workflow via multi-stage annotated screenshots (`1. Outer Screen` → `2. Inside Modal / Drawer` → `3. Mobile / Sub-Tab View`), plain-language field guides, and `"Why Is This Blocked?"` guard cards.
- **Mobile-First Ergo (`393px`)**:
  - Real mobile captures (`/computer-lab` Aisle Deck, `/schedules` Day-by-Day mobile cards, `/records/new` mobile sticky submit bar).
  - Mobile Pin Selector Chip Strip (`Pin 1`..`Pin 4`, `min-h-[44px]`) below `<AnnotatedScreenshot />` on narrow phones so fingers never miss small image dots.
  - Collapsible deep-dive `"Field Map, Procedure & Rules"` drawer inside each card so initial view stays clean and visual.
  - Strict `pb-28 md:pb-8` clearance above the 5-tab mobile bottom dock.
- **Lighter Login & Signup Coverage**: One crisp orientation block covering Sign In, 6-digit registration OTP, and Pending Review mode — no multi-page login filler.
- **Strict Repo Rules**: Zero literal `+` inside button labels, zero forbidden terminology (`Apparatus`, `Turnout`, `Matrix`, `Department` field regressions), zero `backdrop-blur-*` on repeated cards, native `<a href="#sec-...">` links inside `/print/manual`, `npx tsc --noEmit` exiting cleanly with 0 errors.

---

## 3. Architecture Upgrade

1. **Multi-Stage Storyboard Screenshot Pipeline (`scripts/capture-manual-screenshots.ts` → `public/manual/*.png`)**
   - Captures outer views, active/seeded states, inner modals/drawers (opened non-destructively), Admin tabs `01–04`, Maintenance tabs `1–3`, Analytics compliance + MTTR/Syllabus, Print Sheet preview, and 3 dedicated `393×873` mobile workflow views.
2. **Structured Deep Data Graph (`lib/manual/manual-content.ts`)**
   - `ManualVisualCard` upgrades from single screenshot to `stages: ManualStoryboardStage[]` (`Outer View`, `Inside Modal / Drawer`, `Mobile View` / `Sub-Tabs`), PLUS:
     - `procedureSteps: string[]` (explicit beginner end-to-end numbered recipe)
     - `fieldInputs: Array<{ field: string; rule: string; example?: string }>` (exact inputs/values)
     - `guardRules: Array<{ symptom: string; reason: string }>` (*"Why is this blocked or locked?"*)
   - Plus top-level:
     - `BEGINNER_GOALS` (*"I Want To..."* quick problem-to-feature jumper)
     - `ROLE_CHECKLISTS` (*"Day-1 Interactive Checklist"* persisted in `localStorage` per role)
     - `ROLE_CAPABILITIES` (*"Who Can Do What?"* clean role comparison table)
     - `PRINT_EXPORT_GUIDE` (*"Which Print Sheet or Export Should I Pick?"* covering all 5 `/print/*` registers + Excel/CSV)
3. **Mobile-Ready Interactive View (`components/guide/interactive-manual-view.tsx`)**
   - Keeps `/guide` airy and visual at first glance: Day-1 Checklist + `"I Want To..."` Goal Chips + 4-Step SVG Loop + Interactive Storyboard Cards + `"Expand Field Map, Recipe & Guard Rules"` toggle + 10-Second UI Pill Cheat-Sheet + Shortcuts/FAQs.
   - Synchronized mobile pin tap strip (`sm:hidden`) + bidirectional hover/click pins (`AnnotatedScreenshot`).
4. **Chaptered Graphic A4 Field Book (`components/guide/printable-manual-view.tsx`)**
   - Renders Cover + Visual Architecture SVG + 2-Column Clickable TOC + Color Key + Role Capability Table + Print Sheet Chooser, followed by multi-stage annotated spreads with `print:break-inside-avoid`, compact procedure recipes, field tables, and guard callouts.
