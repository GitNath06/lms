# Deep Zero-Knowledge Visual Manual & Field Book Implementation Plan (v2)

> **For agentic workers:** Implementing directly per approved expansion prompt cleanly and modularly.

**Goal:** Upgrade `/guide` and `/print/manual` from 10 top-level captures into a complete ~25-capture multi-stage storyboard manual covering inside modals, drawers, tabs, field inputs, guard rules, beginner checklists, and dedicated mobile workflows (while keeping login lighter).

**Architecture:** Extend `scripts/capture-manual-screenshots.ts` with non-destructive clicks/tabs/mobile views in `public/manual/`, upgrade `lib/manual/manual-content.ts` with `ManualStoryboardStage[]`, `fieldInputs`, `procedureSteps`, `guardRules`, `BEGINNER_GOALS`, `ROLE_CHECKLISTS`, `ROLE_CAPABILITIES`, and `PRINT_EXPORT_GUIDE`, enhance `AnnotatedScreenshot` with a `sm:hidden` mobile thumb-pin selector bar, and upgrade `InteractiveManualView` + `PrintableManualView`.

**Global Constraints:** Zero literal `+` in buttons; zero forbidden terms (`Apparatus`, `Turnout`, `Matrix`, `Department` fields); zero `backdrop-blur-*` on repeated cards; `pb-28 md:pb-8`; native `<a href="#sec-...">` TOC links; `npx tsc --noEmit` = 0 errors.

---

### Task 1: Expand Playwright Screenshot Pipeline (`scripts/capture-manual-screenshots.ts`)
- Capture outer views + active/inside modals + all Admin `01–04` / Maintenance / Analytics / Records/new / Print preview / Mobile screens non-destructively into `public/manual/*.png`.
- Inspect key new captures via `read_file` to verify crisp framing and pixel-calibrate callout coordinates.

### Task 2: Enhance `<AnnotatedScreenshot />` for Mobile Thumbs (`components/guide/annotated-screenshot.tsx`)
- Keep crisp desktop & mobile bezel frames and glowing pin overlays.
- Add compact `sm:hidden` scrollable `"Tap Pin:"` pill buttons (`min-h-[44px]`) directly beneath mobile-rendered screenshots in interactive mode so touch users never struggle hitting tiny dots on scaled images.

### Task 3: Upgrade `lib/manual/manual-content.ts` to Full Storyboard + Zero-Knowledge Schema
- Add `stages` per card (switching smoothly between Outer View, Inside Modal/Drawer, Sub-Tabs, and Mobile View).
- Add plain-language `procedureSteps`, `fieldInputs`, `guardRules`, `BEGINNER_GOALS` (*"I Want To..."*), `ROLE_CHECKLISTS` (*"Day-1 Checklist"*), `ROLE_CAPABILITIES` (*"Who Can Do What?"*), and `PRINT_EXPORT_GUIDE` (*all 5 A4 print sheets + Excel/CSV*).
- Keep every visual pin description `<= 15` words while providing rich expandable beginner recipes & field rules inside each card! Keep `/login` & signup lightweight in a crisp single quick-start card.

### Task 4: Upgrade `/guide` & `/print/manual` UI Components
- `components/guide/interactive-manual-view.tsx`: Role switcher, Day-1 interactive checklist (`localStorage`), `"I Want To..."` quick goal chips, 4-Step SVG workflow strip, Storyboard stage tabs inside each card, interactive pin list, collapsible `"Field Map, Step-by-Step Procedure & Why Blocked?"` deep-dive panel, Print Chooser, Who-Does-What matrix, Badge Cheat-Sheet, Shortcuts & FAQs, `pb-28 md:pb-8`.
- `components/guide/printable-manual-view.tsx`: Edition selector (`Teacher Field Guide`, `Lab In-Charge Guide`, `HOD Guide`, `Admin Guide`, `Complete Visual Manual`), Page 1 SVG Architecture + Clickable 2-Col TOC + Badge Key + Role Capabilities, and `print:break-inside-avoid` Storyboard Visual Spreads including inside modals, step procedures, field tables, guard boxes, and Print Sheet guide.

### Task 5: Automated Test Suite Verification & Task Log Update
- Expand `tests/interactive-manual.test.mjs` to validate all new PNG captures exist cleanly, all stages/fieldInputs/guardRules/goals/checklists/capabilities are intact, mobile pin chips & `pb-28 md:pb-8` hold, terminology stays clean, and `npx tsc --noEmit` exits cleanly with 0 errors.
