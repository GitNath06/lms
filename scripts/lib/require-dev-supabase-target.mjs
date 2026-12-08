import { assertAllowedDevSupabaseTarget } from './dev-supabase-target.mjs'

try {
  assertAllowedDevSupabaseTarget()
} catch (error) {
  const message = error instanceof Error ? error.message : 'Target verification failed.'
  console.error(`[LMR] Refusing database-writing script: ${message}`)
  process.exit(1)
}
