'use client'

import React, { useEffect, useState, use, useMemo, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import { getIncidents } from '@/app/actions/incidents'
import { getLabFacilitiesAction } from '@/app/actions/labs'
import PrintLayout from '@/components/print/print-layout'
import { incidentReportSpec } from '@/lib/report-spec/incident-spec'
import { searchParamsToFilters, truncateAtWordBoundary } from '@/lib/report-spec/filter-codec'
import { FootnoteEntry, PrintDensityMode } from '@/types/report-spec'
import { formatToNepaliMiti } from '@/lib/nepali-date'
import { usePrintStudio, StudioColumnDefinition } from '@/hooks/use-print-studio'
import { StudioHeaderCell, StudioRowToggleButton } from '@/components/print/studio-table-primitives'

interface PrintIncidentsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function PrintIncidentsPage({ searchParams }: PrintIncidentsPageProps) {
  const rawParams = use(searchParams)
  const filters = useMemo(() => searchParamsToFilters(rawParams), [rawParams])

  const [incidents, setIncidents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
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

  const labId = filters.lab_id || 'all'
  const statusFilter = filters.status || 'all'
  const severityFilter = (rawParams.severity as string) || 'all'
  const searchFilter = filters.search || ''

  const studioColumns = useMemo<StudioColumnDefinition[]>(() => {
    const findCol = (...ids: string[]) =>
      incidentReportSpec.columns.find((c) => ids.includes(c.id))

    const colDate = findCol('reported_at', 'created_at', 'date')
    const colLab = findCol('lab_name', 'lab', 'facility')
    const colStation = findCol('station_name', 'station_label', 'station')
    const colIssue = findCol('title_description', 'title', 'issue', 'description')
    const colSeverity = findCol('severity')
    const colStatus = findCol('status')
    const colResolution = findCol('resolution_notes', 'resolution', 'remarks')

    return [
      {
        id: 'reported_at',
        label: colDate?.label || 'Reported Date',
        widthPercent: colDate?.print?.[densityMode]?.widthPercent ?? 12,
        minWidthPercent: 8,
      },
      {
        id: 'lab_name',
        label: colLab?.label || 'Laboratory',
        widthPercent: colLab?.print?.[densityMode]?.widthPercent ?? 12,
        minWidthPercent: 8,
      },
      {
        id: 'station_name',
        label: colStation?.label || 'Station / Unit',
        widthPercent: colStation?.print?.[densityMode]?.widthPercent ?? 10,
        minWidthPercent: 7,
      },
      {
        id: 'title_description',
        label: colIssue?.label || 'Incident & Fault Details',
        widthPercent: colIssue?.print?.[densityMode]?.widthPercent ?? 28,
        maxChars: colIssue?.print?.[densityMode]?.maxChars ?? (densityMode === 'compact' ? 55 : 90),
        minWidthPercent: 14,
      },
      {
        id: 'severity',
        label: colSeverity?.label || 'Severity',
        widthPercent: colSeverity?.print?.[densityMode]?.widthPercent ?? 9,
        minWidthPercent: 6,
        defaultAlign: 'center',
      },
      {
        id: 'status',
        label: colStatus?.label || 'Status',
        widthPercent: colStatus?.print?.[densityMode]?.widthPercent ?? 10,
        minWidthPercent: 7,
        defaultAlign: 'center',
      },
      {
        id: 'resolution_notes',
        label: colResolution?.label || 'Resolution / Action Notes',
        widthPercent: colResolution?.print?.[densityMode]?.widthPercent ?? 19,
        maxChars: colResolution?.print?.[densityMode]?.maxChars ?? (densityMode === 'compact' ? 50 : 85),
        minWidthPercent: 12,
      },
    ]
  }, [densityMode])

  const studio = usePrintStudio({
    storageKey: 'lmr_print_studio_incidents_v2',
    columns: studioColumns,
  })

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const res = await getIncidents()
        if (Array.isArray(res)) {
          let filtered = [...res]
          if (labId !== 'all') {
            filtered = filtered.filter((inc: any) => inc.lab_id === labId)
          }
          if (statusFilter !== 'all') {
            filtered = filtered.filter((inc: any) => inc.status === statusFilter)
          }
          if (severityFilter !== 'all') {
            filtered = filtered.filter((inc: any) => inc.severity === severityFilter)
          }
          if (searchFilter.trim()) {
            const q = searchFilter.toLowerCase()
            filtered = filtered.filter(
              (inc: any) =>
                (inc.title || '').toLowerCase().includes(q) ||
                (inc.description || '').toLowerCase().includes(q) ||
                (inc.station_label || '').toLowerCase().includes(q) ||
                (inc.resolution_notes || '').toLowerCase().includes(q)
            )
          }
          setIncidents(filtered)
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [labId, statusFilter, severityFilter, searchFilter])

  const orderedRowIds = useMemo(
    () => incidents.map((inc: any, idx: number) => String(inc.id || `row-${idx}`)),
    [incidents]
  )

  const { computedIncidents, footnotes } = useMemo(() => {
    const notes: FootnoteEntry[] = []
    const visibleSet = new Set(studio.visibleColumnIds)
    let activeCounter = 0

    const processed = incidents.map((inc: any, idx: number) => {
      const rowKey = String(inc.id || `row-${idx}`)
      const isExcluded = studio.isRowExcluded(rowKey)
      if (!isExcluded) activeCounter++

      const dateStr = inc.created_at ? new Date(inc.created_at).toISOString().split('T')[0] : 'N/A'
      const rowId = `Row #${activeCounter || idx + 1} (${dateStr} | ${inc.lab_name || inc.lab_id})`

      const rawDesc = inc.description || ''
      let descDisplay = rawDesc
      let descFootnoteIdx: number | null = null
      if (!isExcluded && visibleSet.has('title_description') && rawDesc.trim().length > 0) {
        const maxDesc = studio.getEffectiveMaxChars('title_description', 65)
        const res = truncateAtWordBoundary(rawDesc, maxDesc)
        if (res.truncated) {
          const fnIdx = notes.length + 1
          descFootnoteIdx = fnIdx
          notes.push({
            index: fnIdx,
            rowIdentifier: rowId,
            fieldName: 'Issue Details',
            fullText: rawDesc.trim(),
          })
          descDisplay = res.text
        }
      }

      const rawRes =
        inc.resolution_notes ||
        (inc.status === 'resolved'
          ? 'Verified resolved and cleared for practical duty.'
          : 'Pending technical action')
      let resDisplay = rawRes
      let resFootnoteIdx: number | null = null
      if (!isExcluded && visibleSet.has('resolution_notes') && rawRes.trim().length > 0) {
        const maxRes = studio.getEffectiveMaxChars('resolution_notes', 60)
        const res = truncateAtWordBoundary(rawRes, maxRes)
        if (res.truncated) {
          const fnIdx = notes.length + 1
          resFootnoteIdx = fnIdx
          notes.push({
            index: fnIdx,
            rowIdentifier: rowId,
            fieldName: 'Resolution / Action Notes',
            fullText: rawRes.trim(),
          })
          resDisplay = res.text
        }
      }

      return {
        ...inc,
        _rowKey: rowKey,
        _isExcluded: isExcluded,
        _descDisplay: descDisplay,
        _descFootnoteIdx: descFootnoteIdx,
        _resDisplay: resDisplay,
        _resFootnoteIdx: resFootnoteIdx,
      }
    })

    return { computedIncidents: processed, footnotes: notes }
  }, [incidents, studio])

  const activeIncidents = useMemo(
    () => computedIncidents.filter((inc: any) => !inc._isExcluded),
    [computedIncidents]
  )

  const displayedIncidents = useMemo(
    () =>
      studio.hideExcludedOnScreen
        ? computedIncidents.filter((inc: any) => !inc._isExcluded)
        : computedIncidents,
    [computedIncidents, studio.hideExcludedOnScreen]
  )

  const metrics = useMemo(() => {
    const total = activeIncidents.length
    const open = activeIncidents.filter((i: any) => i.status === 'open').length
    const inProgress = activeIncidents.filter((i: any) => i.status === 'in_progress').length
    const resolved = activeIncidents.filter((i: any) => i.status === 'resolved').length
    const critical = activeIncidents.filter(
      (i: any) => i.severity === 'critical' || i.severity === 'high'
    ).length
    return { total, open, inProgress, resolved, critical }
  }, [activeIncidents])

  const labDisplayName =
    labId === 'all'
      ? 'All Laboratories (Consolidated)'
      : labs.find((lab) => lab.id === labId)?.name || labId

  const alignClass = (colId: string, fallback: 'left' | 'center' | 'right' = 'left') => {
    const a = studio.columnAlignments[colId] ?? fallback
    return a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
  }

  return (
    <PrintLayout
      icon={AlertTriangle}
      title="Official Laboratory Incident & Maintenance Register"
      subtitle="A4 landscape register for hardware faults, network issues, and technician follow-up."
      backHref="/incidents"
      backLabel="Back to Incidents"
      printButtonLabel="Print Incident Register (A4)"
      printButtonColorClass="bg-rose-600 hover:bg-rose-700"
      densityMode={densityMode}
      onDensityModeChange={setDensityMode}
      studio={studio}
      headerFacilityName={labDisplayName}
      headerAcademicYear={INSTITUTION_CONFIG.academicYear}
      documentTitleBadge="OFFICIAL LABORATORY INCIDENT & MAINTENANCE REGISTER"
      signatureTier="3-tier"
      footerNote="Certified Hardware & Lab Incident Register"
      footnotes={footnotes}
      metadataGrid={
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-sans print:grid-cols-5 print:gap-2 print:p-1.5 print:bg-transparent print:border-y print:border-zinc-800 print:rounded-none print:text-[7.5pt]">
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt]">Total Logged</span>
            <strong className="text-zinc-900 font-mono text-sm print:text-[8.5pt]">{metrics.total} Incidents</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt]">Open / Pending</span>
            <strong className="text-rose-700 font-mono text-sm print:text-[8.5pt]">{metrics.open}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt]">In Progress</span>
            <strong className="text-amber-700 font-mono text-sm print:text-[8.5pt]">{metrics.inProgress}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt]">Resolved / Cleared</span>
            <strong className="text-emerald-700 font-mono text-sm print:text-[8.5pt]">{metrics.resolved}</strong>
          </div>
          <div>
            <span className="text-zinc-500 block font-mono text-[9.5px] uppercase print:text-[6.5pt]">High / Critical</span>
            <strong className="text-zinc-900 font-mono text-sm print:text-[8.5pt]">{metrics.critical}</strong>
          </div>
        </div>
      }
    >
      <div className="border border-zinc-900 rounded-md overflow-visible mb-6 print:border-0 print:m-0 print:rounded-none print:overflow-visible print-dense-table">
        <table ref={tableRef} className="w-full table-fixed text-left border-collapse text-xs print:text-[8.5pt]">
          <thead className="print:table-header-group">
            <tr className="bg-zinc-100 border-b border-zinc-900 text-zinc-900 uppercase font-mono font-bold text-[10.5px] print:text-[8pt] print:bg-zinc-200/90 print:border-b print:border-zinc-800 print:h-6">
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
            {loading ? (
              <tr>
                <td colSpan={Math.max(1, studio.visibleColumns.length)} className="overflow-hidden py-8 text-center text-zinc-500 font-mono italic">
                  Loading laboratory incident register...
                </td>
              </tr>
            ) : displayedIncidents.length === 0 ? (
              <tr>
                <td colSpan={Math.max(1, studio.visibleColumns.length)} className="overflow-hidden py-8 text-center text-zinc-500 font-mono italic">
                  Zero hardware/software incidents recorded matching this filter.
                </td>
              </tr>
            ) : (
              displayedIncidents.map((inc: any) => {
                const dateStr = inc.created_at ? new Date(inc.created_at).toISOString().split('T')[0] : 'N/A'
                const sev = (inc.severity || 'medium').toUpperCase()
                const stat = (inc.status || 'open').replace('_', ' ').toUpperCase()

                return (
                  <tr
                    key={inc._rowKey}
                    className={`group break-inside-avoid print:break-inside-avoid print:leading-[1.15] transition-colors ${
                      inc._isExcluded
                        ? 'print:hidden opacity-45 bg-rose-50/40 line-through decoration-rose-400'
                        : 'hover:bg-zinc-50/70'
                    }`}
                  >
                    {studio.visibleColumns.map((col, cIdx) => {
                      const isFirst = cIdx === 0
                      const isLast = cIdx === studio.visibleColumns.length - 1
                      const borderCls = isLast ? '' : 'border-r border-zinc-300 print:border-zinc-300'
                      const cellOverflow = isFirst ? 'relative overflow-visible' : 'overflow-hidden'
                      const rowToggle = isFirst ? (
                        <StudioRowToggleButton
                          studio={studio}
                          rowId={inc._rowKey}
                          orderedRowIds={orderedRowIds}
                          isExcluded={inc._isExcluded}
                        />
                      ) : null

                      if (col.id === 'reported_at') {
                        const miti = dateStr !== 'N/A' ? formatToNepaliMiti(dateStr) : null
                        return (
                          <td
                            key={col.id}
                            className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} font-mono font-medium align-top whitespace-nowrap ${alignClass(col.id)}`}
                          >
                            {rowToggle}
                            {miti ? (
                              <div className="flex flex-col">
                                <span className="font-bold print:text-[8pt] text-zinc-900 font-heading">
                                  {miti.bsFormattedNp}
                                </span>
                                <span className="text-[9px] print:text-[6.5pt] text-zinc-500 font-mono">
                                  {miti.adDateStr}
                                </span>
                              </div>
                            ) : (
                              dateStr
                            )}
                          </td>
                        )
                      }

                      if (col.id === 'lab_name') {
                        return (
                          <td
                            key={col.id}
                            className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top font-semibold text-zinc-900 uppercase text-[10.5px] print:text-[7.5pt] break-words ${alignClass(col.id)}`}
                          >
                            {rowToggle}
                            <span>{inc.lab_name || inc.lab_id || 'Lab'}</span>
                          </td>
                        )
                      }

                      if (col.id === 'station_name') {
                        return (
                          <td
                            key={col.id}
                            className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top font-mono font-bold text-zinc-900 text-[10.5px] print:text-[7.5pt] break-words ${alignClass(col.id)}`}
                          >
                            {rowToggle}
                            <span>{inc.station_label || 'General'}</span>
                          </td>
                        )
                      }

                      if (col.id === 'title_description') {
                        return (
                          <td
                            key={col.id}
                            className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top break-words ${alignClass(col.id)}`}
                          >
                            {rowToggle}
                            <div>
                              <div className="font-bold text-zinc-950 text-[11px] print:text-[8pt]">
                                {inc.title || 'Hardware / System Fault'}
                              </div>
                              {inc._descDisplay && (
                                <div className="text-[10.5px] print:text-[7.5pt] text-zinc-700 mt-0.5 leading-snug">
                                  {inc._descDisplay}
                                  {inc._descFootnoteIdx && (
                                    <sup className="font-mono font-bold text-indigo-700 print:text-zinc-950 ml-0.5">
                                      [{inc._descFootnoteIdx}]
                                    </sup>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        )
                      }

                      if (col.id === 'severity') {
                        return (
                          <td
                            key={col.id}
                            className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top whitespace-nowrap ${alignClass(col.id, 'center')}`}
                          >
                            {rowToggle}
                            <span
                              className={`font-mono font-bold uppercase text-[9px] print:text-[7pt] px-1.5 py-0.5 rounded border ${
                                sev === 'CRITICAL' || sev === 'HIGH'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : sev === 'MEDIUM'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-zinc-100 text-zinc-700 border-zinc-300'
                              }`}
                            >
                              {sev}
                            </span>
                          </td>
                        )
                      }

                      if (col.id === 'status') {
                        return (
                          <td
                            key={col.id}
                            className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 ${borderCls} align-top whitespace-nowrap ${alignClass(col.id, 'center')}`}
                          >
                            {rowToggle}
                            <span
                              className={`font-mono font-bold uppercase text-[9px] print:text-[7pt] px-1.5 py-0.5 rounded border ${
                                inc.status === 'resolved'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : inc.status === 'in_progress'
                                  ? 'bg-sky-50 text-sky-800 border-sky-300'
                                  : 'bg-rose-50 text-rose-800 border-rose-300'
                              }`}
                            >
                              {stat}
                            </span>
                          </td>
                        )
                      }

                      return (
                        <td
                          key={col.id}
                          className={`${cellOverflow} py-2 px-2 print:py-0.5 print:px-1 align-top text-[10.5px] print:text-[7.5pt] text-zinc-800 break-words ${alignClass(col.id)}`}
                        >
                          {rowToggle}
                          {inc._resDisplay}
                          {inc._resFootnoteIdx && (
                            <sup className="font-mono font-bold text-indigo-700 print:text-zinc-950 ml-0.5">
                              [{inc._resFootnoteIdx}]
                            </sup>
                          )}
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
