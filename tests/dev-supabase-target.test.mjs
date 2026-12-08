import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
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

const { validateDevSupabaseTarget } = await import('../scripts/lib/dev-supabase-target.mjs')
const devRef = 'abcdefghijklmnopqrst'
const otherRef = 'uvwxyzabcdefghijklmn'
const guardedScripts = [
  'scripts/migrate-academic-holidays.mjs',
  'scripts/migrate-and-seed-auth.mjs',
  'scripts/migrate-base64-to-storage.mjs',
  'scripts/migrate-incidents-failproof.mjs',
  'scripts/migrate-labs-status.mjs',
  'scripts/migrate-notifications-fix.mjs',
  'scripts/migrate-normalized-schema.mjs',
  'scripts/migrate-otp-and-approval.mjs',
  'scripts/migrate-records-rbac.mjs',
  'scripts/migrate-students-seat-planning.mjs',
  'scripts/migrate-workstations.mjs',
  'scripts/migrate_institution_settings.mjs',
  'scripts/reconcile-and-seed-academic-data.mjs',
  'scripts/seed-all-gazette-holidays.mjs',
  'scripts/seed-canonical-classes.mjs',
  'scripts/seed-master-schedules.mjs',
  'scripts/seed-supabase.mjs',
  'scripts/seed_classes_subjects.mjs',
  'scripts/seed_institution_settings.mjs',
  'scripts/setup-guide-demo-accounts.mjs',
  'scripts/setup-new-database.mjs',
  'scripts/sync-demo-passwords.mjs',
  'scripts/test_maintenance_engine.mjs',
  'scratch/activate-12eng.mjs',
  'scratch/migrate-admin-options.mjs',
  'scratch/migrate_classes_streams.mjs',
  'scratch/seed-class10.mjs',
  'scratch/seed-phase3-cohort.mjs',
  'scratch/seed-test-schedules.mjs',
  'scratch/seed_incident_categories.mjs',
]

function makeEnvironment(overrides = {}) {
  return {
    ALLOWED_DEV_SUPABASE_REF: devRef,
    NEXT_PUBLIC_SUPABASE_URL: `https://${devRef}.supabase.co`,
    DATABASE_URL: `postgresql://postgres.${devRef}:placeholder@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`,
    ...overrides,
  }
}

describe('Development Supabase target guard', () => {
  it('allows matching explicit API and pooled database targets', () => {
    assert.equal(validateDevSupabaseTarget(makeEnvironment()), devRef)
  })

  it('allows a matching direct database target', () => {
    assert.equal(validateDevSupabaseTarget(makeEnvironment({
      DATABASE_URL: `postgresql://postgres:placeholder@db.${devRef}.supabase.co:5432/postgres`,
    })), devRef)
  })

  it('requires an explicit allowed development project reference', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment({ ALLOWED_DEV_SUPABASE_REF: '' })),
      /must be explicitly configured/
    )
  })

  it('rejects a public Supabase URL for another project', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: `https://${otherRef}.supabase.co`,
      })),
      /does not match ALLOWED_DEV_SUPABASE_REF/
    )
  })

  it('rejects a direct database URL for another project even when the API URL matches', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment({
        DATABASE_URL: `postgresql://postgres:placeholder@db.${otherRef}.supabase.co:5432/postgres`,
      })),
      /does not match ALLOWED_DEV_SUPABASE_REF/
    )
  })

  it('fails closed when the database URL project cannot be identified', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment({
        DATABASE_URL: 'postgresql://postgres:placeholder@database.example.net:5432/postgres',
      })),
      /Cannot verify the Supabase project reference/
    )
  })

  it('rejects conflicting environment-file targets', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment(), [{
        name: '.env.production',
        values: { NEXT_PUBLIC_SUPABASE_URL: `https://${otherRef}.supabase.co` },
      }]),
      /does not match ALLOWED_DEV_SUPABASE_REF/
    )
  })

  it('rejects a conflicting database URL from an environment file', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment(), [{
        name: '.env',
        values: {
          DATABASE_URL: `postgresql://postgres:placeholder@db.${otherRef}.supabase.co:5432/postgres`,
        },
      }]),
      /does not match ALLOWED_DEV_SUPABASE_REF/
    )
  })

  it('rejects conflicting allowed references from separate environment sources', () => {
    assert.throws(
      () => validateDevSupabaseTarget(makeEnvironment(), [{
        name: '.env',
        values: { ALLOWED_DEV_SUPABASE_REF: otherRef },
      }]),
      /differs between environment sources/
    )
  })

  it('places the guard before executable code in every database-writing entrypoint', () => {
    for (const scriptPath of guardedScripts) {
      const source = fs.readFileSync(path.resolve(process.cwd(), scriptPath), 'utf8')
      const expectedImport = scriptPath.startsWith('scratch/')
        ? "import '../scripts/lib/require-dev-supabase-target.mjs'"
        : "import './lib/require-dev-supabase-target.mjs'"
      assert.equal(source.split(/\r?\n/, 1)[0], expectedImport, `${scriptPath} must guard first`)
    }
  })

  it('exits before running when the explicit development target is missing', () => {
    const result = spawnSync(process.execPath, ['../scripts/lib/require-dev-supabase-target.mjs'], {
      cwd: path.resolve(process.cwd(), 'tests'),
      encoding: 'utf8',
      env: {
        ...process.env,
        ALLOWED_DEV_SUPABASE_REF: '',
        NEXT_PUBLIC_SUPABASE_URL: '',
        SUPABASE_URL: '',
        DATABASE_URL: '',
        SUPABASE_DB_URL: '',
        POSTGRES_URL: '',
      },
    })

    assert.equal(result.status, 1)
    assert.match(`${result.stdout}\n${result.stderr}`, /ALLOWED_DEV_SUPABASE_REF must be explicitly configured/)
  })
})
