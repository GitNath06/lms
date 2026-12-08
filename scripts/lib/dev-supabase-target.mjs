import fs from 'node:fs'
import path from 'node:path'

const ENV_FILE_NAMES = ['.env', '.env.local']
const PROJECT_REF_PATTERN = /^[a-z0-9]{20}$/

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}

  const values = {}
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    let line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    line = line.replace(/^export\s+/, '')

    const separator = line.indexOf('=')
    if (separator < 1) continue

    const key = line.slice(0, separator).trim()
    let value = line.slice(separator + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    values[key] = value
  }

  return values
}

function collectValues(sources, key) {
  return sources
    .map((source) => ({
      name: source.name,
      value: source.values[key]?.trim(),
    }))
    .filter((entry) => entry.value)
}

function getProjectRefFromApiUrl(rawUrl, sourceName) {
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    throw new Error(`NEXT_PUBLIC_SUPABASE_URL in ${sourceName} is not a valid URL.`)
  }

  const match = url.hostname.toLowerCase().match(/^([a-z0-9]{20})\.supabase\.co$/)
  if (url.protocol !== 'https:' || !match) {
    throw new Error(`NEXT_PUBLIC_SUPABASE_URL in ${sourceName} is not a standard HTTPS Supabase project URL.`)
  }
  return match[1]
}

function getProjectRefFromDatabaseUrl(rawUrl, sourceName) {
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    throw new Error(`DATABASE_URL in ${sourceName} is not a valid URL.`)
  }

  const directHost = url.hostname.toLowerCase().match(/^db\.([a-z0-9]{20})\.supabase\.co$/)
  if (directHost) return directHost[1]

  const isSupabasePooler = url.hostname.toLowerCase().endsWith('.pooler.supabase.com')
  if (isSupabasePooler) {
    let username = url.username
    try {
      username = decodeURIComponent(username)
    } catch {
      throw new Error(`DATABASE_URL in ${sourceName} has an invalid username encoding.`)
    }
    const poolerUser = username.match(/^(?:postgres|supabase_admin)\.([a-z0-9]{20})$/)
    if (poolerUser) return poolerUser[1]
  }

  throw new Error(`Cannot verify the Supabase project reference for DATABASE_URL in ${sourceName}.`)
}

export function validateDevSupabaseTarget(environment, envFiles = []) {
  const sources = [
    { name: 'process environment', values: environment },
    ...envFiles,
  ]
  const allowedRefs = collectValues(sources, 'ALLOWED_DEV_SUPABASE_REF')
  if (allowedRefs.length === 0) {
    throw new Error('ALLOWED_DEV_SUPABASE_REF must be explicitly configured.')
  }

  const distinctAllowedRefs = new Set(allowedRefs.map(({ value }) => value))
  if (distinctAllowedRefs.size !== 1) {
    throw new Error('ALLOWED_DEV_SUPABASE_REF differs between environment sources.')
  }

  const allowedRef = allowedRefs[0].value
  if (!PROJECT_REF_PATTERN.test(allowedRef)) {
    throw new Error('ALLOWED_DEV_SUPABASE_REF must be a 20-character Supabase project reference.')
  }

  const apiUrls = [
    ...collectValues(sources, 'NEXT_PUBLIC_SUPABASE_URL'),
    ...collectValues(sources, 'SUPABASE_URL'),
  ]
  if (apiUrls.length === 0) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL must be configured for the allowed development project.')
  }

  for (const { name, value } of apiUrls) {
    if (getProjectRefFromApiUrl(value, name) !== allowedRef) {
      throw new Error(`Supabase API target in ${name} does not match ALLOWED_DEV_SUPABASE_REF.`)
    }
  }

  const databaseUrls = [
    ...collectValues(sources, 'DATABASE_URL'),
    ...collectValues(sources, 'SUPABASE_DB_URL'),
    ...collectValues(sources, 'POSTGRES_URL'),
  ]
  for (const { name, value } of databaseUrls) {
    if (getProjectRefFromDatabaseUrl(value, name) !== allowedRef) {
      throw new Error(`Database target in ${name} does not match ALLOWED_DEV_SUPABASE_REF.`)
    }
  }

  return allowedRef
}

function readEnvironmentFiles(cwd) {
  return ENV_FILE_NAMES.map((fileName) => ({
    name: fileName,
    values: parseEnvFile(path.resolve(cwd, fileName)),
  }))
}

export function loadProjectEnvironment(cwd = process.cwd()) {
  const envFiles = readEnvironmentFiles(cwd)
  for (const source of [...envFiles].reverse()) {
    for (const [key, value] of Object.entries(source.values)) {
      if (!process.env[key]) process.env[key] = value
    }
  }
}

export function assertAllowedDevSupabaseTarget(cwd = process.cwd()) {
  const envFiles = readEnvironmentFiles(cwd)
  const allowedRef = validateDevSupabaseTarget(process.env, envFiles)
  loadProjectEnvironment(cwd)
  return allowedRef
}
