import React from 'react'
import { getCurrentUserProfile } from '@/app/actions/auth'
import { PrintableManualView } from '@/components/guide/printable-manual-view'
import { normalizePrintableEdition } from '@/lib/manual/manual-content'

export const metadata = {
  title: 'Printable User Manual (A4 PDF) | LabSync LIMS',
  description:
    'Printable institutional handbook, 1-page desk cheat sheet, and PDF training guide with clickable Table of Contents.',
}

export default async function PrintManualPage({
  searchParams,
}: {
  searchParams: Promise<{ edition?: string }>
}) {
  const params = await searchParams
  const profile = await getCurrentUserProfile()

  const edition = params.edition
    ? normalizePrintableEdition(params.edition)
    : profile?.role
    ? normalizePrintableEdition(profile.role)
    : 'all'

  return <PrintableManualView edition={edition} />
}
