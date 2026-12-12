'use client'

import React, { useMemo, useRef } from 'react'
import { LayoutGrid } from 'lucide-react'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import PrintLayout from '@/components/print/print-layout'
import type { CohortSeatPlanData } from '@/lib/types/seat-plans'
import { usePrintStudio, StudioColumnDefinition } from '@/hooks/use-print-studio'
import { StudioHeaderCell, StudioRowToggleButton, StudioGroupToggleButton } from '@/components/print/studio-table-primitives'

interface PrintSeatingChartViewProps {
  data: CohortSeatPlanData
  classNameDisplay?: string
  academicYearDisplay?: string
  labDisplayName?: string
}

const SEATING_COLUMNS: StudioColumnDefinition[] = [
  { id: 'terminal', label: 'Terminal', widthPercent: 13, minWidthPercent: 8 },
  { id: 'row', label: 'Row', widthPercent: 13, minWidthPercent: 8 },
  { id: 'roll', label: 'Roll No', widthPercent: 14, minWidthPercent: 8 },
  { id: 'student', label: 'Student Full Name', widthPercent: 30, minWidthPercent: 15 },
  { id: 'status', label: 'Status', widthPercent: 16, minWidthPercent: 10 },
  { id: 'sign', label: 'Sign / Tally', widthPercent: 14, minWidthPercent: 8, defaultAlign: 'center' },
]

export default function PrintSeatingChartView({
  data,
  classNameDisplay = 'Class 12 Science (Computer)',
  academicYearDisplay = '2083 BS',
  labDisplayName = 'Laboratory',
}: PrintSeatingChartViewProps) {
  const tableRef = useRef<HTMLTableElement | null>(null)
  const studio = usePrintStudio({
    storageKey: 'lmr_print_studio_seating_v2',
    columns: SEATING_COLUMNS,
  })

  const { rowGroups, unassignedStudents } = useMemo(() => {
    const groups: Record<string, typeof data.workstations> = {}

    data.workstations.forEach((ws) => {
      const row = ws.row_label || 'Other Stations'
      if (!groups[row]) groups[row] = []
      groups[row].push(ws)
    })

    Object.keys(groups).forEach((key) => {
      groups[key].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    })

    return {
      rowGroups: groups,
      unassignedStudents: data.unassigned_students || [],
    }
  }, [data])

  const orderedStationIds = useMemo(
    () => data.workstations.map((ws) => String(ws.id)),
    [data.workstations]
  )

  const displayedWorkstations = useMemo(
    () =>
      data.workstations.filter(
        (ws) => !studio.hideExcludedOnScreen || !studio.isRowExcluded(String(ws.id))
      ),
    [data.workstations, studio]
  )

  const alignClass = (colId: string, fallback: 'left' | 'center' | 'right' = 'left') => {
    const a = studio.columnAlignments[colId] ?? fallback
    return a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
  }

  return (
    <PrintLayout
      icon={LayoutGrid}
      title="Official Laboratory Seating Wall Chart"
      subtitle="High-density scaled blueprint and seating matrix for entrance door and laboratory technician desk."
      backHref="/computer-lab"
      backLabel="Back to Computer Lab"
      printButtonLabel="Print Seating Chart (A4 Landscape)"
      printButtonColorClass="bg-indigo-600 hover:bg-indigo-700"
      documentTitleBadge="OFFICIAL LABORATORY SEATING WALL CHART"
      headerSubtitle="NEPAL GOVERNMENT RECOGNIZED ? VOCATIONAL & TECHNICAL EDUCATION"
      nepaliName={INSTITUTION_CONFIG.nameNepali}
      headerFacilityName={labDisplayName}
      headerAcademicYear={academicYearDisplay}
      signatureTier="3-tier"
      studio={studio}
      footerNote="Official Laboratory Seating Wall Chart ? Certified Academic Allocation"
      subHeaderBanner={
        <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-2 border-b border-zinc-300 pb-3 font-sans">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-900">
              {classNameDisplay} &bull; Workstation Allocation Plan
            </h2>
            <p className="text-[11px] text-zinc-600">
              Prescribed seating assignments for Class 11/12 academic practical sessions. Students must occupy their designated terminal.
            </p>
          </div>

          <div className="text-right text-[11px] text-zinc-700">
            <div>
              Total Enrolled Students: <strong className="text-black">{data.total_students}</strong>
            </div>
            <div>
              Assigned Workstations: <strong className="text-black">{data.assigned_count}</strong> &bull; Unassigned:{' '}
              <strong className="text-black">{data.unassigned_count}</strong>
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-4 font-sans text-black">
        {/* Physical Layout Blueprint Visual representation */}
        <div className="border border-zinc-400 rounded p-3 bg-zinc-50/50">
          <div className="text-center font-bold text-xs uppercase tracking-widest text-zinc-700 pb-2 border-b border-dashed border-zinc-300 mb-3">
            FRONT OF LABORATORY &bull; TEACHER PODIUM &amp; WHITEBOARD
          </div>

          <div className="space-y-3">
            {Object.entries(rowGroups).map(([rowLabel, stations]) => {
              const groupIds = stations.map((s) => String(s.id))
              const allRowExcluded = groupIds.length > 0 && groupIds.every((id) => studio.isRowExcluded(id))
              if (studio.hideExcludedOnScreen && allRowExcluded) return null

              return (
                <div
                  key={rowLabel}
                  className={`space-y-1 ${allRowExcluded ? 'print:hidden opacity-40 line-through' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-600">
                      {rowLabel} ({stations.length} Terminals)
                    </div>
                    <StudioGroupToggleButton studio={studio} groupRowIds={groupIds} label={rowLabel} />
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {stations.map((ws) => {
                      const student = ws.assignment
                      const isExcluded = studio.isRowExcluded(String(ws.id))
                      if (studio.hideExcludedOnScreen && isExcluded) return null

                      return (
                        <div
                          key={ws.id}
                          onClick={(e) => studio.toggleRowExcluded(String(ws.id), orderedStationIds, e.shiftKey)}
                          title="Click to exclude/include station from printout"
                          className={`border rounded p-1.5 flex flex-col justify-between text-center min-h-[58px] cursor-pointer transition-opacity ${
                            isExcluded
                              ? 'print:hidden opacity-35 border-rose-300 bg-rose-50 line-through'
                              : student
                              ? 'border-zinc-400 bg-white'
                              : 'border-dashed border-zinc-300 bg-zinc-100/60'
                          }`}
                        >
                          <div className="flex items-center justify-between border-b border-zinc-200 pb-0.5 text-[9px]">
                            <span className="font-mono font-bold text-zinc-900">{ws.label}</span>
                            {student && (
                              <span className="font-mono font-extrabold text-zinc-900 tabular-nums">
                                R-{student.roll_number}
                              </span>
                            )}
                          </div>

                          <div className="py-1">
                            {student ? (
                              <span className="text-[9px] font-semibold text-zinc-900 line-clamp-1">
                                {student.student_name}
                              </span>
                            ) : (
                              <span className="text-[8px] text-zinc-400 uppercase tracking-wider font-medium">
                                Vacant
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Detailed Tabular Roster Mapping */}
        <div className="space-y-1 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-800">
            Workstation Roster Index
          </div>
          <table ref={tableRef} className="w-full table-fixed border-collapse border border-zinc-300 text-[10px]">
            <thead>
              <tr className="bg-zinc-100 text-zinc-800 font-bold uppercase">
                {studio.visibleColumns.map((col, idx) => (
                  <StudioHeaderCell
                    key={col.id}
                    studio={studio}
                    col={col}
                    isFirst={idx === 0}
                  isLast={idx === studio.visibleColumns.length - 1}
                    tableRef={tableRef}
                    className="border border-zinc-300 px-2 py-1"
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {displayedWorkstations.map((ws, i) => {
                const s = ws.assignment
                const isExcluded = studio.isRowExcluded(String(ws.id))
                return (
                  <tr
                    key={ws.id}
                    className={`group transition-colors ${
                      isExcluded
                        ? 'print:hidden opacity-45 bg-rose-50/40 line-through'
                        : i % 2 === 0
                        ? 'bg-white'
                        : 'bg-zinc-50/70'
                    }`}
                  >
                    {studio.visibleColumns.map((col, cIdx) => {
                      const isFirst = cIdx === 0
                      const wrapFirst = (node: React.ReactNode) =>
                              isFirst ? (
                                <>
                                  <StudioRowToggleButton
                              studio={studio}
                              rowId={String(ws.id)}
                              orderedRowIds={orderedStationIds}
                              isExcluded={isExcluded}
                            />
                                  {node}
                                </>
                              ) : (
                                node
                              )

                      if (col.id === 'terminal') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} border border-zinc-300 px-2 py-1 font-mono font-bold ${alignClass(col.id)}`}>
                            {wrapFirst(ws.label)}
                          </td>
                        )
                      }
                      if (col.id === 'row') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} border border-zinc-300 px-2 py-1 text-zinc-600 ${alignClass(col.id)}`}>
                            {wrapFirst(ws.row_label || '?')}
                          </td>
                        )
                      }
                      if (col.id === 'roll') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} border border-zinc-300 px-2 py-1 font-mono font-bold tabular-nums ${alignClass(col.id)}`}>
                            {wrapFirst(s ? `Roll ${s.roll_number}` : '?')}
                          </td>
                        )
                      }
                      if (col.id === 'student') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} border border-zinc-300 px-2 py-1 font-medium break-words ${alignClass(col.id)}`}>
                            {wrapFirst(s ? s.student_name : <span className="text-zinc-400 italic">Available</span>)}
                          </td>
                        )
                      }
                      if (col.id === 'status') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} border border-zinc-300 px-2 py-1 ${alignClass(col.id)}`}>
                            {s ? (
                              <span className="text-zinc-900 font-semibold">Designated Seating</span>
                            ) : (
                              <span className="text-zinc-400">Open Station</span>
                            )}
                          </td>
                        )
                      }
                      return (
                        <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} border border-zinc-300 px-2 py-1 ${alignClass(col.id, 'center')}`}>
                          <span className="inline-block w-12 border-b border-zinc-400" />
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Unassigned / Buffer Students Table (if any) */}
        {unassignedStudents.length > 0 && (
          <div className="space-y-1 pt-2 page-break-inside-avoid">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-800">
              Unassigned / Buffer Roster ({unassignedStudents.length} Students)
            </div>
            <table className="w-full border-collapse border border-zinc-300 text-[10px]">
              <thead>
                <tr className="bg-zinc-100 text-zinc-800 font-bold uppercase">
                  <th className="border border-zinc-300 px-2 py-1 text-left w-16">Roll No</th>
                  <th className="border border-zinc-300 px-2 py-1 text-left">Student Full Name</th>
                  <th className="border border-zinc-300 px-2 py-1 text-left">Admitted Class</th>
                  <th className="border border-zinc-300 px-2 py-1 text-left w-36">Assigned Station</th>
                </tr>
              </thead>
              <tbody>
                {unassignedStudents.map((s, idx) => (
                  <tr key={s.student_id} className={idx % 2 === 0 ? 'bg-white' : 'bg-zinc-50'}>
                    <td className="overflow-hidden border border-zinc-300 px-2 py-1 font-mono font-bold tabular-nums">
                      Roll {s.roll_number}
                    </td>
                    <td className="overflow-hidden border border-zinc-300 px-2 py-1 font-medium">{s.full_name}</td>
                    <td className="overflow-hidden border border-zinc-300 px-2 py-1">{classNameDisplay}</td>
                    <td className="overflow-hidden border border-zinc-300 px-2 py-1 text-zinc-500 italic">
                      Rotational / Buffer
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PrintLayout>
  )
}
