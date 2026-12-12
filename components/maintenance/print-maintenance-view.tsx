'use client'

import React, { useState, useMemo, useRef } from 'react'
import { Wrench } from 'lucide-react'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import { MaintenanceOverviewData } from '@/app/actions/maintenance'
import PrintLayout from '@/components/print/print-layout'
import { maintenanceReportSpec } from '@/lib/report-spec/maintenance-spec'
import { truncateAtWordBoundary } from '@/lib/report-spec/filter-codec'
import { FootnoteEntry, PrintDensityMode } from '@/types/report-spec'
import { formatToNepaliMiti } from '@/lib/nepali-date'
import { usePrintStudio, StudioColumnDefinition } from '@/hooks/use-print-studio'
import { StudioHeaderCell, StudioRowToggleButton } from '@/components/print/studio-table-primitives'

interface PrintMaintenanceViewProps {
  data: MaintenanceOverviewData
  labId: string
  fromDate?: string
  toDate?: string
}

export default function PrintMaintenanceView({ data, labId, fromDate, toDate }: PrintMaintenanceViewProps) {
  const [densityMode, setDensityMode] = useState<PrintDensityMode>('detailed')
  const tableRef = useRef<HTMLTableElement | null>(null)

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('lmr_print_density_mode') as PrintDensityMode | null
        if (saved === 'compact' || saved === 'detailed') setDensityMode(saved)
      } catch {}
    }
  }, [])

  const studioColumns = useMemo<StudioColumnDefinition[]>(() => {
    const findCol = (...ids: string[]) =>
      maintenanceReportSpec.columns.find((c) => ids.includes(c.id))

    const colDate = findCol('service_date', 'date')
    const colFacility = findCol('facility', 'lab_name', 'lab')
    const colAsset = findCol('asset', 'asset_identifier', 'equipment')
    const colWork = findCol('routine_work', 'work_performed', 'task')
    const colChecklist = findCol('checklist', 'checklist_completed')
    const colStaff = findCol('staff', 'performed_by', 'technician')
    const colNextDue = findCol('next_due', 'next_service_due')

    return [
      { id: 'service_date', label: colDate?.label || 'Service Date', widthPercent: colDate?.print?.[densityMode]?.widthPercent ?? 12, minWidthPercent: 8 },
      { id: 'facility', label: colFacility?.label || 'Facility', widthPercent: colFacility?.print?.[densityMode]?.widthPercent ?? 12, minWidthPercent: 8 },
      { id: 'asset', label: colAsset?.label || 'Asset / Workstation', widthPercent: colAsset?.print?.[densityMode]?.widthPercent ?? 15, minWidthPercent: 10 },
      {
        id: 'routine_work',
        label: colWork?.label || 'Servicing & Work Performed',
        widthPercent: colWork?.print?.[densityMode]?.widthPercent ?? 28,
        maxChars: colWork?.print?.[densityMode]?.maxChars ?? (densityMode === 'compact' ? 55 : 90),
        minWidthPercent: 15,
      },
      { id: 'checklist', label: colChecklist?.label || 'Checklist', widthPercent: colChecklist?.print?.[densityMode]?.widthPercent ?? 11, minWidthPercent: 7, defaultAlign: 'center' },
      { id: 'staff', label: colStaff?.label || 'Technician', widthPercent: colStaff?.print?.[densityMode]?.widthPercent ?? 12, minWidthPercent: 9 },
      { id: 'next_due', label: colNextDue?.label || 'Next Due', widthPercent: colNextDue?.print?.[densityMode]?.widthPercent ?? 10, minWidthPercent: 8, defaultAlign: 'center' },
    ]
  }, [densityMode])

  const studio = usePrintStudio({
    storageKey: 'lmr_print_studio_maintenance_v2',
    columns: studioColumns,
  })

  const labDisplayName =
    labId === 'all'
      ? 'All Institutional Laboratories (Consolidated)'
      : data.health_matrix.find((lab) => lab.lab_id === labId)?.lab_name ||
        data.logs.find((log) => log.lab_id === labId)?.lab_name ||
        labId

  const logs = data?.logs || []
  const orderedRowIds = useMemo(
    () => logs.map((log: any, idx: number) => String(log.id || `maint-${idx}`)),
    [logs]
  )

  const { computedLogs, footnotes } = useMemo(() => {
    const notes: FootnoteEntry[] = []
    const visibleSet = new Set(studio.visibleColumnIds)
    let activeIdx = 0

    const processed = logs.map((log: any, idx: number) => {
      const rowKey = String(log.id || `maint-${idx}`)
      const isExcluded = studio.isRowExcluded(rowKey)
      if (!isExcluded) activeIdx++

      const rowId = `Row #${activeIdx || idx + 1} (${log.service_date} | ${log.lab_name || log.lab_id})`
      const rawWork = log.work_performed || log.remarks || 'Routine check completed'
      let workDisplay = rawWork
      let workFootnoteIdx: number | null = null

      if (!isExcluded && visibleSet.has('routine_work') && rawWork && rawWork.trim().length > 0) {
        const maxWork = studio.getEffectiveMaxChars('routine_work', 65)
        const res = truncateAtWordBoundary(rawWork, maxWork)
        if (res.truncated) {
          const fnIdx = notes.length + 1
          workFootnoteIdx = fnIdx
          notes.push({
            index: fnIdx,
            rowIdentifier: rowId,
            fieldName: 'Work Performed',
            fullText: rawWork.trim(),
          })
          workDisplay = res.text
        }
      }

      return {
        ...log,
        _rowKey: rowKey,
        _isExcluded: isExcluded,
        _workDisplay: workDisplay,
        _workFootnoteIdx: workFootnoteIdx,
      }
    })

    return { computedLogs: processed, footnotes: notes }
  }, [logs, studio])

  const activeCount = useMemo(
    () => computedLogs.filter((l: any) => !l._isExcluded).length,
    [computedLogs]
  )

  const displayedLogs = useMemo(
    () => (studio.hideExcludedOnScreen ? computedLogs.filter((l: any) => !l._isExcluded) : computedLogs),
    [computedLogs, studio.hideExcludedOnScreen]
  )

  const alignClass = (colId: string, fallback: 'left' | 'center' | 'right' = 'left') => {
    const a = studio.columnAlignments[colId] ?? fallback
    return a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
  }

  return (
    <PrintLayout
      icon={Wrench}
      title="Official Lab Maintenance & Servicing Logbook"
      subtitle="A4 landscape sheet for maintenance routines and service history."
      backHref="/maintenance"
      backLabel="Back to Maintenance"
      printButtonLabel="Print Logbook (A4 Landscape)"
      printButtonColorClass="bg-indigo-600 hover:bg-indigo-700"
      densityMode={densityMode}
      onDensityModeChange={setDensityMode}
      studio={studio}
      headerSubtitle="NEPAL GOVERNMENT RECOGNIZED ? VOCATIONAL & TECHNICAL EDUCATION"
      nepaliName={INSTITUTION_CONFIG.nameNepali}
      headerFacilityName={labDisplayName}
      headerAcademicYear={INSTITUTION_CONFIG.academicYear}
      documentTitleBadge="OFFICIAL LAB MAINTENANCE & COMPUTER SERVICING LOGBOOK"
      signatureTier="3-tier"
      footerNote="Certified Lab Maintenance & Computer Servicing Logbook"
      footnotes={footnotes}
      subHeaderBanner={
        <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3 font-sans">
          <div>
            <h2 className="text-base font-bold uppercase tracking-wider text-zinc-900">
              Lab Maintenance &amp; Computer Servicing Logbook
            </h2>
            <p className="text-xs text-zinc-600">
              Audit log of scheduled PC servicing, BIOS/software updates, thermal care, and routine checklist verifications.
            </p>
          </div>

          <div className="text-right text-xs">
            {(fromDate || toDate) && (
              <div className="text-zinc-700 font-semibold mb-1">
                Filter: {fromDate ? `From ${fromDate}` : ''} {toDate ? `To ${toDate}` : ''}
              </div>
            )}
            <div>
              Total Completed Servicing Records: <strong>{activeCount}</strong>
            </div>
          </div>
        </div>
      }
    >
      <div className="border border-zinc-300 rounded-lg overflow-visible print:border-0 print:m-0 print:rounded-none print-dense-table">
        <table ref={tableRef} className="w-full table-fixed text-left text-xs border-collapse print:text-[8.5pt]">
          <thead className="print:table-header-group">
            <tr className="bg-zinc-100 border-b border-zinc-300 text-[10px] text-zinc-800 uppercase font-bold print:text-[8pt] print:h-6">
              {studio.visibleColumns.map((col, idx) => (
                <StudioHeaderCell
                  key={col.id}
                  studio={studio}
                  col={col}
                  isFirst={idx === 0}
                  isLast={idx === studio.visibleColumns.length - 1}
                  tableRef={tableRef}
                  className="py-2.5 px-3 print:py-0.5 print:px-1.5 border-r last:border-r-0 border-zinc-300 print:border-zinc-400"
                />
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 font-sans text-[11px] print:divide-zinc-400">
            {displayedLogs.length === 0 ? (
              <tr>
                <td colSpan={Math.max(1, studio.visibleColumns.length)} className="overflow-hidden py-8 text-center text-zinc-500 italic">
                  Zero maintenance records found for the selected scope.
                </td>
              </tr>
            ) : (
              displayedLogs.map((log: any) => {
                const completedArr = Array.isArray(log.checklist_completed) ? log.checklist_completed : []
                const doneCount = completedArr.length

                return (
                  <tr
                    key={log._rowKey}
                    className={`group break-inside-avoid print:break-inside-avoid print:leading-[1.15] transition-colors ${
                      log._isExcluded
                        ? 'print:hidden opacity-45 bg-rose-50/40 line-through decoration-rose-400'
                        : 'hover:bg-zinc-50/60'
                    }`}
                  >
                    {studio.visibleColumns.map((col, cIdx) => {
                      const isFirst = cIdx === 0
                      const isLast = cIdx === studio.visibleColumns.length - 1
                      const borderCls = isLast ? '' : 'border-r border-zinc-300 print:border-zinc-300'

                      const wrapFirst = (node: React.ReactNode) =>
                              isFirst ? (
                                <>
                                  <StudioRowToggleButton
                              studio={studio}
                              rowId={log._rowKey}
                              orderedRowIds={orderedRowIds}
                              isExcluded={log._isExcluded}
                            />
                                  {node}
                                </>
                              ) : (
                                node
                              )

                      if (col.id === 'service_date') {
                        const miti = formatToNepaliMiti(log.service_date)
                        return (
                          <td
                            key={col.id}
                            className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2.5 px-3 print:py-0.5 print:px-1.5 ${borderCls} font-medium text-zinc-900 whitespace-nowrap align-top print:text-[8pt] ${alignClass(col.id)}`}
                          >
                            {wrapFirst(
                              miti ? (
                                <div className="flex flex-col">
                                  <span className="font-bold print:text-[8pt] text-zinc-900 font-heading">
                                    {miti.bsFormattedNp}
                                  </span>
                                  <span className="text-[9px] print:text-[6.5pt] text-zinc-500 font-mono">
                                    {miti.adDateStr}
                                  </span>
                                </div>
                              ) : (
                                log.service_date
                              )
                            )}
                          </td>
                        )
                      }

                      if (col.id === 'facility') {
                        return (
                          <td
                            key={col.id}
                            className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2.5 px-3 print:py-0.5 print:px-1.5 ${borderCls} align-top text-[10px] print:text-[7.5pt] font-bold uppercase text-zinc-700 break-words ${alignClass(col.id)}`}
                          >
                            {wrapFirst(log.lab_name || log.lab_id)}
                          </td>
                        )
                      }

                      if (col.id === 'asset') {
                        return (
                          <td
                            key={col.id}
                            className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2.5 px-3 print:py-0.5 print:px-1.5 ${borderCls} align-top break-words ${alignClass(col.id)}`}
                          >
                            {wrapFirst(
                              <>
                                <div className="font-bold text-zinc-950 print:text-[8.5pt]">{log.asset_identifier}</div>
                                {log.parts_replaced && (
                                  <div className="text-[10px] print:text-[7.5pt] text-zinc-600 mt-0.5">
                                    Parts: {log.parts_replaced}
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                        )
                      }

                      if (col.id === 'routine_work') {
                        return (
                          <td
                            key={col.id}
                            className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2.5 px-3 print:py-0.5 print:px-1.5 ${borderCls} align-top break-words ${alignClass(col.id)}`}
                          >
                            {wrapFirst(
                              <>
                                <div className="font-bold text-zinc-900 print:text-[8.5pt]">
                                  {log.plan_title || 'General Maintenance'}
                                </div>
                                <div className="text-zinc-600 text-[10px] print:text-[7.5pt] mt-0.5">
                                  {log._workDisplay}
                                  {log._workFootnoteIdx && (
                                    <sup className="font-mono font-bold text-indigo-700 print:text-zinc-950 ml-0.5">
                                      [{log._workFootnoteIdx}]
                                    </sup>
                                  )}
                                </div>
                              </>
                            )}
                          </td>
                        )
                      }

                      if (col.id === 'checklist') {
                        return (
                          <td
                            key={col.id}
                            className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2.5 px-3 print:py-0.5 print:px-1.5 ${borderCls} align-top text-[10px] print:text-[7.5pt] ${alignClass(col.id, 'center')}`}
                          >
                            {doneCount > 0 ? (
                              <span className="text-emerald-700 font-bold">? {doneCount} Steps Verified</span>
                            ) : (
                              <span className="text-zinc-400">?</span>
                            )}
                          </td>
                        )
                      }

                      if (col.id === 'staff') {
                        return (
                          <td
                            key={col.id}
                            className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2.5 px-3 print:py-0.5 print:px-1.5 ${borderCls} align-top font-medium text-zinc-900 break-words print:text-[8pt] ${alignClass(col.id)}`}
                          >
                            {log.performed_by_name || 'Lab In-Charge'}
                          </td>
                        )
                      }

                      return (
                        <td
                          key={col.id}
                          className={`overflow-hidden py-2.5 px-3 print:py-0.5 print:px-1.5 align-top text-[10px] print:text-[7.5pt] text-zinc-600 whitespace-nowrap ${alignClass(col.id, 'center')}`}
                        >
                          {log.next_service_due || '?'}
                        </td>
                      )
                    })}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </PrintLayout>
  )
}
