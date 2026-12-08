# Task 105: Interactive Product Studio (`/guide`), Live Demo Walkthrough Player & 1-Page Desk Card PDF (`/print/manual`)

> **Date**: 2026-11-27  
> **Branch**: `feature/student-terminal-agent`  
> **Status**: COMPLETED & VERIFIED

---

## 1. Objective
Upgrade `/guide` and `/print/manual` into **Approach A — Interactive Product Studio** with an auto-playing **Live Demo Walkthrough Player**, interactive hands-on practice sandboxes, role-authentic screenshots (`Teacher`, `Lab In-Charge`, `HOD`, `Super Admin`), `393×873` mobile phone views across every major page, a **1-Page Printable Lab Desk Cheat Sheet** (`?edition=desk-card`), contextual `? Guide` deep links across core pages, and clean removal of false `"NEB"` mandate wording across manual, analytics UI, and exports.

---

## 2. Implemented Changes

### Role-Authentic Demo Accounts & Universal Dual-Viewport Captures (`public/manual/*.png`)
- Added [`scripts/setup-guide-demo-accounts.mjs`](../../scripts/setup-guide-demo-accounts.mjs) to recreate and verify `teacher@rrl.edu.np` (`Prakash Adhikari`) and `incharge@rrl.edu.np` (`Rajesh Sharma`) alongside `hod@rrl.edu.np` (`Head of Department`) and `admin@rrl.edu.np` (`Super Administrator`), seeding dedicated non-colliding demo subjects/weekly slots for `teacher@rrl.edu.np`.
- Upgraded [`scripts/capture-manual-screenshots.ts`](../../scripts/capture-manual-screenshots.ts) to capture **39 PNG screenshots** at compact `deviceScaleFactor: 1` sizing (`<= 1200px` desktop / `<= 420px` mobile) across all 4 roles cleanly (`Teacher`, `Lab In-Charge`, `HOD`, `Super Admin`, plus fullscreen Student Terminal Kiosk), adding `393×873` mobile phone captures across `/`, `/profile`, `/schedules`, `/computer-lab`, `/records`, `/records/new`, `/records/incidents`, `/maintenance`, `/analytics`, `/print/records`, and `/admin`.

### Real Playwright + FFmpeg `.mp4` Video Pipeline & Dual Device Player (`manual-video-player.tsx`, `annotated-screenshot.tsx`)
- Replaced the simulated cursor-over-image overlay with **25 real Playwright + FFmpeg H.264 `.mp4` workflow recordings** in [`public/manual/videos/`](../../public/manual/videos/) captured via [`scripts/capture-manual-videos.ts`](../../scripts/capture-manual-videos.ts) (`npm run manual:videos`), complete with live browser/DOM cursor & ripple recording, route prewarming, `Desktop (1200×760)` coverage across all 12 manual chapters + all 4 role dashboards (`Teacher`, `Lab In-Charge`, `HOD`, `Super Admin`), and `Mobile (393×873)` phone captures.
- Built [`components/guide/manual-video-player.tsx`](../../components/guide/manual-video-player.tsx) (`ManualVideoDemoPlayer`) rendering a native HTML5 `<video controls playsInline preload="metadata">` player framed in Desktop Browser Chrome or Smartphone Dynamic Island Bezels with `0.75x | 1x | 1.25x | 1.5x` speed controls, `Desktop` vs `Mobile` recording switching, poster thumbnails from `public/manual/*.png`, and Play/Pause/Restart footer controls.
- Stripped all simulated `Play Demo` / `isPlaying` cursor overlay logic out of [`components/guide/annotated-screenshot.tsx`](../../components/guide/annotated-screenshot.tsx), retaining it purely for static interactive pin inspection (`1..4`), touch-friendly mobile `min-h-[44px]` pin selectors, `loading="eager"` / `decoding="sync"` print readiness, and Desktop/Mobile bezels.

### Approach A Interactive Product Studio & Live Mini-Sandboxes
- Added [`components/guide/manual-practice-sandboxes.tsx`](../../components/guide/manual-practice-sandboxes.tsx) providing two interactive practice tools inside `/guide`:
  1. **Click-a-Seat Roll-Call & 75% Target Simulator** (`Optimal >= 85%` -> `Normal 75–84%` -> `Below 75% Target` + Displaced Student warning).
  2. **Guard & Lock Sandbox** (`Precaution Active` unlock simulation, `Triple-Collision` reschedule resolution, `Holiday Recess`, `10-Min Upcoming Hold`, and `Offline Outbox` explainers).
- Upgraded [`lib/manual/manual-content.ts`](../../lib/manual/manual-content.ts) (`ROLE_AUTHENTIC_DASHBOARD_SHOT`, `ROLE_AUTHENTIC_VIDEO_TRACKS`, `MANUAL_CHAPTER_VIDEO_TRACKS`, `DESK_CHEAT_SHEET_SECTIONS`, `normalizePrintableEdition`, zero `"NEB"` / forbidden terms) and [`components/guide/interactive-manual-view.tsx`](../../components/guide/interactive-manual-view.tsx) with an **`Annotated Pictures` (default) vs `Video Demo` (MP4)** mode switcher per chapter, sticky chapter mastery rail on desktop, horizontal chapter switcher on mobile, `Focused Studio` vs `All Chapters` mode toggle, Prev/Next chapter stepping, `"Got It"` checkmarks persisted in `localStorage`, and `?chapter=<slug>` deep-linking in [`app/(dashboard)/guide/page.tsx`](../../app/(dashboard)/guide/page.tsx).

### Chaptered Field Book, 1-Page Desk Cheat Sheet & Contextual Guide Links
- Upgraded [`components/guide/printable-manual-view.tsx`](../../components/guide/printable-manual-view.tsx) and [`app/(dashboard)/print/manual/page.tsx`](../../app/(dashboard)/print/manual/page.tsx) to support role editions plus `/print/manual?edition=desk-card` (1-page laminated podium reference card).
- Added a persistent **User Manual & PDF** destination to the desktop sidebar, alongside the profile-menu entry.
- Added unobtrusive `? Guide` links in page headers on `/schedules`, `/computer-lab`, `/records`, `/maintenance`, `/analytics`, and `/admin`.
- Purged `"NEB"` mandate phrasing across `/guide`, `/print/manual`, `components/analytics/student-compliance-tab.tsx`, `app/(dashboard)/analytics/*`, `app/actions/institutional-reports.ts`, `lib/exports/xlsx.ts`, `app/api/export/[type]/route.ts`, and `components/print/print-layout.tsx`, replacing it with **75% Attendance Target** / **School Attendance Register** terminology.

---

## 3. Verification
- **Role-Authentic Accounts, 39 Screenshots & 25 MP4 Videos**: Executed [`scripts/setup-guide-demo-accounts.mjs`](../../scripts/setup-guide-demo-accounts.mjs), [`scripts/capture-manual-screenshots.ts`](../../scripts/capture-manual-screenshots.ts) (39 PNGs in `public/manual/`), and [`scripts/capture-manual-videos.ts`](../../scripts/capture-manual-videos.ts) (25 H.264 `.mp4` files in `public/manual/videos/` with `ftyp` signatures).
- **Live Mobile E2E Playwright Verification**: Verified `/guide?chapter=visual-schedules` & `/print/manual?edition=desk-card` at `393×873`:
  - `Video Demo` renders native `<video>` with `src="/manual/videos/03-schedules-desktop.mp4"` (`readyState: 4`), switches to `03-schedules-mobile.mp4` cleanly with persisted `playbackRate: 1.5`, and rejects any legacy fake `Play Demo` button (`hasFakePlayDemoBtn: false`).
  - Zero horizontal overflow (`scrollWidth: 393`, `innerWidth: 393`) across both `Video Demo` and `Annotated Pictures` tabs, plus working interactive sandboxes and 1-page Desk Card print view.
- **Automated Test Suite**: `node --experimental-strip-types --import ./tests/register-hooks.mjs --test tests/interactive-manual.test.mjs` — **7/7 passed, 0 failed**.
- **TypeScript Strict Check**: `npx tsc --noEmit` — **0 errors** (exit code `0`).
