import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveLabFacilityName } from '../lib/lab-facilities.ts'
import { getCascadingOptions } from '../lib/context/cascading-filters.ts'

const facilities = [
  { id: 'comp', name: 'Computer Lab', code: 'COMP' },
  { id: 'chem', name: 'Chemistry Lab', code: '' },
]

test('facility display names resolve from current facility records', () => {
  assert.equal(resolveLabFacilityName('comp', facilities), 'Computer Lab')
  assert.equal(resolveLabFacilityName('comp', []), 'comp')
  assert.equal(resolveLabFacilityName('unknown', facilities), 'unknown')
  assert.equal(resolveLabFacilityName('', facilities), 'Unassigned Laboratory')
  assert.equal(resolveLabFacilityName(undefined, facilities), 'Unassigned Laboratory')
})

test('facility codes resolve case-insensitively without matching empty identifiers', () => {
  assert.equal(
    resolveLabFacilityName('comp', [{ id: 'computer-room', name: 'Renamed Room', code: 'COMP' }]),
    'Renamed Room'
  )
  assert.equal(resolveLabFacilityName('', [{ id: 'chem', name: 'Chemistry Lab', code: '' }]), 'Unassigned Laboratory')
})

test('cascading subject options do not assign an unconfigured subject to Computer Lab', () => {
  const options = getCascadingOptions(
    { isPrivileged: true, assignedLabIds: [], assignedClasses: [], assignedSubjects: [] },
    {},
    {
      subjects: [{ code: 'BIO-11', title: 'Biology', grade: 'Class 11', labId: '' }],
      labs: facilities,
    }
  )

  assert.equal(options.validSubjects[0].labId, '')
  assert.equal(options.validSubjects[0].labName, 'Unassigned Laboratory')
})
