import { chromium, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { createTerminalSessionToken } from '../lib/security/terminal-token'

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const VIDEO_OUT_DIR = path.resolve(process.cwd(), 'public/manual/videos')
const RAW_VIDEO_TMP_DIR = path.join(os.tmpdir(), 'labsync-manual-raw-videos')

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
  const proc = spawn('npm', ['run', 'dev'], {
    cwd: process.cwd(),
    shell: true,
    stdio: 'ignore',
    detached: false,
  })
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1500))
    if (await isServerAlive(BASE_URL)) return { proc }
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
  await page
    .evaluate(() => {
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
            text.includes('1 Issue') ||
            text.includes('NEW INCIDENT') ||
            text.includes('Review & Manage')
          ) {
            ;(el as HTMLElement).style.display = 'none'
          }
        }
      })
    })
    .catch(() => {})
}

/**
 * Injects a sleek visible cursor ring & expanding click/touch ripple directly
 * inside the real browser DOM during video capture so viewers clearly see every tap/click.
 */
async function installVisualCursor(page: Page, isMobile: boolean) {
  await page
    .evaluate((mobileMode) => {
      if (document.getElementById('labsync-rec-cursor')) return

      const style = document.createElement('style')
      style.id = 'labsync-rec-cursor-style'
      style.textContent = `
        @keyframes labsyncRecRipple {
          0% { transform: translate(-50%, -50%) scale(0.35); opacity: 0.95; }
          100% { transform: translate(-50%, -50%) scale(2.2); opacity: 0; }
        }
        #labsync-rec-cursor {
          position: fixed;
          z-index: 2147483647;
          pointer-events: none;
          left: -100px;
          top: -100px;
          transition: transform 0.14s ease-out;
        }
        .labsync-rec-ripple {
          position: fixed;
          z-index: 2147483646;
          pointer-events: none;
          width: ${mobileMode ? '38px' : '32px'};
          height: ${mobileMode ? '38px' : '32px'};
          border-radius: 9999px;
          border: 2.5px solid #4F46E5;
          background: rgba(99, 102, 241, 0.22);
          animation: labsyncRecRipple 0.55s ease-out forwards;
        }
      `
      document.head.appendChild(style)

      const cursor = document.createElement('div')
      cursor.id = 'labsync-rec-cursor'
      if (mobileMode) {
        cursor.innerHTML = `<div style="width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:9999px;background:rgba(245,158,11,0.88);border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.4);"></div>`
      } else {
        cursor.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 5px rgba(0,0,0,0.55));"><path d="M4 2l16 11-7 1.8-3.2 6.7z" fill="#ffffff" stroke="#4F46E5" stroke-width="1.8" stroke-linejoin="round"/></svg>`
      }
      document.body.appendChild(cursor)

      const spawnRipple = (x: number, y: number) => {
        const rip = document.createElement('div')
        rip.className = 'labsync-rec-ripple'
        rip.style.left = `${x}px`
        rip.style.top = `${y}px`
        document.body.appendChild(rip)
        window.setTimeout(() => rip.remove(), 600)
      }

      document.addEventListener(
        'mousemove',
        (e) => {
          cursor.style.left = `${e.clientX}px`
          cursor.style.top = `${e.clientY}px`
        },
        { passive: true }
      )
      document.addEventListener(
        'mousedown',
        (e) => {
          cursor.style.left = `${e.clientX}px`
          cursor.style.top = `${e.clientY}px`
          cursor.style.transform = 'scale(0.82)'
          spawnRipple(e.clientX, e.clientY)
        },
        { passive: true }
      )
      document.addEventListener(
        'mouseup',
        () => {
          cursor.style.transform = 'scale(1)'
        },
        { passive: true }
      )
    }, isMobile)
    .catch(() => {})
}

async function moveToLocator(page: Page, locator: Locator, steps = 16) {
  await locator.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {})
  const box = await locator.boundingBox({ timeout: 5000 }).catch(() => null)
  if (!box) return false
  const tx = box.x + box.width / 2
  const ty = box.y + box.height / 2
  await page.mouse.move(tx, ty, { steps })
  return true
}

async function humanClick(page: Page, locator: Locator, pauseAfterMs = 950) {
  const ok = await moveToLocator(page, locator, 16)
  if (!ok) {
    await locator.click({ force: true }).catch(() => {})
    await page.waitForTimeout(pauseAfterMs)
    return
  }
  await page.waitForTimeout(220)
  const box = await locator.boundingBox().catch(() => null)
  if (box) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  } else {
    await locator.click({ force: true }).catch(() => {})
  }
  await page.waitForTimeout(pauseAfterMs)
}

async function smoothScroll(page: Page, deltaY: number, pauseAfterMs = 800) {
  await page
    .evaluate((dy) => {
      window.scrollBy({ top: dy, behavior: 'smooth' })
    }, deltaY)
    .catch(() => {})
  await page.waitForTimeout(pauseAfterMs)
}

async function buildAuthState(browser: Browser, email: string, password: string) {
  const ctx = await browser.newContext({
    viewport: { width: 1200, height: 760 },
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
  for (let attempt = 1; attempt <= 2; attempt++) {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(600)
    if (!page.url().includes('/login')) break
    if (await page.locator('input[name="email"]').isVisible({ timeout: 25000 }).catch(() => false)) {
      break
    }
    if (attempt === 2) throw new Error(`Timed out opening /login for ${email}`)
  }

  if (page.url().includes('/login')) {
    await page.locator('input[name="email"]').fill(email)
    await page.locator('input[name="password"]').fill(password)
    await page.locator('button:has-text("Sign In to Laboratory Portal"), button[type="submit"]').first().click()
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 45000 })
    await page.waitForTimeout(1200)
  }

  const state = await ctx.storageState()
  await ctx.close()
  return state
}

async function recordVideoClip(params: {
  browser: Browser
  storageState: Awaited<ReturnType<BrowserContext['storageState']>> | null
  mode: 'desktop' | 'mobile'
  outName: string
  extraCookies?: Array<{
    name: string
    value: string
    url: string
    httpOnly?: boolean
    sameSite?: 'Strict' | 'Lax' | 'None'
  }>
  setupUrl: string
  waitSelector?: string
  prewarm?: (page: Page) => Promise<void>
  choreography: (page: Page) => Promise<void>
}) {
  const {
    browser,
    storageState,
    mode,
    outName,
    extraCookies,
    setupUrl,
    waitSelector,
    prewarm,
    choreography,
  } = params
  const onlyArg = process.argv.find((a) => a.startsWith('--only='))
  if (onlyArg) {
    const tokens = onlyArg
      .replace('--only=', '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
    const matchesClip = tokens.some(
      (t) =>
        outName.toLowerCase().includes(t) ||
        ['teacher', 'incharge', 'hod', 'admin', 'terminal'].includes(t)
    )
    if (!matchesClip && tokens.every((t) => t.endsWith('.mp4') || /^\d/.test(t))) {
      return
    }
  }

  fs.mkdirSync(RAW_VIDEO_TMP_DIR, { recursive: true })
  fs.mkdirSync(VIDEO_OUT_DIR, { recursive: true })

  const size = mode === 'desktop' ? { width: 1200, height: 760 } : { width: 393, height: 873 }

  if (prewarm) {
    const warmCtx = await browser.newContext({
      viewport: size,
      deviceScaleFactor: 1,
      isMobile: mode === 'mobile',
      hasTouch: mode === 'mobile',
      colorScheme: 'light',
      ...(storageState ? { storageState } : {}),
    })
    if (extraCookies && extraCookies.length > 0) {
      await warmCtx.addCookies(extraCookies)
    }
    const warmPage = await warmCtx.newPage()
    try {
      await warmPage.goto(`${BASE_URL}${setupUrl}`, { waitUntil: 'domcontentloaded' })
      await prewarm(warmPage)
    } catch {}
    await warmCtx.close()
  }

  const ctx = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 1,
    isMobile: mode === 'mobile',
    hasTouch: mode === 'mobile',
    colorScheme: 'light',
    ...(storageState ? { storageState } : {}),
    recordVideo: {
      dir: RAW_VIDEO_TMP_DIR,
      size,
    },
  })

  if (extraCookies && extraCookies.length > 0) {
    await ctx.addCookies(extraCookies)
  }

  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('theme', 'light')
      localStorage.removeItem('sidebar_collapsed_v1')
      localStorage.setItem('pwa_prompt_dismissed', 'true')
      localStorage.setItem('labsync_pwa_install_dismissed', 'true')
    } catch {}
  })

  const page = await ctx.newPage()
  const video = page.video()
  const recordStartedAt = Date.now()

  await page.goto(`${BASE_URL}${setupUrl}`, { waitUntil: 'domcontentloaded' })
  try {
    await page.waitForLoadState('networkidle', { timeout: 6000 })
  } catch {}
  if (waitSelector) {
    await page.waitForSelector(waitSelector, { timeout: 28000 }).catch(() => {})
  }
  await page.evaluate(async () => {
    try {
      await document.fonts.ready
    } catch {}
  })
  await page.waitForTimeout(1200)
  await cleanTransientOverlays(page)
  await installVisualCursor(page, mode === 'mobile')

  // Skip initial hydration skeleton frames accurately in ffmpeg
  const trimStartSec = Math.max(0, (Date.now() - recordStartedAt - 150) / 1000).toFixed(2)
  await page.waitForTimeout(450)

  try {
    await choreography(page)
  } catch (err) {
    console.warn(`Minor choreography fallback in ${outName}:`, (err as Error).message)
  }

  await page.waitForTimeout(800)
  await ctx.close()

  const rawPath = await video?.path()
  if (!rawPath || !fs.existsSync(rawPath)) {
    throw new Error(`No Playwright recording produced for ${outName}`)
  }

  const outMp4 = path.join(VIDEO_OUT_DIR, outName)
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-ss',
      trimStartSec,
      '-i',
      rawPath,
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '24',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      outMp4,
    ],
    { stdio: 'ignore' }
  )

  try {
    fs.unlinkSync(rawPath)
  } catch {}

  const kb = Math.round(fs.statSync(outMp4).size / 1024)
  console.log(`Recorded & transcoded ${outName} (${kb} KB)`)
}

async function getTerminalCookie() {
  let stationId = '3435ea78-25ce-41d9-bd45-0c4387b22424'
  let machineGuid = 'ce723115-5c2c-40bb-8545-a7616d2d6f5b-20-4E-F6-BC-E8-37'
  try {
    const { getPgPool } = await import('../lib/db')
    const res = await getPgPool().query(
      'SELECT id, machine_guid FROM public.workstations WHERE LOWER(label) = LOWER($1) LIMIT 1',
      ['PC-01']
    )
    if (res.rows.length > 0) {
      stationId = res.rows[0].id
      machineGuid = res.rows[0].machine_guid || machineGuid
    }
  } catch {}

  const token = createTerminalSessionToken({
    id: stationId,
    label: 'PC-01',
    machine_guid: machineGuid,
  })
  return {
    name: 'labsync_terminal_session',
    value: token,
    url: BASE_URL,
    httpOnly: true,
    sameSite: 'Strict' as const,
  }
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith('--only='))
  const onlyTokens = onlyArg
    ? onlyArg
        .replace('--only=', '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
    : null
  const groupClipPrefix: Record<string, string[]> = {
    teacher: ['01-teacher', '02-', '03-', '04-', '05-', '06-'],
    incharge: ['01b-', '04-cockpit-desktop', '07-', '10-'],
    hod: ['01c-', '09-'],
    admin: ['01d-', '11-', '12-'],
    terminal: ['08-'],
  }
  const shouldRun = (key: string) => {
    if (!onlyTokens) return true
    if (onlyTokens.includes(key)) return true
    const prefixes = groupClipPrefix[key] || []
    return onlyTokens.some((tok) => prefixes.some((p) => tok.startsWith(p) || p.startsWith(tok)))
  }

  fs.mkdirSync(VIDEO_OUT_DIR, { recursive: true })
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
    // =========================================================================
    // 1. TEACHER VIDEOS (Desktop + Mobile across Teacher chapters)
    // =========================================================================
    if (shouldRun('teacher')) {
      const teacherState = await buildAuthState(browser, TEACHER_EMAIL, TEACHER_PASS)

      // 01 Teacher Dashboard (Desktop)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'desktop',
        outName: '01-teacher-dashboard-desktop.mp4',
        setupUrl: '/',
        waitSelector: 'text=Good evening',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Pending")').first(), 1100)
          await humanClick(p, p.locator('button:has-text("Logged Records")').first(), 1000)
          await humanClick(p, p.locator('button:has-text("All")').first(), 900)
          await p.keyboard.press('Control+k')
          await p.waitForTimeout(900)
          await p.keyboard.type('schedule', { delay: 75 })
          await p.waitForTimeout(900)
          await p.keyboard.press('Escape')
          await p.waitForTimeout(500)
        },
      })

      // 01 Teacher Dashboard (Mobile 393px)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'mobile',
        outName: '01-teacher-dashboard-mobile.mp4',
        setupUrl: '/',
        waitSelector: 'text=Pending',
        choreography: async (mp) => {
          await smoothScroll(mp, 240, 900)
          await humanClick(mp, mp.locator('button:has-text("Pending")').first(), 1100)
          await humanClick(mp, mp.locator('button:has-text("All")').first(), 900)
          await smoothScroll(mp, 380, 1000)
        },
      })

      // 02 Profile, Curriculum Scope & Dual-OTP Security (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'desktop',
        outName: '02-profile-desktop.mp4',
        setupUrl: '/profile',
        waitSelector: 'text=Assigned Curriculum',
        choreography: async (p) => {
          await smoothScroll(p, 420, 1100)
          await smoothScroll(p, -420, 700)
          await humanClick(p, p.locator('button:has-text("Security")').first(), 1200)
          await smoothScroll(p, 320, 1200)
          await humanClick(p, p.locator('button:has-text("Preferences")').first(), 1000)
        },
      })

      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'mobile',
        outName: '02-profile-mobile.mp4',
        setupUrl: '/profile',
        waitSelector: 'button:has-text("Security")',
        choreography: async (mp) => {
          await smoothScroll(mp, 340, 1000)
          await smoothScroll(mp, -340, 700)
          await humanClick(mp, mp.locator('button:has-text("Security")').first(), 1100)
          await smoothScroll(mp, 380, 1100)
        },
      })

      // 03 Weekly Timetable + SessionActionModal (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'desktop',
        outName: '03-schedules-desktop.mp4',
        setupUrl: '/schedules',
        waitSelector: 'main span:has-text("ELEC-"), main span:has-text("DBMS-")',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("My Sessions")').first(), 1000)
          const card = p
            .locator('main span:has-text("ELEC-"), main span:has-text("DBMS-"), main span:has-text("FES-")')
            .first()
          await humanClick(p, card, 1200)
          await humanClick(p, p.locator('button:has-text("Extend")').first(), 1100)
          await humanClick(p, p.locator('button:has-text("Substitute")').first(), 1100)
          await humanClick(p, p.locator('button:has-text("Log Attendance")').first(), 900)
          const gridBtn = p.locator('button:has-text("Roll Grid")').first()
          if (await gridBtn.isVisible().catch(() => false)) {
            await humanClick(p, gridBtn, 1000)
          }
          await p.keyboard.press('Escape')
        },
      })

      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'mobile',
        outName: '03-schedules-mobile.mp4',
        setupUrl: '/schedules',
        waitSelector: 'text=Lab Timetable',
        choreography: async (mp) => {
          const dayBtn = mp.locator('button:has-text("FRIDAY"), button:has-text("MONDAY")').first()
          if (await dayBtn.isVisible().catch(() => false)) {
            await humanClick(mp, dayBtn, 1000)
          }
          const manageBtn = mp.locator('button:has-text("Tap to Manage"), div:has-text("Tap to Manage")').first()
          if (await manageBtn.isVisible().catch(() => false)) {
            await humanClick(mp, manageBtn, 1200)
            const extTab = mp.locator('button:has-text("Extend")').first()
            if (await extTab.isVisible().catch(() => false)) {
              await humanClick(mp, extTab, 1100)
            }
          }
        },
      })

      // 04 Mobile Computer Lab Aisle Deck (393px)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'mobile',
        outName: '04-cockpit-mobile.mp4',
        setupUrl: '/computer-lab',
        waitSelector: 'text=Aisle Deck',
        choreography: async (mp) => {
          const aisleBtn = mp.locator('button:has-text("Aisle Deck")').first()
          if (await aisleBtn.isVisible().catch(() => false)) {
            await humanClick(mp, aisleBtn, 1200)
          }
          await smoothScroll(mp, 260, 1000)
          const firstSeat = mp.locator('main button:has-text("Roll")').first()
          if (await firstSeat.isVisible().catch(() => false)) {
            await humanClick(mp, firstSeat, 900)
            await humanClick(mp, firstSeat, 800)
          }
        },
      })

      // 05 Practical Records & New Session Log Form (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'desktop',
        outName: '05-records-desktop.mp4',
        setupUrl: '/records',
        waitSelector: 'text=Web Page Design',
        prewarm: async (wp) => {
          await wp.waitForSelector('text=Web Page Design', { timeout: 25000 }).catch(() => {})
          await wp.goto(`${BASE_URL}/records/new`, { waitUntil: 'domcontentloaded' })
          await wp.waitForSelector('button:has-text("Save & Submit")', { timeout: 25000 }).catch(() => {})
        },
        choreography: async (p) => {
          await smoothScroll(p, 220, 750)
          await humanClick(p, p.locator('a:has-text("Record Practical"), button:has-text("Record Practical")').first(), 600)
          await p.waitForURL('**/records/new', { timeout: 25000 }).catch(() => {})
          await p.waitForSelector('button:has-text("Save & Submit")', { timeout: 25000 }).catch(() => {})
          await cleanTransientOverlays(p)
          await installVisualCursor(p, false)
          await p.waitForTimeout(700)
          const p1Chip = p.locator('button:has-text("P1"), button:has-text("Period 1")').first()
          if (await p1Chip.isVisible().catch(() => false)) {
            await humanClick(p, p1Chip, 800)
          }
          const multiLab = p.locator('label:has-text("Multi-Lab")').first()
          if (await multiLab.isVisible().catch(() => false)) {
            await humanClick(p, multiLab, 900)
            await humanClick(p, multiLab, 700)
          }
        },
      })

      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'mobile',
        outName: '05-records-mobile.mp4',
        setupUrl: '/records/new',
        waitSelector: 'button:has-text("Save & Submit")',
        choreography: async (mp) => {
          const chip = mp.locator('button:has-text("P2"), button:has-text("Period 2")').first()
          if (await chip.isVisible().catch(() => false)) {
            await humanClick(mp, chip, 900)
          }
          await smoothScroll(mp, 420, 1100)
          const modeBtn = mp.locator('button:has-text("Quick Count"), button:has-text("Roll Grid")').first()
          if (await modeBtn.isVisible().catch(() => false)) {
            await humanClick(mp, modeBtn, 1000)
          }
        },
      })

      // 06 Equipment Incidents & Report Modal (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'desktop',
        outName: '06-incidents-desktop.mp4',
        setupUrl: '/records/incidents',
        waitSelector: 'text=Incident & Damage Register',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Report Damage")').first(), 1100)
          const equipInput = p.locator('input[placeholder*="Oscilloscope"], input[name*="equipment"], input[placeholder*="PC"]').first()
          if (await equipInput.isVisible().catch(() => false)) {
            await humanClick(p, equipInput, 500)
            await equipInput.type('Optical Microscope #04', { delay: 55 })
            await p.waitForTimeout(900)
          }
          await p.keyboard.press('Escape')
        },
      })

      await recordVideoClip({
        browser,
        storageState: teacherState,
        mode: 'mobile',
        outName: '06-incidents-mobile.mp4',
        setupUrl: '/records/incidents',
        waitSelector: 'text=Incident',
        choreography: async (mp) => {
          await smoothScroll(mp, 200, 700)
          await smoothScroll(mp, -200, 600)
          await humanClick(mp, mp.locator('button:has-text("Report Damage")').first(), 1200)
          await smoothScroll(mp, 260, 1100)
        },
      })
    }

    // =========================================================================
    // 2. LAB IN-CHARGE VIDEOS (Dashboard, Cockpit/Projector, Maintenance, Print)
    // =========================================================================
    if (shouldRun('incharge')) {
      const inchargeState = await buildAuthState(browser, INCHARGE_EMAIL, INCHARGE_PASS)

      // 01b In-Charge Dashboard (Desktop)
      await recordVideoClip({
        browser,
        storageState: inchargeState,
        mode: 'desktop',
        outName: '01b-incharge-dashboard-desktop.mp4',
        setupUrl: '/',
        waitSelector: 'text=Rajesh Sharma',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Pending")').first(), 1000)
          await humanClick(p, p.locator('button:has-text("Logged Records")').first(), 1000)
          await smoothScroll(p, 260, 1000)
        },
      })

      // 04 Live Lab Cockpit, Baseline Seating Drawer (Desktop)
      await recordVideoClip({
        browser,
        storageState: inchargeState,
        mode: 'desktop',
        outName: '04-cockpit-desktop.mp4',
        setupUrl: '/computer-lab',
        waitSelector: 'text=PC-01',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Baseline Seating")').first(), 1000)
          await p
            .waitForFunction(() => !document.body.innerText.includes('Synchronizing lab state'), {
              timeout: 10000,
            })
            .catch(() => {})
          await p.waitForTimeout(600)
          const cohortSelect = p.locator('main select').first()
          if (await cohortSelect.isVisible({ timeout: 2500 }).catch(() => false)) {
            const opts = await cohortSelect.locator('option').allTextContents()
            const idx = opts.findIndex((o) => /11\s*C|10\s*C|9\s*C/i.test(o))
            if (idx >= 0) {
              const val = await cohortSelect.locator('option').nth(idx).getAttribute('value')
              if (val) await cohortSelect.selectOption(val)
              await p.waitForTimeout(1200)
            }
          }
          const pc30 = p.locator('main button:has-text("PC-30"), main div:has-text("PC-30")').last()
          if (await pc30.isVisible({ timeout: 4000 }).catch(() => false)) {
            await humanClick(p, pc30, 1600)
          }
          const probBtn = p.locator('button:has-text("Report Problem")').first()
          if (await probBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
            await humanClick(p, probBtn, 1400)
          }
          await p.keyboard.press('Escape')
        },
      })

      // 07 Maintenance Hub & Fleet Checklist Modal (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: inchargeState,
        mode: 'desktop',
        outName: '07-maintenance-desktop.mp4',
        setupUrl: '/maintenance',
        waitSelector: 'h1:has-text("Lab Diagnostics")',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Routine Tasks")').first(), 1200)
          const fleetBtn = p.locator('button:has-text("Fleet Grid")').first()
          if (await fleetBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
            await humanClick(p, fleetBtn, 1200)
            const pc1 = p.locator('button:has-text("PC-01")').first()
            const pc2 = p.locator('button:has-text("PC-02")').first()
            if (await pc1.isVisible().catch(() => false)) await humanClick(p, pc1, 700)
            if (await pc2.isVisible().catch(() => false)) await humanClick(p, pc2, 700)
            const cadBtn = p.locator('button:has-text("CAD Floor View")').first()
            if (await cadBtn.isVisible().catch(() => false)) await humanClick(p, cadBtn, 1200)
            await p.keyboard.press('Escape')
          }
        },
      })

      await recordVideoClip({
        browser,
        storageState: inchargeState,
        mode: 'mobile',
        outName: '07-maintenance-mobile.mp4',
        setupUrl: '/maintenance',
        waitSelector: 'h1:has-text("Lab Diagnostics")',
        choreography: async (mp) => {
          await smoothScroll(mp, 260, 900)
          await humanClick(mp, mp.locator('button:has-text("Routines")').first(), 1200)
          await humanClick(mp, mp.locator('button:has-text("History")').first(), 1100)
        },
      })

      // 10 Official 5 A4 Print Sheets Preview (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: inchargeState,
        mode: 'desktop',
        outName: '10-print-desktop.mp4',
        setupUrl: '/print/records',
        waitSelector: 'button:has-text("Signatures")',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Portrait")').first(), 1000)
          await humanClick(p, p.locator('button:has-text("Compact Ledger")').first(), 1000)
          await humanClick(p, p.locator('button:has-text("Signatures")').first(), 1400)
          await p.keyboard.press('Escape')
          await humanClick(p, p.locator('button:has-text("Landscape")').first(), 900)
        },
      })

      await recordVideoClip({
        browser,
        storageState: inchargeState,
        mode: 'mobile',
        outName: '10-print-mobile.mp4',
        setupUrl: '/print/records',
        waitSelector: 'button:has-text("Signatures")',
        choreography: async (mp) => {
          await humanClick(mp, mp.locator('button:has-text("Portrait")').first(), 900)
          await smoothScroll(mp, 360, 1100)
          await smoothScroll(mp, 320, 1000)
        },
      })
    }

    // =========================================================================
    // 3. HOD VIDEOS (Dashboard + Analytics 75% Target & MTTR Biography)
    // =========================================================================
    if (shouldRun('hod')) {
      const hodState = await buildAuthState(browser, HOD_EMAIL, HOD_PASS)

      // 01c HOD Dashboard (Desktop)
      await recordVideoClip({
        browser,
        storageState: hodState,
        mode: 'desktop',
        outName: '01c-hod-dashboard-desktop.mp4',
        setupUrl: '/',
        waitSelector: 'text=Head of Department',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Pending")').first(), 1000)
          await smoothScroll(p, 260, 1000)
        },
      })

      // 09 Attendance Target + Workstation MTTR Bio Drawer (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: hodState,
        mode: 'desktop',
        outName: '09-analytics-desktop.mp4',
        setupUrl: '/analytics',
        waitSelector: 'text=Total Enrolled',
        prewarm: async (wp) => {
          await wp.waitForSelector('text=Total Enrolled', { timeout: 25000 }).catch(() => {})
          await wp.locator('button:has-text("Workstation MTTR")').first().click().catch(() => {})
          await wp
            .waitForFunction(
              () =>
                !document.body.innerText.includes('Analyzing hardware reliability logs') &&
                !document.body.innerText.includes('Loading workstation records'),
              { timeout: 25000 }
            )
            .catch(() => {})
        },
        choreography: async (p) => {
          const clsSel = p.locator('main select').first()
          if (await clsSel.isVisible().catch(() => false)) {
            const count = await clsSel.locator('option').count()
            for (let i = 0; i < count; i++) {
              const v = await clsSel.locator('option').nth(i).getAttribute('value')
              const txt = (await clsSel.locator('option').nth(i).textContent()) || ''
              if (v && (v.includes('11sci') || txt.includes('Class 11 Science'))) {
                await clsSel.selectOption(v)
                await p
                  .waitForFunction(
                    () => !document.body.innerText.includes('Computing 75% attendance target metrics'),
                    { timeout: 12000 }
                  )
                  .catch(() => {})
                await p.waitForTimeout(500)
                break
              }
            }
          }
          await cleanTransientOverlays(p)
          await humanClick(p, p.locator('button:has-text("Below 75%")').first(), 900)
          await humanClick(p, p.locator('button:has-text("All (")').first(), 700)
          await humanClick(p, p.locator('button:has-text("Workstation MTTR")').first(), 800)
          await p
            .waitForFunction(
              () =>
                !document.body.innerText.includes('Analyzing hardware reliability logs') &&
                !document.body.innerText.includes('Loading workstation records'),
              { timeout: 20000 }
            )
            .catch(() => {})
          await smoothScroll(p, 300, 900)
          const bioBtn = p.locator('button:has-text("View Bio")').first()
          if (await bioBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
            await humanClick(p, bioBtn, 1600)
            await p.keyboard.press('Escape')
          }
        },
      })

      await recordVideoClip({
        browser,
        storageState: hodState,
        mode: 'mobile',
        outName: '09-analytics-mobile.mp4',
        setupUrl: '/analytics',
        waitSelector: 'main select',
        choreography: async (mp) => {
          const clsSel = mp.locator('main select').first()
          if (await clsSel.isVisible().catch(() => false)) {
            const count = await clsSel.locator('option').count()
            for (let i = 0; i < count; i++) {
              const v = await clsSel.locator('option').nth(i).getAttribute('value')
              if (v && v.includes('11')) {
                await clsSel.selectOption(v)
                await mp.waitForTimeout(1000)
                break
              }
            }
          }
          await smoothScroll(mp, 360, 1000)
          await humanClick(mp, mp.locator('button:has-text("Syllabus Progress")').first(), 1200)
        },
      })
    }

    // =========================================================================
    // 4. SUPER ADMIN VIDEOS (Dashboard, Rosters/Excel, CAD Architect & Diffs)
    // =========================================================================
    if (shouldRun('admin')) {
      const adminState = await buildAuthState(browser, ADMIN_EMAIL, ADMIN_PASS)

      await recordVideoClip({
        browser,
        storageState: adminState,
        mode: 'desktop',
        outName: '01d-admin-dashboard-desktop.mp4',
        setupUrl: '/',
        waitSelector: 'text=Super Administrator',
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Pending")').first(), 1000)
          await smoothScroll(p, 260, 1000)
        },
      })

      // 11 Admin Precaution Guard, Student Rosters & Import Excel Modal (Desktop & Mobile)
      await recordVideoClip({
        browser,
        storageState: adminState,
        mode: 'desktop',
        outName: '11-admin-rosters-desktop.mp4',
        setupUrl: '/admin',
        waitSelector: 'text=Prakash Adhikari',
        prewarm: async (wp) => {
          await wp.waitForSelector('text=Prakash Adhikari', { timeout: 30000 }).catch(() => {})
          await wp.goto(`${BASE_URL}/admin?tab=curriculum`, { waitUntil: 'domcontentloaded' })
          await wp.waitForSelector('button:has-text("Student Rosters")', { timeout: 25000 }).catch(() => {})
          await wp.locator('button:has-text("Student Rosters")').first().click().catch(() => {})
          await wp.waitForTimeout(1500)
        },
        choreography: async (p) => {
          const lockBtn = p.locator('button:has-text("Precaution Active")').first()
          if (await lockBtn.isVisible().catch(() => false)) {
            await humanClick(p, lockBtn, 900)
          }
          await humanClick(
            p,
            p.locator('a[href*="tab=curriculum"], button:has-text("Academic Curriculum")').first(),
            1000
          )
          await p.waitForSelector('button:has-text("Student Rosters")', { timeout: 15000 }).catch(() => {})
          await humanClick(p, p.locator('button:has-text("Student Rosters")').first(), 1200)
          const impBtn = p.locator('button:has-text("Import Excel")').first()
          if (await impBtn.isVisible({ timeout: 6000 }).catch(() => false)) {
            await humanClick(p, impBtn, 1600)
            await p.keyboard.press('Escape')
          }
          const unlockBtn = p.locator('button:has-text("Edit Mode: Active")').first()
          if (await unlockBtn.isVisible().catch(() => false)) {
            await humanClick(p, unlockBtn, 700)
          }
        },
      })

      await recordVideoClip({
        browser,
        storageState: adminState,
        mode: 'mobile',
        outName: '11-admin-rosters-mobile.mp4',
        setupUrl: '/admin',
        waitSelector: 'text=Precaution Active',
        choreography: async (mp) => {
          const lockBtn = mp.locator('button:has-text("Precaution Active")').first()
          if (await lockBtn.isVisible().catch(() => false)) {
            await humanClick(mp, lockBtn, 1000)
          }
          await smoothScroll(mp, 360, 1100)
          await smoothScroll(mp, -360, 600)
          const unlockBtn = mp.locator('button:has-text("Edit Mode: Active")').first()
          if (await unlockBtn.isVisible().catch(() => false)) {
            await humanClick(mp, unlockBtn, 700)
          }
        },
      })

      // 12 CAD Floor Architect, Audit Diff Inspector & Recycle Bin (Desktop)
      await recordVideoClip({
        browser,
        storageState: adminState,
        mode: 'desktop',
        outName: '12-admin-ops-desktop.mp4',
        setupUrl: '/admin?tab=operations',
        waitSelector: 'text=Sunday Week Off',
        prewarm: async (wp) => {
          await wp.waitForSelector('text=Sunday Week Off', { timeout: 30000 }).catch(() => {})
          await wp.locator('button:has-text("Institutional Audit Trail")').first().click().catch(() => {})
          await wp
            .waitForFunction(
              () => !document.body.innerText.includes('Loading Institutional Audit Ledger'),
              { timeout: 30000 }
            )
            .catch(() => {})
          await wp.locator('button:has-text("Email Notification Engine")').first().click().catch(() => {})
          await wp
            .waitForFunction(
              () => !document.body.innerText.includes('Loading Email Notifications Station'),
              { timeout: 25000 }
            )
            .catch(() => {})
          await wp.locator('button:has-text("Recycle Bin")').first().click().catch(() => {})
          await wp
            .waitForFunction(
              () => !document.body.innerText.includes('Loading Institutional Archive Hub'),
              { timeout: 25000 }
            )
            .catch(() => {})
        },
        choreography: async (p) => {
          await humanClick(p, p.locator('button:has-text("Institutional Audit Trail")').first(), 600)
          await p
            .waitForFunction(
              () => !document.body.innerText.includes('Loading Institutional Audit Ledger'),
              { timeout: 20000 }
            )
            .catch(() => {})
          await p.waitForTimeout(700)
          const diffBtn = p.locator('button:has-text("Inspect Diff")').first()
          if (await diffBtn.isVisible().catch(() => false)) {
            await humanClick(p, diffBtn, 1800)
            await p.keyboard.press('Escape')
          }
          await humanClick(p, p.locator('button:has-text("Email Notification Engine")').first(), 600)
          await p
            .waitForFunction(
              () => !document.body.innerText.includes('Loading Email Notifications Station'),
              { timeout: 15000 }
            )
            .catch(() => {})
          await p.waitForTimeout(900)
          await humanClick(p, p.locator('button:has-text("Recycle Bin")').first(), 600)
          await p
            .waitForFunction(
              () => !document.body.innerText.includes('Loading Institutional Archive Hub'),
              { timeout: 15000 }
            )
            .catch(() => {})
          await p.waitForTimeout(900)
        },
      })
    }

    // =========================================================================
    // 5. STUDENT TERMINAL KIOSK VIDEO
    // =========================================================================
    if (shouldRun('terminal')) {
      const termCookie = await getTerminalCookie()
      await recordVideoClip({
        browser,
        storageState: null,
        mode: 'desktop',
        extraCookies: [termCookie],
        outName: '08-terminal-desktop.mp4',
        setupUrl: '/terminal',
        waitSelector: 'text=Select Problem Category',
        choreography: async (p) => {
          const mouseChip = p.locator('button:has-text("Mouse"), button:has-text("Hardware")').first()
          if (await mouseChip.isVisible().catch(() => false)) {
            await humanClick(p, mouseChip, 1000)
          }
          const textarea = p.locator('textarea').first()
          if (await textarea.isVisible().catch(() => false)) {
            await humanClick(p, textarea, 400)
            await textarea.type('Left mouse button not responding cleanly.', { delay: 50 })
            await p.waitForTimeout(1000)
          }
        },
      })
    }

    console.log('ALL REAL PLAYWRIGHT + FFMPEG .MP4 WORKFLOW VIDEOS CAPTURED CLEANLY!')
  } finally {
    await browser.close()
    if (proc) proc.kill()
  }
}

main().catch((err) => {
  console.error('Failed to capture real demo videos:', err)
  process.exit(1)
})
