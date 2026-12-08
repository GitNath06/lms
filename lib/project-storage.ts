const configuredSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

function getProjectScope(projectUrl: string | undefined): string {
  if (!projectUrl) return 'unconfigured'

  const parsedUrl = new URL(projectUrl)
  return parsedUrl.hostname.toLowerCase()
}

const projectScope = getProjectScope(configuredSupabaseUrl)

export function getProjectScopedStorageKey(key: string): string {
  return getProjectScopedStorageKeyForUrl(configuredSupabaseUrl, key)
}

export function getProjectScopedStorageKeyForUrl(
  projectUrl: string | undefined,
  key: string
): string {
  return `lmr:${getProjectScope(projectUrl)}:${key}`
}

export function getProjectScopedUserId(userId: string): string {
  return `lmr:${projectScope}:${userId}`
}

export function getProjectScopeForUrl(projectUrl: string | undefined): string {
  return getProjectScope(projectUrl)
}
