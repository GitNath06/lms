import React, { Suspense } from 'react'
import { Metadata } from 'next'
import { getCurrentUserProfile } from '@/app/actions/auth'
import PrintableScheduleView from '@/components/print/printable-schedule-view'

export const metadata: Metadata = {
  title: 'Weekly Laboratory Timetable & Practical Routine | Official Print Sheet',
  description: 'Official A4 landscape weekly laboratory routine and practical schedule register',
}

export const dynamic = 'force-dynamic'

export default async function PrintSchedulePage() {
  const initialUser = await getCurrentUserProfile()

  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto p-8 text-center font-mono text-xs text-zinc-600">
          Preparing official laboratory timetable document...
        </div>
      }
    >
      <PrintableScheduleView initialUser={initialUser} />
    </Suspense>
  )
}
