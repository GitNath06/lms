import React from 'react'
import { getCurrentUserProfile } from '@/app/actions/auth'
import { InteractiveManualView } from '@/components/guide/interactive-manual-view'
import { normalizeManualEdition, type ManualRoleFilter } from '@/lib/manual/manual-content'

export const metadata = {
  title: 'Interactive User Manual | LabSync LIMS',
  description:
    'Role-guided procedures, live feature map, and downloadable PDF handbook for LabSync LIMS.',
}

export default async function GuidePage({
  searchParams,
}: {
  searchParams?: Promise<{ role?: string; chapter?: string }>
}) {
  const params = searchParams ? await searchParams : {}
  const profile = await getCurrentUserProfile()
  const rawRole = params.role || profile?.role || 'teacher'
  const initialRole: ManualRoleFilter = normalizeManualEdition(rawRole)

  return (
    <InteractiveManualView
      initialRole={initialRole === 'all' ? 'teacher' : initialRole}
      initialChapter={params.chapter || null}
      userName={profile?.full_name}
      isPending={profile?.approval_status === 'pending'}
    />
  )
}
