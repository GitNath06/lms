import { chromium, type Browser, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { spawn, type ChildProcess } from 'node:child_process'
import { createTerminalSessionToken } from '../lib/security/terminal-token'

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const OUT_DIR = path.resolve(process.cwd(), 'public/manual')

async function isServerAlive(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url}/login`, { method: 'GET' })
    return res.ok || res.status < 500
  } catch {
    return false
  }
}

async function ensureServer(): Promise<{ proc: ChildProcess | null }> {
  if (await isServerAlive(BASE_URL)) {
    console.log(`Connected to running local server at ${BASE_URL}`)
    return { proc: null }
  }

  console.log(`Starting Next.js server at ${BASE_URL}...`)
  const proc = spawn('npm', ['run', 'dev'], {
    cwd: process.cwd(),
    shell: true,
    stdio: 'ignore',
    detached: false,
  })

  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1500))
    if (await isServerAlive(BASE_URL)) {
      console.log('Local Next.js server is ready.')
      return { proc }
    }
  }

  proc.kill()
  throw new Error(`Timed out waiting for Next.js server at ${BASE_URL}`)
}

async function cleanTransientOverlays(page: Page) {
  await page
    .addStyleTag({
      content: `
        nextjs-portal,
        [data-nextjs-toast],
        [data-next-badge-root] {
          display: none !important;
          opacity: 0 !important;
          visibility: hidden !important;
        }
      `,
    })
    .catch(() => {})

  await page.evaluate(() => {
    document.querySelectorAll('nextjs-portal').forEach((el) => {
      ;(el as HTMLElement).style.display = 'none'
    })
    document.querySelectorAll('div, button, aside, section').forEach((el) => {
      const style = window.getComputedStyle(el)
      if (style.position === 'fixed') {
        const text = (el.textContent || '').trim()
        if (
          text.includes('Install LabSync Terminal') ||
          text.includes('Station Rig') ||
          text.includes('Test Time') ||
          text.includes('1 Issue')
        ) {
          ;(el as HTMLElement).style.display = 'none'
        }
      }
    })
  })
}

async function settlePage(page: Page, waitSelector?: string, extraMs = 1200) {
  await page.waitForLoadState('domcontentloaded')
  try {
    await page.waitForLoadState('networkidle', { timeout: 6000 })
  } catch {
    // Active polling / SSE streams may keep network open
  }
  if (waitSelector) {
    try {
      await page.waitForSelector(waitSelector, { timeout: 9000 })
    } catch {}
  }
  await page.evaluate(async () => {
    try {
      await document.fonts.ready
    } catch {}
  })
  await page.waitForTimeout(extraMs)
  await cleanTransientOverlays(page)
  await page.waitForTimeout(150)
}

async function getMainClip(page: Page) {
  const rect = await page.evaluate(() => {
    const main = document.querySelector('main')
    if (!main) return null
    const r = main.getBoundingClientRect()
    return {
      x: Math.max(0, Math.round(r.left)),
      y: Math.max(0, Math.round(r.top)),
      width: Math.min(1200, Math.round(r.width)),
      height: Math.min(760, Math.round(window.innerHeight - Math.max(0, r.top))),
    }
  })
  if (rect && rect.width > 300 && rect.height > 200) {
    return rect
  }
  return { x: 256, y: 64, width: 944, height: 756 }
}

async function loginAsAccount(page: Page, email: string, password: string) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(700)
    if (!page.url().includes('/login')) return

    const emailInput = page.locator('input[name="email"]')
    const visible = await emailInput.isVisible({ timeout: 25000 }).catch(() => false)
    if (visible) break
    if (attempt === 2) {
      throw new Error(`Login email input never became visible for ${email}`)
    }
  }

  await page.locator('input[name="email"]').fill(email)
  await page.locator('input[name="password"]').fill(password)

  await page
    .locator('button:has-text("Sign In to Laboratory Portal"), button[type="submit"]')
    .first()
    .click()
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 45000 })
  await settlePage(page, undefined, 1400)
}

async function createAuthedContext(
  browser: Browser,
  mode: 'desktop' | 'mobile',
  email: string,
  password: string
) {
  // deviceScaleFactor: 1 keeps captured images sharp yet compact (<= 1200px desktop / 393px mobile)
  const ctx =
    mode === 'desktop'
      ? await browser.newContext({
          viewport: { width: 1200, height: 820 },
          deviceScaleFactor: 1,
          colorScheme: 'light',
        })
      : await browser.newContext({
          viewport: { width: 393, height: 873 },
          deviceScaleFactor: 1,
          isMobile: true,
          hasTouch: true,
          colorScheme: 'light',
        })

  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('theme', 'light')
      localStorage.removeItem('sidebar_collapsed_v1')
      localStorage.setItem('pwa_prompt_dismissed', 'true')
      localStorage.setItem('labsync_pwa_install_dismissed', 'true')
    } catch {}
  })

  const page = await ctx.newPage()
  await loginAsAccount(page, email, password)
  return { ctx, page }
}

async function addTerminalCookie(page: Page, stationCode = 'PC-01') {
  let stationId = '3435ea78-25ce-41d9-bd45-0c4387b22424'
  let machineGuid = 'ce723115-5c2c-40bb-8545-a7616d2d6f5b-20-4E-F6-BC-E8-37'

  try {
    const { getPgPool } = await import('../lib/db')
    const pool = getPgPool()
    const res = await pool.query(
      'SELECT id, machine_guid FROM public.workstations WHERE LOWER(label) = LOWER($1) LIMIT 1',
      [stationCode]
    )
    if (res.rows.length > 0) {
      stationId = res.rows[0].id
      machineGuid = res.rows[0].machine_guid || machineGuid
    }
  } catch {}

  const token = createTerminalSessionToken({
    id: stationId,
    label: stationCode,
    machine_guid: machineGuid,
  })

  await page.context().addCookies([
    {
      name: 'labsync_terminal_session',
      value: token,
      url: BASE_URL,
      httpOnly: true,
      sameSite: 'Strict',
    },
  ])
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const onlyArg = process.argv.find((a) => a.startsWith('--only='))
  const onlySet = onlyArg
    ? new Set(onlyArg.replace('--only=', '').split(',').map((s) => s.trim().toLowerCase()))
    : null
  const shouldRun = (section: string) => !onlySet || onlySet.has(section)

  const { proc } = await ensureServer()
  const browser = await chromium.launch({ headless: true })

  const TEACHER_EMAIL = process.env.DEMO_TEACHER_EMAIL || 'teacher@rrl.edu.np'
  const TEACHER_PASS = process.env.DEMO_TEACHER_PASSWORD || 'Teacher@12345'
  const INCHARGE_EMAIL = process.env.DEMO_INCHARGE_EMAIL || 'incharge@rrl.edu.np'
  const INCHARGE_PASS = process.env.DEMO_INCHARGE_PASSWORD || 'Incharge@12345'
  const HOD_EMAIL = process.env.DEMO_HOD_EMAIL || 'hod@rrl.edu.np'
  const HOD_PASS = process.env.DEMO_HOD_PASSWORD || 'Hod@12345'
  const ADMIN_EMAIL = process.env.DEMO_ADMIN_EMAIL || 'admin@rrl.edu.np'
  const ADMIN_PASS = process.env.DEMO_ADMIN_PASSWORD || 'Admin@12345'

  try {
    if (shouldRun('login')) {
    // =========================================================================
    // 1. LOGGED-OUT LOGIN CAPTURE (Light, concise quick start)
    // =========================================================================
    const loginCtx = await browser.newContext({
      viewport: { width: 1200, height: 800 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    })
    await loginCtx.addInitScript(() => {
      try {
        localStorage.setItem('theme', 'light')
      } catch {}
    })
    const loginPage = await loginCtx.newPage()
    await loginPage.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' })
    await settlePage(loginPage, 'input[name="email"]', 1200)
    await loginPage.screenshot({
      path: path.join(OUT_DIR, '12-login-quick.png'),
      fullPage: false,
    })
    console.log('Captured 12-login-quick.png')
    await loginCtx.close()
    }

    // =========================================================================
    // 2. TEACHER DESKTOP CONTEXT (Prakash Adhikari - Teacher)
    // =========================================================================
    if (shouldRun('teacher')) {
    const teacherDesk = await createAuthedContext(browser, 'desktop', TEACHER_EMAIL, TEACHER_PASS)
    {
      const p = teacherDesk.page

      await p.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'header', 1800)
      await p.screenshot({
        path: path.join(OUT_DIR, '01-header-orientation.png'),
        clip: { x: 0, y: 0, width: 1200, height: 80 },
      })
      await p.screenshot({
        path: path.join(OUT_DIR, '11-dashboard-command.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/profile`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=Assigned Curriculum', 1500)
      await p.screenshot({
        path: path.join(OUT_DIR, '13-profile-scope.png'),
        clip: await getMainClip(p),
      })
      try {
        await p.locator('button:has-text("Security")').first().click()
        await p.waitForSelector('text=Dual-Channel Handshake', { timeout: 4000 })
        await p.waitForTimeout(450)
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '14-profile-security-otp.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/schedules`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=Lab Timetable', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '02-schedules-booking.png'),
        clip: await getMainClip(p),
      })
      try {
        const cardSpan = p
          .locator('main span:has-text("ELEC-"), main span:has-text("DBMS-"), main span:has-text("FES-")')
          .first()
        await cardSpan.click({ force: true })
        await p.waitForSelector('button:has-text("Extend"), button:has-text("Substitute"), button:has-text("Record Log")', {
          timeout: 6000,
        })
        await p.waitForTimeout(450)
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '15-schedules-action-modal.png'),
        fullPage: false,
      })

      await p.goto(`${BASE_URL}/computer-lab`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=PC-01', 2000)
      await p.screenshot({
        path: path.join(OUT_DIR, '03-live-lab-cockpit.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/records`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=Practical Records', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '05-practical-logbook.png'),
        clip: await getMainClip(p),
      })
      await p.goto(`${BASE_URL}/records/new`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=Practical', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '19-records-new-form.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/records/incidents`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=Incident & Damage Register', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '06-incident-triage.png'),
        clip: await getMainClip(p),
      })
      try {
        await p.locator('button:has-text("Report Damage")').first().click()
        await p.waitForTimeout(600)
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '21-incident-report-modal.png'),
        fullPage: false,
      })
      console.log('Captured Teacher Desktop views (01,02,03,05,06,11,13,14,15,19,21)')
    }
    await teacherDesk.ctx.close()

    // =========================================================================
    // 3. TEACHER MOBILE CONTEXT (393x873 across ALL Teacher pages)
    // =========================================================================
    const teacherMob = await createAuthedContext(browser, 'mobile', TEACHER_EMAIL, TEACHER_PASS)
    {
      const mp = teacherMob.page

      await mp.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'main', 1600)
      await mp.screenshot({ path: path.join(OUT_DIR, '29-dashboard-mobile.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/profile`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'text=Profile', 1600)
      await mp.screenshot({ path: path.join(OUT_DIR, '30-profile-mobile.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/schedules`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'text=Lab Timetable', 1800)
      await mp.screenshot({ path: path.join(OUT_DIR, '16-schedules-mobile.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/computer-lab`, { waitUntil: 'domcontentloaded' })
      await mp.waitForSelector('text=PC-01', { timeout: 10000 }).catch(() => {})
      await settlePage(mp, 'text=Aisle Deck', 2200)
      await mp.evaluate(() => {
        const target = Array.from(document.querySelectorAll('div, span')).find((el) =>
          (el.textContent || '').includes('Mobile View Mode:')
        )
        if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' })
      })
      await mp.waitForTimeout(350)
      await cleanTransientOverlays(mp)
      await mp.screenshot({ path: path.join(OUT_DIR, '04-mobile-aisle-deck.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/records`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'text=Practical', 1600)
      await mp.screenshot({ path: path.join(OUT_DIR, '31-records-mobile.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/records/new`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'text=Practical', 1600)
      await mp.evaluate(() => {
        const formBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          (b.textContent || '').includes('Save & Submit')
        )
        if (formBtn) formBtn.scrollIntoView({ behavior: 'instant', block: 'center' })
      })
      await mp.waitForTimeout(300)
      await cleanTransientOverlays(mp)
      await mp.screenshot({ path: path.join(OUT_DIR, '20-records-new-mobile.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/records/incidents`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'text=Incident', 1600)
      await mp.screenshot({ path: path.join(OUT_DIR, '32-incidents-mobile.png'), fullPage: false })
      console.log('Captured ALL 7 Teacher Mobile (393x873) views!')
    }
    await teacherMob.ctx.close()
    }

    // =========================================================================
    // 4. LAB IN-CHARGE DESKTOP & MOBILE CONTEXT (Rajesh Sharma - Lab In-Charge)
    // =========================================================================
    if (shouldRun('incharge')) {
    const inchargeDesk = await createAuthedContext(
      browser,
      'desktop',
      INCHARGE_EMAIL,
      INCHARGE_PASS
    )
    {
      const p = inchargeDesk.page

      await p.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'header', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '35-dashboard-incharge.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/computer-lab`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=PC-01', 1800)
      try {
        await p.locator('button:has-text("Baseline Seating")').first().click()
        await p
          .waitForFunction(() => !document.body.innerText.includes('Synchronizing lab state'), {
            timeout: 10000,
          })
          .catch(() => {})
        await p.waitForTimeout(1000)
        const cohortSelect = p.locator('main select').first()
        if (await cohortSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
          const opts = await cohortSelect.locator('option').allTextContents()
          const idx = opts.findIndex((o) => /11\s*C|10\s*C|9\s*C/i.test(o))
          if (idx >= 0) {
            const val = await cohortSelect.locator('option').nth(idx).getAttribute('value')
            if (val) {
              await cohortSelect.selectOption(val)
              await p.waitForTimeout(1500)
            }
          }
        }
        const faultedNode = p.locator('main button:has-text("PC-30"), main div:has-text("PC-30")').last()
        if (await faultedNode.isVisible({ timeout: 2500 }).catch(() => false)) {
          await faultedNode.click({ force: true })
          await p.waitForTimeout(900)
        }
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '17-baseline-seating-drawer.png'),
        fullPage: false,
      })

      await p.goto(`${BASE_URL}/computer-lab/projector`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=PC-01', 1800)
      await p.screenshot({
        path: path.join(OUT_DIR, '18-projector-kiosk.png'),
        fullPage: false,
      })

      await p.goto(`${BASE_URL}/maintenance`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'h1:has-text("Lab Diagnostics")', 2600)
      await p.screenshot({
        path: path.join(OUT_DIR, '07-maintenance-hub.png'),
        clip: await getMainClip(p),
      })
      try {
        await p.locator('button:has-text("Routine Tasks")').first().click()
        await p.waitForTimeout(800)
        const fleetBtn = p.locator('button:has-text("Fleet Grid")').first()
        if (await fleetBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
          await fleetBtn.click()
          await p.waitForTimeout(700)
        }
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '22-maintenance-fleet-routines.png'),
        fullPage: false,
      })

      await p.goto(`${BASE_URL}/print/records`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'button:has-text("Signatures")', 1800)
      await p.screenshot({
        path: path.join(OUT_DIR, '24-print-sheet-preview.png'),
        clip: await getMainClip(p),
      })
      console.log('Captured Lab In-Charge Desktop views (35,17,18,07,22,24)')
    }
    await inchargeDesk.ctx.close()

    const inchargeMob = await createAuthedContext(
      browser,
      'mobile',
      INCHARGE_EMAIL,
      INCHARGE_PASS
    )
    {
      const mp = inchargeMob.page
      await mp.goto(`${BASE_URL}/maintenance`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'h1:has-text("Lab Diagnostics")', 2200)
      await mp.screenshot({ path: path.join(OUT_DIR, '33-maintenance-mobile.png'), fullPage: false })

      await mp.goto(`${BASE_URL}/print/records`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'button:has-text("Signatures")', 1600)
      await mp.screenshot({ path: path.join(OUT_DIR, '39-print-mobile.png'), fullPage: false })
      console.log('Captured 33 & 39 Lab In-Charge Mobile views')
    }
    await inchargeMob.ctx.close()
    }

    // =========================================================================
    // 5. HOD DESKTOP & MOBILE CONTEXT (Head of Department)
    // =========================================================================
    if (shouldRun('hod')) {
    const hodDesk = await createAuthedContext(browser, 'desktop', HOD_EMAIL, HOD_PASS)
    {
      const p = hodDesk.page

      await p.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'header', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '36-dashboard-hod.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/analytics`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'main select', 1800)
      try {
        const classSelect = p.locator('main select').first()
        if (await classSelect.isVisible({ timeout: 2500 })) {
          const optionCount = await classSelect.locator('option').count()
          for (let idx = 0; idx < optionCount; idx++) {
            const val = await classSelect.locator('option').nth(idx).getAttribute('value')
            if (!val) continue
            await classSelect.selectOption(val)
            await p.waitForTimeout(800)
            const hasStudents = await p.evaluate(
              () => !document.body.innerText.includes('No students found matching your search or filters')
            )
            if (hasStudents) {
              await p.waitForTimeout(600)
              break
            }
          }
        }
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '09-analytics-targets.png'),
        clip: await getMainClip(p),
      })

      try {
        await p.locator('button:has-text("Workstation MTTR")').first().click()
        await p.waitForTimeout(1200)
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '23-analytics-mttr-syllabus.png'),
        clip: await getMainClip(p),
      })
      console.log('Captured HOD Desktop views (36,09,23)')
    }
    await hodDesk.ctx.close()

    const hodMob = await createAuthedContext(browser, 'mobile', HOD_EMAIL, HOD_PASS)
    {
      const mp = hodMob.page
      await mp.goto(`${BASE_URL}/analytics`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'main select', 1800)
      try {
        const classSelect = mp.locator('main select').first()
        if (await classSelect.isVisible({ timeout: 2500 })) {
          const optionCount = await classSelect.locator('option').count()
          for (let idx = 0; idx < optionCount; idx++) {
            const val = await classSelect.locator('option').nth(idx).getAttribute('value')
            if (!val) continue
            await classSelect.selectOption(val)
            await mp.waitForTimeout(800)
            const hasStudents = await mp.evaluate(
              () => !document.body.innerText.includes('No students found matching your search or filters')
            )
            if (hasStudents) {
              await mp.waitForTimeout(600)
              break
            }
          }
        }
        await cleanTransientOverlays(mp)
      } catch {}
      await mp.screenshot({ path: path.join(OUT_DIR, '34-analytics-mobile.png'), fullPage: false })
      console.log('Captured 34 HOD Mobile Analytics view')
    }
    await hodMob.ctx.close()
    }

    // =========================================================================
    // 6. SUPER ADMIN DESKTOP & MOBILE CONTEXT (Strictly Admin Views)
    // =========================================================================
    if (shouldRun('admin')) {
    const adminDesk = await createAuthedContext(browser, 'desktop', ADMIN_EMAIL, ADMIN_PASS)
    {
      const p = adminDesk.page

      await p.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'header', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '37-dashboard-admin.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'text=Precaution Active', 1600)
      await p.screenshot({
        path: path.join(OUT_DIR, '10-admin-hub.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/admin?tab=curriculum`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'button:has-text("Student Rosters")', 1800)
      try {
        const precautionBtn = p.locator('button:has-text("Precaution Active")').first()
        if (await precautionBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await precautionBtn.click()
          await p.waitForTimeout(400)
        }
        await p.locator('button:has-text("Student Rosters")').first().click()
        await p.waitForSelector('button:has-text("Import Excel")', { timeout: 5000 })
        const rosterClassSel = p.locator('main select').nth(1)
        if (await rosterClassSel.isVisible({ timeout: 2000 }).catch(() => false)) {
          const opts = await rosterClassSel.locator('option').allTextContents()
          const idx = opts.findIndex((o) => /11\s*C|10\s*C|9\s*C/i.test(o))
          if (idx >= 0) {
            const val = await rosterClassSel.locator('option').nth(idx).getAttribute('value')
            if (val) {
              await rosterClassSel.selectOption(val)
              await p.waitForTimeout(1200)
            }
          }
        }
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '25-admin-curriculum-rosters.png'),
        clip: await getMainClip(p),
      })
      try {
        const importBtn = p.locator('button:has-text("Import Excel")').first()
        if (await importBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
          await importBtn.click()
          await p.waitForTimeout(800)
        }
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '26-admin-import-modal.png'),
        fullPage: false,
      })
      try {
        await p.keyboard.press('Escape')
        await p.waitForTimeout(250)
        const relockBtn = p.locator('button:has-text("Edit Mode Unlocked")').first()
        if (await relockBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
          await relockBtn.click()
        }
      } catch {}

      await p.goto(`${BASE_URL}/admin?tab=facilities`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'button:has-text("CAD Floor Architect")', 1800)
      try {
        await p.locator('button:has-text("CAD Floor Architect")').first().click()
        await p.waitForSelector('text=PC-01', { timeout: 6000 }).catch(() => {})
        await p.waitForTimeout(1200)
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '27-admin-facilities-cad.png'),
        clip: await getMainClip(p),
      })

      await p.goto(`${BASE_URL}/admin?tab=operations`, { waitUntil: 'domcontentloaded' })
      await settlePage(p, 'button:has-text("Institutional Audit Trail")', 1800)
      try {
        await p.locator('button:has-text("Institutional Audit Trail")').first().click()
        await p.waitForTimeout(1400)
        await cleanTransientOverlays(p)
      } catch {}
      await p.screenshot({
        path: path.join(OUT_DIR, '28-admin-operations-audit.png'),
        clip: await getMainClip(p),
      })
      console.log('Captured Super Admin Desktop views (37,10,25,26,27,28)')
    }
    await adminDesk.ctx.close()

    const adminMob = await createAuthedContext(browser, 'mobile', ADMIN_EMAIL, ADMIN_PASS)
    {
      const mp = adminMob.page
      await mp.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' })
      await settlePage(mp, 'text=Precaution Active', 1600)
      await mp.screenshot({ path: path.join(OUT_DIR, '38-admin-mobile.png'), fullPage: false })
      console.log('Captured 38 Mobile Admin View')
    }
    await adminMob.ctx.close()
    }

    // =========================================================================
    // 7. STUDENT TERMINAL KIOSK (1200x800, lightweight <=1200px)
    // =========================================================================
    if (shouldRun('terminal')) {
    const termCtx = await browser.newContext({
      viewport: { width: 1200, height: 800 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    })
    await termCtx.addInitScript(() => {
      try {
        localStorage.setItem('theme', 'light')
      } catch {}
    })
    const termPage = await termCtx.newPage()
    await addTerminalCookie(termPage, 'PC-01')
    await termPage.goto(`${BASE_URL}/terminal`, { waitUntil: 'domcontentloaded' })
    await settlePage(termPage, 'text=Select Problem Category', 1800)
    await termPage.screenshot({
      path: path.join(OUT_DIR, '08-student-terminal.png'),
      fullPage: false,
    })
    console.log('Captured 08 Student Terminal Kiosk')
    await termCtx.close()
    }

    console.log('All role-authentic Desktop (<=1200px) & Mobile (393px) screenshots ready!')
  } finally {
    await browser.close()
    if (proc) {
      proc.kill()
    }
  }
}

main().catch((err) => {
  console.error('Failed to capture role-authentic manual screenshots:', err)
  process.exit(1)
})
