import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  getProjectScopeForUrl,
  getProjectScopedStorageKeyForUrl,
} from '../lib/project-storage.ts'

describe('Project-scoped browser storage', () => {
  it('uses the Supabase host to distinguish project storage namespaces', () => {
    const developmentScope = getProjectScopeForUrl('https://staging-ref.supabase.co')
    const productionScope = getProjectScopeForUrl('https://production-ref.supabase.co')

    assert.notEqual(developmentScope, productionScope)
    assert.notEqual(
      getProjectScopedStorageKeyForUrl('https://production-ref.supabase.co', 'pending-schedules'),
      `lmr:${developmentScope}:pending-schedules`
    )
  })

  it('keeps storage keys stable for the same project regardless of URL path', () => {
    const firstScope = getProjectScopeForUrl('https://project-ref.supabase.co')
    const secondScope = getProjectScopeForUrl('https://project-ref.supabase.co/rest/v1')

    assert.equal(firstScope, secondScope)
  })
})
