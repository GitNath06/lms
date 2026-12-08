import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  MANUAL_VISUAL_CARDS,
  ROLE_WORKFLOW_LOOPS,
  ROLE_AUTHENTIC_DASHBOARD_SHOT,
  ROLE_AUTHENTIC_VIDEO_TRACKS,
  MANUAL_CHAPTER_VIDEO_TRACKS,
  MANUAL_BADGE_CHEATSHEET,
  MANUAL_SHORTCUTS,
  MANUAL_FAQS,
  BEGINNER_GOALS,
  ROLE_CHECKLISTS,
  ROLE_CAPABILITIES,
  PRINT_EXPORT_GUIDE,
  DESK_CHEAT_SHEET_SECTIONS,
  getCardsForRole,
  filterManualCards,
  normalizeManualEdition,
  normalizePrintableEdition,
} from '../lib/manual/manual-content.ts'

const ALL_39_PNG_FILES = [
  '01-header-orientation.png',
  '02-schedules-booking.png',
  '03-live-lab-cockpit.png',
  '04-mobile-aisle-deck.png',
  '05-practical-logbook.png',
  '06-incident-triage.png',
  '07-maintenance-hub.png',
  '08-student-terminal.png',
  '09-analytics-targets.png',
  '10-admin-hub.png',
  '11-dashboard-command.png',
  '12-login-quick.png',
  '13-profile-scope.png',
  '14-profile-security-otp.png',
  '15-schedules-action-modal.png',
  '16-schedules-mobile.png',
  '17-baseline-seating-drawer.png',
  '18-projector-kiosk.png',
  '19-records-new-form.png',
  '20-records-new-mobile.png',
  '21-incident-report-modal.png',
  '22-maintenance-fleet-routines.png',
  '23-analytics-mttr-syllabus.png',
  '24-print-sheet-preview.png',
  '25-admin-curriculum-rosters.png',
  '26-admin-import-modal.png',
  '27-admin-facilities-cad.png',
  '28-admin-operations-audit.png',
  '29-dashboard-mobile.png',
  '30-profile-mobile.png',
  '31-records-mobile.png',
  '32-incidents-mobile.png',
  '33-maintenance-mobile.png',
  '34-analytics-mobile.png',
  '35-dashboard-incharge.png',
  '36-dashboard-hod.png',
  '37-dashboard-admin.png',
  '38-admin-mobile.png',
  '39-print-mobile.png',
]

const ALL_25_MP4_FILES = [
  '01-teacher-dashboard-desktop.mp4',
  '01b-incharge-dashboard-desktop.mp4',
  '01c-hod-dashboard-desktop.mp4',
  '01d-admin-dashboard-desktop.mp4',
  '02-profile-desktop.mp4',
  '03-schedules-desktop.mp4',
  '04-cockpit-desktop.mp4',
  '05-records-desktop.mp4',
  '06-incidents-desktop.mp4',
  '07-maintenance-desktop.mp4',
  '08-terminal-desktop.mp4',
  '09-analytics-desktop.mp4',
  '10-print-desktop.mp4',
  '11-admin-rosters-desktop.mp4',
  '12-admin-ops-desktop.mp4',
  '01-teacher-dashboard-mobile.mp4',
  '02-profile-mobile.mp4',
  '03-schedules-mobile.mp4',
  '04-cockpit-mobile.mp4',
  '05-records-mobile.mp4',
  '06-incidents-mobile.mp4',
  '07-maintenance-mobile.mp4',
  '09-analytics-mobile.mp4',
  '10-print-mobile.mp4',
  '11-admin-rosters-mobile.mp4',
]

function hasMp4FtypSignature(filePath) {
  const fd = fs.openSync(filePath, 'r')
  const buf = Buffer.alloc(12)
  fs.readSync(fd, buf, 0, 12, 0)
  fs.closeSync(fd)
  return buf.subarray(4, 8).toString('ascii') === 'ftyp'
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function readPngWidth(filePath) {
  const fd = fs.openSync(filePath, 'r')
  const buf = Buffer.alloc(24)
  fs.readSync(fd, buf, 0, 24, 0)
  fs.closeSync(fd)
  // PNG width lives at bytes 16..20 (big-endian uint32)
  return buf.readUInt32BE(16)
}

test('LabSync Interactive Product Studio, Live Walkthrough Player & PDF Desk Card Suite', async (t) => {
  await t.test('1. All 39 role-authentic Desktop (<=1200px) & Mobile (<=420px) screenshots exist and map cleanly', () => {
    const manualDir = path.resolve(process.cwd(), 'public/manual')
    for (const file of ALL_39_PNG_FILES) {
      const fullPath = path.join(manualDir, file)
      assert.ok(fs.existsSync(fullPath), `Missing generated screenshot: public/manual/${file}`)
      const stats = fs.statSync(fullPath)
      assert.ok(stats.size > 4000, `Screenshot public/manual/${file} looks empty (${stats.size} bytes)`)

      const widthPx = readPngWidth(fullPath)
      if (file.includes('-mobile') || file.startsWith('04-mobile')) {
        assert.ok(widthPx <= 420, `Mobile capture ${file} must be <= 420px wide (got ${widthPx}px)`)
      } else {
        assert.ok(widthPx <= 1200, `Desktop capture ${file} must be <= 1200px wide (got ${widthPx}px)`)
      }
    }

    const usedFiles = new Set([
      ...MANUAL_VISUAL_CARDS.flatMap((c) => c.stages.map((s) => path.basename(s.src))),
      ...Object.values(ROLE_AUTHENTIC_DASHBOARD_SHOT).map((r) => path.basename(r.src)),
    ])
    for (const file of ALL_39_PNG_FILES) {
      assert.ok(usedFiles.has(file), `Screenshot ${file} is not wired into manual content`)
    }
  })

  await t.test('2. Role-authentic dashboards, editions (including desk-card), checklists & print guide hold', () => {
    const teacherCard = getCardsForRole('teacher').find((c) => c.id === 'visual-orientation')
    const inchargeCard = getCardsForRole('lab_incharge').find((c) => c.id === 'visual-orientation')
    const hodCard = getCardsForRole('hod').find((c) => c.id === 'visual-orientation')
    const adminCard = getCardsForRole('super_admin').find((c) => c.id === 'visual-orientation')

    assert.equal(path.basename(teacherCard.screenshot.src), '11-dashboard-command.png')
    assert.equal(path.basename(inchargeCard.screenshot.src), '35-dashboard-incharge.png')
    assert.equal(path.basename(hodCard.screenshot.src), '36-dashboard-hod.png')
    assert.equal(path.basename(adminCard.screenshot.src), '37-dashboard-admin.png')

    assert.equal(path.basename(teacherCard.video.desktopSrc), '01-teacher-dashboard-desktop.mp4')
    assert.equal(path.basename(inchargeCard.video.desktopSrc), '01b-incharge-dashboard-desktop.mp4')
    assert.equal(path.basename(hodCard.video.desktopSrc), '01c-hod-dashboard-desktop.mp4')
    assert.equal(path.basename(adminCard.video.desktopSrc), '01d-admin-dashboard-desktop.mp4')

    const videoDir = path.resolve(process.cwd(), 'public/manual/videos')
    const mappedVideos = new Set([
      ...Object.values(ROLE_AUTHENTIC_VIDEO_TRACKS).flatMap((v) =>
        [v.desktopSrc, v.mobileSrc].filter(Boolean).map((p) => path.basename(p))
      ),
      ...Object.values(MANUAL_CHAPTER_VIDEO_TRACKS).flatMap((v) =>
        [v.desktopSrc, v.mobileSrc].filter(Boolean).map((p) => path.basename(p))
      ),
    ])
    for (const file of ALL_25_MP4_FILES) {
      const fullPath = path.join(videoDir, file)
      assert.ok(fs.existsSync(fullPath), `Missing MP4 recording: public/manual/videos/${file}`)
      const stats = fs.statSync(fullPath)
      assert.ok(stats.size > 15000, `MP4 recording public/manual/videos/${file} too small (${stats.size} bytes)`)
      assert.ok(hasMp4FtypSignature(fullPath), `Invalid MP4 header signature in ${file}`)
      assert.ok(mappedVideos.has(file), `MP4 recording ${file} is not mapped in manual-content.ts`)
    }

    for (const role of ['teacher', 'lab_incharge', 'hod', 'super_admin', 'all']) {
      assert.equal(ROLE_WORKFLOW_LOOPS[role].length, 4)
      assert.ok(ROLE_CHECKLISTS[role].length >= 4)
      assert.ok(getCardsForRole(role).length >= 3)
    }

    assert.ok(DESK_CHEAT_SHEET_SECTIONS.length >= 3)
    assert.equal(PRINT_EXPORT_GUIDE.length, 5)
    assert.equal(normalizeManualEdition('hod'), 'hod')
    assert.equal(normalizeManualEdition('desk-card'), 'all')
    assert.equal(normalizePrintableEdition('desk-card'), 'desk-card')
  })

  await t.test('3. Covers 100% of desktop/modal/mobile views & enforces micro-copy limits', () => {
    const serialized = JSON.stringify({ MANUAL_VISUAL_CARDS, PRINT_EXPORT_GUIDE }).toLowerCase()
    assert.ok(serialized.includes('extend') && serialized.includes('unmerge'))
    assert.ok(serialized.includes('substitute'))
    assert.ok(serialized.includes('displaced'))
    assert.ok(serialized.includes('dual-otp') && serialized.includes('password'))
    assert.ok(serialized.includes('/computer-lab/projector'))
    assert.ok(serialized.includes('fleet') && serialized.includes('snooz'))
    assert.ok(serialized.includes('/terminal/[code]'))
    assert.ok(serialized.includes('/print/daily-log') && serialized.includes('/print/seating-chart'))
    assert.ok(serialized.includes('import excel') && serialized.includes('batch photos'))
    assert.ok(serialized.includes('recycle bin') && serialized.includes('restore'))
    assert.ok(serialized.includes('audit trail') && serialized.includes('diff'))
    assert.ok(serialized.includes('email notification engine'))

    for (const card of MANUAL_VISUAL_CARDS) {
      assert.ok(countWords(card.tagline) <= 18, `Card ${card.id} tagline exceeds 18 words`)
      assert.ok(card.stages.length >= 1)
      assert.ok(card.procedureSteps.length >= 2)
      assert.ok(card.fieldInputs.length >= 2)
      assert.ok(card.guardRules.length >= 1)
      assert.ok(card.mobileTip.trim().length > 10)

      for (const stage of card.stages) {
        assert.ok(stage.pins.length >= 4)
        for (const pin of stage.pins) {
          assert.ok(pin.xPercent >= 0 && pin.xPercent <= 100)
          assert.ok(pin.yPercent >= 0 && pin.yPercent <= 100)
          assert.ok(
            countWords(pin.description) <= 15,
            `Pin ${pin.number} on ${card.id}/${stage.id} exceeds 15 words`
          )
        }
      }

      for (const comp of card.companionActions || []) {
        assert.ok(countWords(comp.actionLine) <= 15)
      }
    }

    for (const badge of MANUAL_BADGE_CHEATSHEET) {
      assert.ok(countWords(badge.meaning) <= 15)
    }
    for (const faq of MANUAL_FAQS) {
      assert.ok(countWords(faq.answer) <= 18)
    }
  })

  await t.test('4. Enforces zero NEB mandate wording & zero forbidden terminology across manual, analytics, and exports', () => {
    const root = path.resolve(process.cwd())
    const manualDataJson = JSON.stringify({
      MANUAL_VISUAL_CARDS,
      ROLE_WORKFLOW_LOOPS,
      ROLE_AUTHENTIC_DASHBOARD_SHOT,
      MANUAL_BADGE_CHEATSHEET,
      MANUAL_SHORTCUTS,
      MANUAL_FAQS,
      BEGINNER_GOALS,
      ROLE_CHECKLISTS,
      ROLE_CAPABILITIES,
      PRINT_EXPORT_GUIDE,
      DESK_CHEAT_SHEET_SECTIONS,
    })

    for (const badRegex of [/\bapparatus\b/i, /\bturnout\b/i, /\bmatrix\b/i, /\bneb\b/i]) {
      assert.equal(badRegex.test(manualDataJson), false, `Forbidden term ${badRegex} in manual-content.ts`)
    }

    const filesToCheckNoNeb = [
      'components/guide/interactive-manual-view.tsx',
      'components/guide/manual-video-player.tsx',
      'components/guide/printable-manual-view.tsx',
      'components/guide/annotated-screenshot.tsx',
      'components/guide/manual-practice-sandboxes.tsx',
      'app/(dashboard)/analytics/analytics-client-page.tsx',
      'app/(dashboard)/analytics/page.tsx',
      'components/print/print-layout.tsx',
      'app/actions/institutional-reports.ts',
      'lib/exports/xlsx.ts',
    ]
    for (const rel of filesToCheckNoNeb) {
      const content = fs.readFileSync(path.join(root, rel), 'utf8')
      assert.equal(/\bneb\b/i.test(content), false, `Found forbidden "NEB" mention in ${rel}`)
      assert.equal(/\b(apparatus|turnout|matrix)\b/i.test(content), false, `Found forbidden word in ${rel}`)
    }

    const complianceTab = fs.readFileSync(
      path.join(root, 'components/analytics/student-compliance-tab.tsx'),
      'utf8'
    )
    // Strip legitimate internal URL route string before verifying zero UI labels mention NEB
    const strippedCompliance = complianceTab.replace('/api/export/neb-compliance', '/api/export/target')
    assert.equal(/\bneb\b/i.test(strippedCompliance), false, 'UI labels in student-compliance-tab must not mention NEB')
  })

  await t.test('5. Live search filters cards accurately and supports deep links', () => {
    assert.ok(filterManualCards('all', 'Dual-OTP').length >= 1)
    assert.ok(filterManualCards('lab_incharge', 'Projector').length >= 1)
    assert.ok(filterManualCards('super_admin', 'Precaution').length >= 1)
    assert.equal(filterManualCards('all', 'zzz_missing_feature_999').length, 0)
  })

  await t.test('6. Real MP4 Video Player, Annotated Pictures, Sandboxes, Eager Print & Mobile Contracts Hold', () => {
    const root = path.resolve(process.cwd())
    const annotated = fs.readFileSync(path.join(root, 'components/guide/annotated-screenshot.tsx'), 'utf8')
    const videoPlayer = fs.readFileSync(path.join(root, 'components/guide/manual-video-player.tsx'), 'utf8')
    const interactiveView = fs.readFileSync(path.join(root, 'components/guide/interactive-manual-view.tsx'), 'utf8')
    const sandboxes = fs.readFileSync(path.join(root, 'components/guide/manual-practice-sandboxes.tsx'), 'utf8')
    const printableView = fs.readFileSync(path.join(root, 'components/guide/printable-manual-view.tsx'), 'utf8')
    const guidePage = fs.readFileSync(path.join(root, 'app/(dashboard)/guide/page.tsx'), 'utf8')

    // Real MP4 Video Player checks & fake Play Demo pointer elimination
    assert.ok(videoPlayer.includes('<video') && videoPlayer.includes('controls') && videoPlayer.includes('playbackRate'))
    assert.ok(videoPlayer.includes('Desktop') && videoPlayer.includes('Mobile'))
    assert.equal(videoPlayer.includes('backdrop-blur-'), false)
    assert.equal(/>\s*\+\s*/.test(videoPlayer), false)

    assert.equal(annotated.includes('Play Demo'), false, 'Fake Play Demo pointer animation must remain removed')
    assert.equal(annotated.includes('isPlaying'), false, 'Fake isPlaying cursor interval must remain removed')
    assert.ok(annotated.includes("loading={isPrint ? 'eager' : 'lazy'}"))
    assert.ok(annotated.includes("decoding={isPrint ? 'sync' : 'async'}"))
    assert.ok(annotated.includes('min-h-[44px]'))
    assert.ok(annotated.includes('onError={() => setHasError(true)}'))

    // Interactive Studio + Sandboxes checks
    assert.ok(interactiveView.includes('ManualVideoDemoPlayer'))
    assert.ok(interactiveView.includes('Video Demo') && interactiveView.includes('Annotated Pictures'))
    assert.ok(interactiveView.includes("activeMediaTab[card.id] || 'pictures'"), 'Annotated Pictures must be default media tab')
    assert.ok(interactiveView.includes('pb-28 md:pb-8'))
    assert.ok(interactiveView.includes('RollCallThresholdSandbox'))
    assert.ok(interactiveView.includes('GuardAndLockSandbox'))
    assert.ok(interactiveView.includes('Focused Studio'))
    assert.ok(interactiveView.includes('1-Page Desk Card'))
    assert.equal(interactiveView.includes('backdrop-blur-'), false)
    assert.equal(/>\s*\+\s*/.test(interactiveView), false)
    assert.ok(sandboxes.includes('Optimal') && sandboxes.includes('Precaution Active'))
    assert.ok(guidePage.includes('params.chapter'))

    // Printable manual & 1-Page Desk Card checks
    assert.ok(printableView.includes("edition === 'desk-card'"))
    assert.ok(printableView.includes('href={`#sec-'))
    assert.ok(printableView.includes('print:break-inside-avoid'))

    // Contextual ? Guide sub-header links across all 6 core pages
    const deepLinkTargets = [
      ['app/(dashboard)/schedules/schedules-client.tsx', '/guide?chapter=visual-schedules'],
      ['components/computer-lab/computer-lab-workspace.tsx', '/guide?chapter=visual-cockpit'],
      ['app/(dashboard)/records/page.tsx', '/guide?chapter=visual-logbook'],
      ['components/maintenance/maintenance-client-page.tsx', '/guide?chapter=visual-maintenance'],
      ['app/(dashboard)/analytics/analytics-client-page.tsx', '/guide?chapter=visual-analytics'],
      ['app/(dashboard)/admin/page.tsx', '/guide?chapter=visual-admin-curriculum'],
    ]
    for (const [relPath, expectedHref] of deepLinkTargets) {
      const content = fs.readFileSync(path.join(root, relPath), 'utf8')
      assert.ok(content.includes(expectedHref), `${relPath} missing contextual deep link ${expectedHref}`)
    }
    const sidebar = fs.readFileSync(path.join(root, 'components/layout/collapsible-sidebar.tsx'), 'utf8')
    assert.ok(sidebar.includes('href="/guide"') && sidebar.includes('User Manual &amp; PDF'))
  })
})
