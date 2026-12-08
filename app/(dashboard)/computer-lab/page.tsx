import React from 'react'
import { Metadata } from 'next'
import { ComputerLabWorkspace } from '@/components/computer-lab/computer-lab-workspace'
import { getLabFacilitiesAction } from '@/app/actions/labs'

export const metadata: Metadata = {
  title: 'Floor Plan & Cockpit | LabSync LIMS',
  description:
    'Interactive CAD Floor Plan, Live Practical Session Cockpit, In-Seat Roll-Call, and Hardware Diagnostics',
}

export default async function ComputerLabPage() {
  const facilities = await getLabFacilitiesAction()
  const initialLabFacility = facilities.success
    ? facilities.data.find((lab) => lab.id === 'comp' || lab.type === 'computer_lab')
    : undefined

  return (
    <div className="w-full">
      <ComputerLabWorkspace initialLabFacility={initialLabFacility} />
    </div>
  )
}
