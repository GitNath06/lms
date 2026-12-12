'use client'

import React, { useEffect, useState, use, useMemo, useRef } from 'react'
import { Printer } from 'lucide-react'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import { getPracticalRecords, getPrintSelectionSessionAction } from '@/app/actions/records'
import { getLabFacilitiesAction } from '@/app/actions/labs'
import { PracticalGroupedSection, PracticalSummaryMetrics } from '@/types/records'
import PrintLayout from '@/components/print/print-layout'
import {
  practicalReportSpec,
  formatClassCode,
  cleanSubjectCode,
  cleanPracticalTitle,
  formatFacilityShortCode,
} from '@/lib/report-spec/practical-spec'
import { searchParamsToFilters, truncateAtWordBoundary, resolveExportPrintScope } from '@/lib/report-spec/filter-codec'
import { FootnoteEntry, PrintDensityMode } from '@/types/report-spec'
import { formatToNepaliMiti } from '@/lib/nepali-date'
import { usePrintStudio, StudioColumnDefinition } from '@/hooks/use-print-studio'
import { StudioHeaderCell, StudioRowToggleButton, StudioGroupToggleButton } from '@/components/print/studio-table-primitives'

interface PrintRecordsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function PrintRecordsPage({ searchParams }: PrintRecordsPageProps) {
  const rawParams = use(searchParams)
  const filters = useMemo(() => searchParamsToFilters(rawParams), [rawParams])

  const [sections, setSections] = useState<PracticalGroupedSection[]>([])
  const [metrics, setMetrics] = useState<PracticalSummaryMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [resolvedSelectedIds, setResolvedSelectedIds] = useState<string[] | undefined>(undefined)
  const [academicYears, setAcademicYears] = useState<Array<{ id: string; name: string; isCurrent: boolean }>>([])
  const [activeAcademicYearId, setActiveAcademicYearId] = useState<string | null>(null)
  const [labs, setLabs] = useState<Array<{ id: string; name: string }>>([])
  const [densityMode, setDensityMode] = useState<PrintDensityMode>(filters.density || 'detailed')
  const tableRef = useRef<HTMLTableElement | null>(null)

  useEffect(() => {
    getLabFacilitiesAction()
      .then((result) => {
        if (result.success) setLabs(result.data)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!filters.density && typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('lmr_print_density_mode') as PrintDensityMode | null
        if (saved === 'compact' || saved === 'detailed') setDensityMode(saved)
      } catch {}
    }
  }, [filters.density])

  const academicYearId = filters.academic_year_id || (filters as any).year || 'all'
  const labId = filters.lab_id || 'all'
  const dateFrom = filters.date_from || ''
  const dateTo = filters.date_to || ''
  const groupBy = (filters.groupBy as any) || 'none'

  const studioColumns = useMemo<StudioColumnDefinition[]>(() => {
    const colDate = practicalReportSpec.columns.find((c) => c.id === 'date')!
    const colPeriod = practicalReportSpec.columns.find((c) => c.id === 'period_label')!
    const colBatch = practicalReportSpec.columns.find((c) => c.id === 'batch_group')!
    const colSubject = practicalReportSpec.columns.find((c) => c.id === 'subject_name')!
    const colExperiment = practicalReportSpec.columns.find((c) => c.id === 'practical_title')!
    const colTeacher = practicalReportSpec.columns.find((c) => c.id === 'teacher_name')!
    const colAttendance = practicalReportSpec.columns.find((c) => c.id === 'attendance')!
    const colStatus = practicalReportSpec.columns.find((c) => c.id === 'status')!
    const colRemarks = practicalReportSpec.columns.find((c) => c.id === 'remarks')!

    const allCols: StudioColumnDefinition[] = [
      { id: 'date', label: 'DATE', widthPercent: colDate.print[densityMode].widthPercent, minWidthPercent: 8 },
      { id: 'period', label: 'PERIOD', widthPercent: colPeriod.print[densityMode].widthPercent, minWidthPercent: 7 },
      { id: 'facility', label: 'FACILITY', widthPercent: 6, minWidthPercent: 5 },
      { id: 'class_batch', label: 'CLASS', widthPercent: colBatch.print[densityMode].widthPercent, minWidthPercent: 6 },
      { id: 'subject', label: 'SUBJECT', widthPercent: colSubject.print[densityMode].widthPercent, minWidthPercent: 7 },
      { id: 'experiment', label: 'PRACTICALS', widthPercent: colExperiment.print[densityMode].widthPercent, minWidthPercent: 14 },
      { id: 'teacher', label: 'SUBJECT TEACHER', widthPercent: colTeacher.print[densityMode].widthPercent, minWidthPercent: 9 },
      { id: 'attendance', label: 'ATTENDANCE', widthPercent: colAttendance.print[densityMode].widthPercent, minWidthPercent: 7, defaultAlign: 'center' },
      { id: 'status', label: 'STATUS', widthPercent: colStatus.print[densityMode].widthPercent, minWidthPercent: 6, defaultAlign: 'center' },
      { id: 'remarks', label: 'REMARK', widthPercent: colRemarks.print[densityMode].widthPercent, maxChars: colRemarks.print[densityMode].maxChars, minWidthPercent: 12 },
    ]

    if (filters.cols && filters.cols.trim()) {
      const requested = new Set(filters.cols.split(',').map((s) => s.trim()).filter(Boolean))
      const matched = allCols.filter((c) => requested.has(c.id))
      if (matched.length >= 2) return matched
    }

    return allCols.filter((c) => {
      if (c.id === 'facility' && labId !== 'all') return false
      if (c.id === 'subject' && filters.subject_name && filters.subject_name !== 'all') return false
      if (c.id === 'class_batch' && filters.batch_group && filters.batch_group !== 'all') return false
      if (c.id === 'teacher' && filters.teacher_id && filters.teacher_id !== 'all') return false
      return true
    })
  }, [densityMode, filters.cols, labId, filters.subject_name, filters.batch_group, filters.teacher_id])

  const studio = usePrintStudio({
    storageKey: 'lmr_print_studio_records_v2',
    columns: studioColumns,
  })

  useEffect(() => {
    async function loadData() {
      setLoading(true)
      try {
        let activeSelectedIds: string[] | undefined = undefined
        if (filters.selected) {
          activeSelectedIds = filters.selected.split(',').map((s) => s.trim()).filter(Boolean)
        } else if (filters.selKey) {
          const tokenRes = await getPrintSelectionSessionAction(filters.selKey)
          if (tokenRes.success && tokenRes.ids.length > 0) {
            activeSelectedIds = tokenRes.ids
          }
        }
        setResolvedSelectedIds(activeSelectedIds)

        const res = await getPracticalRecords(
          {
            academic_year_id: academicYearId !== 'all' ? academicYearId : undefined,
            lab_id: labId,
            date_from: dateFrom,
            date_to: dateTo,
            status: filters.status as any,
            search: filters.search,
            batch_group: filters.batch_group,
            subject_name: filters.subject_name,
            teacher_id: filters.teacher_id,
            sortKey: filters.sortKey,
            sortDirection: filters.sortDirection,
            selected_ids: activeSelectedIds,
          },
          groupBy
        )
        if (res.success) {
          setSections(res.sections)
          setMetrics(res.metrics)
          if (res.academicYears) setAcademicYears(res.academicYears)
          if (res.activeAcademicYearId) setActiveAcademicYearId(res.activeAcademicYearId)
        }
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [
    academicYearId,
    labId,
    dateFrom,
    dateTo,
    groupBy,
    filters.status,
    filters.search,
    filters.batch_group,
    filters.subject_name,
    filters.teacher_id,
    filters.selected,
    filters.selKey,
    filters.sortKey,
    filters.sortDirection,
  ])

  const orderedRowIds = useMemo(() => {
    const ids: string[] = []
    sections.forEach((sec, sIdx) => {
      sec.records.forEach((log, rIdx) => {
        ids.push(String(log.id || `${sec.groupKey}-${sIdx}-${rIdx}`))
      })
    })
    return ids
  }, [sections])

  const { computedSections, footnotes, liveSummary } = useMemo(() => {
    const notes: FootnoteEntry[] = []
    const visibleSet = new Set(studio.visibleColumnIds)
    let activeRowCounter = 0
    let totalSessions = 0
    let conductedSessions = 0
    let totalPresent = 0
    let totalEnrolled = 0

    const processed = sections.map((sec, sIdx) => {
      const groupRowIds: string[] = []
      let secTotal = 0
      let secConducted = 0
      let secSkipped = 0
      let secPresent = 0
      let secEnrolled = 0

      const records = sec.records.map((log, rIdx) => {
        const rowKey = String(log.id || `${sec.groupKey}-${sIdx}-${rIdx}`)
        groupRowIds.push(rowKey)
        const isExcluded = studio.isRowExcluded(rowKey)

        if (!isExcluded) {
          activeRowCounter++
          totalSessions++
          secTotal++
          if (log.status === 'skipped') {
            secSkipped++
          } else {
            conductedSessions++
            secConducted++
            totalPresent += log.present_students || 0
            totalEnrolled += log.total_students || 0
            secPresent += log.present_students || 0
            secEnrolled += log.total_students || 0
          }
        }

        const rowId = `Row #${activeRowCounter || rIdx + 1} (${log.date} | ${log.labs?.name || 'Lab'})`
        const rawRemarks =
          log.status === 'skipped'
            ? log.skip_reason
              ? `Skipped: ${log.skip_reason}`
              : 'Class postponed / holiday'
            : log.remarks || 'Standard practical routine executed.'

        let remarksDisplay = rawRemarks
        let remarksFootnoteIdx: number | null = null
        if (!isExcluded && visibleSet.has('remarks')) {
          const maxRemarks = studio.getEffectiveMaxChars('remarks', 55)
          const resRemarks = truncateAtWordBoundary(rawRemarks, maxRemarks)
          if (resRemarks.truncated) {
            const idx = notes.length + 1
            remarksFootnoteIdx = idx
            notes.push({
              index: idx,
              rowIdentifier: rowId,
              fieldName: log.status === 'skipped' ? 'Skip Reason' : 'Remarks',
              fullText: rawRemarks.trim(),
            })
            remarksDisplay = resRemarks.text
          }
        }

        return {
          ...log,
          _rowKey: rowKey,
          _isExcluded: isExcluded,
          _remarksDisplay: remarksDisplay,
          _remarksFootnoteIdx: remarksFootnoteIdx,
        }
      })

      const secAvgPct = secEnrolled > 0 ? (secPresent / secEnrolled) * 100 : 0
      return {
        ...sec,
        _groupRowIds: groupRowIds,
        _allExcluded: groupRowIds.length > 0 && groupRowIds.every((id) => studio.isRowExcluded(id)),
        _liveSubtotal: {
          totalSessions: secTotal,
          conductedSessions: secConducted,
          skippedSessions: secSkipped,
          totalPresent: secPresent,
          totalEnrolled: secEnrolled,
          averageAttendancePct: secAvgPct,
        },
        records,
      }
    })

    return {
      computedSections: processed,
      footnotes: notes,
      liveSummary: {
        totalSessions,
        conductedSessions,
        totalPresent,
        totalEnrolled,
        averageAttendancePct: totalEnrolled > 0 ? (totalPresent / totalEnrolled) * 100 : 0,
      },
    }
  }, [sections, studio])

  const scope = useMemo(() => {
    return resolveExportPrintScope({
      selectedIds: resolvedSelectedIds,
      isAllMatchingSelected: Boolean(filters.selectedAll),
      totalCount: liveSummary.totalSessions || metrics?.totalSessions || 0,
      filters,
      sortKey: filters.sortKey,
      sortDirection: filters.sortDirection,
    })
  }, [resolvedSelectedIds, filters, liveSummary.totalSessions, metrics])

  const labDisplayName =
    labId === 'all'
      ? 'All Laboratories (Consolidated)'
      : labs.find((lab) => lab.id === labId)?.name || labId

  const dateRangeLabel =
    dateFrom && dateTo
      ? `${dateFrom} to ${dateTo}`
      : dateFrom
      ? `From ${dateFrom}`
      : dateTo
      ? `Up to ${dateTo}`
      : 'All Academic Sessions'

  const headerAcademicYear = useMemo(() => {
    const formatAy = (name: string) => (name.includes('B.S.') ? name : `${name} (B.S.)`)
    if (academicYearId && academicYearId !== 'all') {
      const matched = academicYears.find((ay) => ay.id === academicYearId)
      return matched ? formatAy(matched.name) : formatAy(academicYearId)
    }
    if (activeAcademicYearId) {
      const active = academicYears.find((ay) => ay.id === activeAcademicYearId)
      if (active) return `All Cycles (Active: ${formatAy(active.name)})`
    }
    return `Academic Year: ${INSTITUTION_CONFIG.academicYear}`
  }, [academicYearId, academicYears, activeAcademicYearId])

  const alignClass = (colId: string, fallback: 'left' | 'center' | 'right' = 'left') => {
    const a = studio.columnAlignments[colId] ?? fallback
    return a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
  }

  return (
    <PrintLayout
      icon={Printer}
      title="Official Practical Records Register"
      subtitle="A4 landscape report for practical logs, attendance, and signatures."
      backHref="/records"
      backLabel="Back to Records"
      printButtonLabel="Print Register (A4 Landscape)"
      printButtonColorClass="bg-indigo-600 hover:bg-indigo-700"
      densityMode={densityMode}
      onDensityModeChange={setDensityMode}
      studio={studio}
      headerFacilityName={labDisplayName}
      headerAcademicYear={headerAcademicYear}
      documentTitleBadge={
        academicYearId && academicYearId !== 'all'
          ? `OFFICIAL PRACTICAL EXPERIMENT & ATTENDANCE AUDIT REGISTER (ACADEMIC YEAR ${headerAcademicYear})`
          : 'OFFICIAL PRACTICAL EXPERIMENT & ATTENDANCE AUDIT REGISTER (CONSOLIDATED AUDIT)'
      }
      signatureTier="2-tier"
      footerNote={scope.traceabilityNote}
      footnotes={footnotes}
      metadataGrid={
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-zinc-50 border border-zinc-200 mb-4 text-xs font-sans print:grid-cols-4 print:gap-2 print:p-1.5 print:mb-2 print:bg-transparent print:border-y print:border-zinc-800 print:rounded-none print:text-[7.5pt]">
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt] print:text-zinc-600">Facility</span>
            <strong className="text-zinc-900 text-sm print:text-[8pt] font-semibold">{labDisplayName}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt] print:text-zinc-600">Audit Period</span>
            <strong className="text-zinc-900 font-mono print:text-[8pt]">{dateRangeLabel}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt] print:text-zinc-600">Conducted Sessions</span>
            <strong className="text-zinc-900 font-mono print:text-[8pt]">
              {metrics ? `${liveSummary.conductedSessions} / ${liveSummary.totalSessions} Slots` : '...'}
            </strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt] print:text-zinc-600">Student Attendance</span>
            <strong className="text-zinc-900 font-mono print:text-[8pt]">
              {metrics
                ? `${liveSummary.totalPresent} / ${liveSummary.totalEnrolled} (${liveSummary.averageAttendancePct.toFixed(1)}%)`
                : '...'}
            </strong>
          </div>
          <div className="col-span-2 sm:col-span-4 pt-1.5 border-t border-zinc-200 text-zinc-600 font-mono text-[10.5px] flex items-center justify-between print:col-span-4 print:pt-0.5 print:mt-0.5 print:border-t print:border-zinc-300 print:text-[7pt]">
            <span>{scope.traceabilityNote}</span>
            <span className="text-zinc-500">Report Scope: {scope.filterSummary}</span>
          </div>
        </div>
      }
    >
      <div className="border border-zinc-900 rounded-md overflow-visible mb-6 print:border-0 print:m-0 print:rounded-none print:overflow-visible print-dense-table">
        <table ref={tableRef} className="w-full table-fixed text-left border-collapse text-xs print:text-[8.5pt]">
          <thead className="print:table-header-group">
            <tr className="bg-zinc-100 border-b border-zinc-900 text-zinc-900 uppercase font-mono font-bold text-[11px] print:text-[8pt] print:bg-zinc-200/90 print:border-b print:border-zinc-800 print:h-6">
              {studio.visibleColumns.map((col, idx) => (
                <StudioHeaderCell
                  key={col.id}
                  studio={studio}
                  col={col}
                  isFirst={idx === 0}
                  isLast={idx === studio.visibleColumns.length - 1}
                  tableRef={tableRef}
                  className="py-2 px-2 print:py-0.5 print:px-1 border-r last:border-r-0 border-zinc-300 print:border-zinc-400"
                />
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-300 print:divide-zinc-400">
            {computedSections.length === 0 || loading ? (
              <tr>
                <td colSpan={Math.max(1, studio.visibleColumns.length)} className="overflow-hidden py-8 text-center text-zinc-500 font-mono italic">
                  {loading ? 'Loading certified records...' : 'No practical records recorded for this filter selection.'}
                </td>
              </tr>
            ) : (
              computedSections.map((sec) => {
                const totalCols = Math.max(1, studio.visibleColumns.length)
                const visibleRecords = studio.hideExcludedOnScreen
                  ? sec.records.filter((r: any) => !r._isExcluded)
                  : sec.records

                if (studio.hideExcludedOnScreen && sec._allExcluded && sec.groupKey !== 'all') {
                  return null
                }

                return (
                  <React.Fragment key={sec.groupKey}>
                    {sec.groupKey !== 'all' && (
                      <tr
                        className={`bg-zinc-100/90 print:bg-zinc-200/80 font-mono text-[10.5px] print:text-[8pt] font-bold border-y border-zinc-400 print:border-zinc-600 break-inside-avoid print:break-inside-avoid ${
                          sec._allExcluded ? 'print:hidden opacity-50 line-through' : ''
                        }`}
                      >
                        <td colSpan={totalCols} className="overflow-hidden py-1.5 px-2.5 print:py-0.5 print:px-1.5 text-zinc-900">
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              ?? GROUP: {sec.groupTitle.toUpperCase()} ({sec._liveSubtotal.totalSessions} Sessions) ? Attendance: {sec._liveSubtotal.totalPresent}/{sec._liveSubtotal.totalEnrolled} ({sec._liveSubtotal.averageAttendancePct.toFixed(1)}%) | {sec._liveSubtotal.conductedSessions} Conducted, {sec._liveSubtotal.skippedSessions} Skipped
                            </span>
                            <StudioGroupToggleButton
                              studio={studio}
                              groupRowIds={sec._groupRowIds}
                              label="Group"
                            />
                          </div>
                        </td>
                      </tr>
                    )}

                    {visibleRecords.map((log: any) => {
                      const isSkipped = log.status === 'skipped'
                      const turnout =
                        log.total_students > 0
                          ? Math.round((log.present_students / log.total_students) * 100)
                          : 0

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

                            if (col.id === 'date') {
                              const miti = formatToNepaliMiti(log.date)
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 print:py-0.5 print:px-1.5 ${borderCls} font-mono font-medium align-top ${alignClass(col.id)}`}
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
                                      log.date
                                    )
                                  )}
                                </td>
                              )
                            }

                            if (col.id === 'period') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} font-mono text-[10.5px] print:text-[7pt] align-top break-words ${alignClass(col.id)}`}
                                >
                                  {wrapFirst(
                                    <>
                                      <div className="font-semibold text-zinc-900 leading-tight">
                                        {log.period_label ? log.period_label.replace(/s*([^)]*)/, '') : '?'}
                                      </div>
                                      {log.period_label && log.period_label.includes('(') && (
                                        <div className="text-[9.5px] print:text-[6pt] text-zinc-500 font-mono mt-0.5 leading-tight">
                                          {log.period_label.match(/(([^)]+))/)?.[1]}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </td>
                              )
                            }

                            if (col.id === 'facility') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top font-mono font-medium text-zinc-900 whitespace-nowrap text-[10.5px] print:text-[7.5pt] ${alignClass(col.id)}`}
                                >
                                  {wrapFirst(formatFacilityShortCode(log.labs?.name || log.lab_id))}
                                </td>
                              )
                            }

                            if (col.id === 'class_batch') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top font-semibold text-zinc-900 whitespace-nowrap font-mono text-[10.5px] print:text-[7.5pt] ${alignClass(col.id)}`}
                                  title={log.batch_group || undefined}
                                >
                                  {wrapFirst(formatClassCode(log.batch_group))}
                                </td>
                              )
                            }

                            if (col.id === 'subject') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top text-zinc-950 font-mono font-bold text-[10.5px] print:text-[8pt] whitespace-nowrap ${alignClass(col.id)}`}
                                >
                                  {wrapFirst(cleanSubjectCode(log.subject_code, log.subject_name))}
                                </td>
                              )
                            }

                            if (col.id === 'experiment') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 print:py-0.5 print:px-1.5 ${borderCls} align-top text-zinc-900 font-medium text-[11px] print:text-[8pt] leading-snug break-words ${alignClass(col.id)}`}
                                >
                                  {wrapFirst(cleanPracticalTitle(log.practical_title))}
                                </td>
                              )
                            }

                            if (col.id === 'teacher') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 print:py-0.5 print:px-1.5 ${borderCls} align-top font-medium break-words ${alignClass(col.id)}`}
                                >
                                  {wrapFirst(log.profiles?.full_name || 'Assigned Subject Teacher')}
                                </td>
                              )
                            }

                            if (col.id === 'attendance') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 print:py-0.5 print:px-1.5 ${borderCls} font-mono align-top whitespace-nowrap ${alignClass(col.id, 'center')}`}
                                >
                                  {isSkipped ? (
                                    <span className="text-zinc-400 font-mono text-[10px] print:text-[7.5pt]">N/A</span>
                                  ) : (
                                    <div>
                                      <span className="font-bold">{log.present_students}</span>
                                      <span className="text-zinc-500">/{log.total_students}</span>
                                      <div className="text-[10px] print:text-[7.5pt] text-zinc-600 font-mono font-bold">
                                        {turnout}%
                                      </div>
                                    </div>
                                  )}
                                </td>
                              )
                            }

                            if (col.id === 'status') {
                              return (
                                <td
                                  key={col.id}
                                  className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 print:py-0.5 print:px-1.5 ${borderCls} align-top whitespace-nowrap ${alignClass(col.id, 'center')}`}
                                >
                                  {isSkipped ? (
                                    <span className="text-amber-800 font-bold uppercase text-[9.5px] print:text-[7.5pt] bg-amber-50 px-1 py-0.2 rounded border border-amber-300">
                                      Skipped
                                    </span>
                                  ) : (
                                    <span className="text-emerald-800 font-bold uppercase text-[9.5px] print:text-[7.5pt] bg-emerald-50 px-1 py-0.2 rounded border border-emerald-300">
                                      Done
                                    </span>
                                  )}
                                </td>
                              )
                            }

                            return (
                              <td
                                key={col.id}
                                className={`overflow-hidden py-2 px-2.5 print:py-0.5 print:px-1.5 align-top text-[11px] print:text-[8pt] text-zinc-700 break-words ${alignClass(col.id)}`}
                              >
                                {isSkipped ? (
                                  <span className="text-amber-900 italic font-medium">
                                    {log._remarksDisplay}
                                    {log._remarksFootnoteIdx && (
                                      <sup className="font-mono font-bold text-indigo-700 print:text-zinc-950 ml-0.5">
                                        [{log._remarksFootnoteIdx}]
                                      </sup>
                                    )}
                                  </span>
                                ) : (
                                  <span>
                                    {log._remarksDisplay}
                                    {log._remarksFootnoteIdx && (
                                      <sup className="font-mono font-bold text-indigo-700 print:text-zinc-950 ml-0.5">
                                        [{log._remarksFootnoteIdx}]
                                      </sup>
                                    )}
                                  </span>
                                )}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </React.Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </PrintLayout>
  )
}
