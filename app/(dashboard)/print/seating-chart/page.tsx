import React from 'react'
import { Metadata } from 'next'
import { getLabSeatPlan } from '@/app/actions/seat-plans'
import { getAuthorizedClasses } from '@/app/actions/seat-plans'
import { getAcademicYears } from '@/app/actions/academic-years'
import PrintSeatingChartView from '@/components/computer-lab/print-seating-chart-view'
import type { CohortSeatPlanData } from '@/lib/types/seat-plans'
import { getLabFacilitiesAction } from '@/app/actions/labs'

export const metadata: Metadata = {
  title: 'Official Laboratory Seating Wall Chart | Print Sheet',
  description: 'Certified A4 landscape laboratory workstation seating chart and student roster for door mounting',
}

interface PrintSeatingChartPageProps {
  searchParams: Promise<{
    lab_id?: string
    class_id?: string
    academic_year_id?: string
  }>
}

export default async function PrintSeatingChartPage({ searchParams }: PrintSeatingChartPageProps) {
  const params = await searchParams
  const labId = params.lab_id || 'comp'
  const classId = params.class_id || '12eng'
  const yearId = params.academic_year_id || '2083'

  const [planRes, classesRes, yearsRes, facilitiesRes] = await Promise.all([
    getLabSeatPlan({ labId, classId, academicYearId: yearId }),
    getAuthorizedClasses(),
    getAcademicYears(),
    getLabFacilitiesAction(),
  ])
  const labName = facilitiesRes.success
    ? facilitiesRes.data.find((lab) => lab.id === labId)?.name
    : undefined

  const planData: CohortSeatPlanData = planRes.success && planRes.data ? planRes.data : {
    lab_id: labId,
    lab_name: labName || 'Facility unavailable',
    academic_year_id: yearId,
    academic_year_name: '2083 BS',
    class_id: classId,
    class_name: 'Class 12 Science (Computer)',
    total_students: 0,
    assigned_count: 0,
    unassigned_count: 0,
    workstations: [],
    unassigned_students: [],
  }

  const currentClass = classesRes.success && classesRes.data
    ? classesRes.data.find((c) => c.id === classId)?.name || 'Class 12 Science (Computer)'
    : 'Class 12 Science (Computer)'

  const currentYear = yearsRes.success && yearsRes.data
    ? yearsRes.data.find((y) => y.id === yearId)?.name || '2083 BS'
    : '2083 BS'

  return (
    <PrintSeatingChartView
      data={planData}
      classNameDisplay={currentClass}
      academicYearDisplay={currentYear}
      labDisplayName={planData.lab_name}
    />
  )
}
