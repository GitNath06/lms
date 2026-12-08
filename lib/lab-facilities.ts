export interface LabFacilityIdentity {
  id: string
  name: string
  code?: string | null
}

export function resolveLabFacilityName(
  labId: string | null | undefined,
  facilities: readonly LabFacilityIdentity[]
): string {
  const identifier = labId?.trim()
  if (!identifier) return 'Unassigned Laboratory'

  const normalizedIdentifier = identifier.toLowerCase()
  const facility = facilities.find(
    (lab) =>
      lab.id.toLowerCase() === normalizedIdentifier ||
      Boolean(lab.code && lab.code.toLowerCase() === normalizedIdentifier)
  )

  return facility?.name || identifier
}
