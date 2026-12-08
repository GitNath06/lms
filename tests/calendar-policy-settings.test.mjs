import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const envPath = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8')
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=')
      const key = trimmed.slice(0, idx).trim()
      const value = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '')
      if (!process.env[key]) process.env[key] = value
    }
  }
}

process.env.NEXT_PUBLIC_SUPABASE_URL = ''
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ''
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = ''

let rows = [{ value: { startDay: 'sun', sundayWeekend: false, saturdayWeekend: true } }]
let readError = null
let writeError = null
let readCount = 0
let savedSettings = null

globalThis.__PG_POOL__ = {
  async query(sql, values) {
    if (sql.includes('SELECT value FROM public.institution_settings')) {
      readCount += 1
      if (readError) throw readError
      return { rows }
    }
    if (sql.includes('INSERT INTO public.institution_settings')) {
      if (writeError) throw writeError
      savedSettings = JSON.parse(values[1])
      return { rows: [] }
    }
    throw new Error(`Unexpected SQL in calendar policy test: ${sql}`)
  },
}

const { getCalendarSettingsAction, updateInstitutionSetting } = await import('../app/actions/settings.ts')
const { checkServerDateSuspension, evaluateDateSuspension } = await import('../lib/calendar-policy.ts')
const { DEFAULT_CALENDAR_SETTINGS, normalizeCalendarSettings } = await import('../lib/calendar-settings.ts')
const weekendMigration = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/20261208_calendar_weekend_policy_defaults.sql'),
  'utf8'
)

describe('Authoritative calendar weekend settings', () => {
  it('uses explicit database weekend values and reads them afresh on each check', async () => {
    readError = null
    rows = [{ value: { startDay: 'sun', sundayWeekend: false, saturdayWeekend: false } }]

    const fixedSaturday = await checkServerDateSuspension('2026-11-21')
    const activeSunday = await checkServerDateSuspension('2026-11-22')
    assert.equal(fixedSaturday.isSuspended, true)
    assert.equal(activeSunday.isSuspended, false)

    rows = [{ value: { startDay: 'mon', sundayWeekend: true, saturdayWeekend: true } }]
    const updatedSaturday = await checkServerDateSuspension('2026-11-21')
    const updatedSunday = await checkServerDateSuspension('2026-11-22')
    assert.equal(updatedSaturday.isSuspended, true)
    assert.equal(updatedSunday.isSuspended, true)
    assert.equal(readCount, 4)
  })

  it('uses the declared baseline only when the settings row is absent', async () => {
    readError = null
    rows = []

    const result = await getCalendarSettingsAction()
    assert.deepEqual(result, { success: true, data: DEFAULT_CALENDAR_SETTINGS })

    const saturday = await checkServerDateSuspension('2026-11-21')
    const sunday = await checkServerDateSuspension('2026-11-22')
    assert.equal(saturday.isSuspended, true)
    assert.equal(sunday.isSuspended, false)
  })

  it('rejects malformed stored settings instead of silently applying defaults', async () => {
    readError = null
    rows = [{ value: { startDay: 'sun', sundayWeekend: 'true', saturdayWeekend: true } }]

    const result = await getCalendarSettingsAction()
    assert.equal(result.success, false)

    const status = await checkServerDateSuspension('2026-11-22')
    assert.equal(status.isSuspended, true)
    assert.equal(status.title, 'Calendar Policy Verification Required')
  })

  it('fails closed when PostgreSQL cannot verify the policy', async () => {
    readError = new Error('simulated database outage')

    const status = await checkServerDateSuspension('2026-11-22')
    assert.equal(status.isSuspended, true)
    assert.equal(status.title, 'Calendar Policy Verification Required')
    readError = null
  })

  it('validates weekend values and reports database write failures', async () => {
    assert.deepEqual(normalizeCalendarSettings({}), DEFAULT_CALENDAR_SETTINGS)
    assert.deepEqual(
      normalizeCalendarSettings({ saturdayWeekend: false }),
      DEFAULT_CALENDAR_SETTINGS
    )
    assert.equal(
      evaluateDateSuspension('2026-11-21', [], { saturdayWeekend: false }).isSuspended,
      true
    )
    assert.throws(
      () => normalizeCalendarSettings({ sundayWeekend: 1 }),
      /must be boolean/
    )

    writeError = null
    const attemptedDisable = await updateInstitutionSetting('calendar_settings', {
      startDay: 'sun',
      sundayWeekend: false,
      saturdayWeekend: false,
    })
    assert.equal(attemptedDisable.success, true)
    assert.equal(savedSettings.saturdayWeekend, true)

    writeError = new Error('simulated write failure')
    const result = await updateInstitutionSetting('calendar_settings', {
      startDay: 'sun',
      sundayWeekend: true,
      saturdayWeekend: true,
    })
    assert.equal(result.success, false)
    assert.match(result.error, /simulated write failure/)
    writeError = null
  })

  it('pins Saturday on in migration while preserving other object settings', () => {
    assert.match(weekendMigration, /ON CONFLICT \(key\) DO UPDATE/)
    assert.match(weekendMigration, /current_settings\.value \|\| '\{"saturdayWeekend":true\}'::jsonb/)
  })
})
