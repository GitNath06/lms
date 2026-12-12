'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { ClipboardCheck } from 'lucide-react'
import PrintLayout from '@/components/print/print-layout'
import PrintFilterControls from './print-filter-controls'
import { PracticalLogRecord } from '@/hooks/use-logs-state'
import { formatToNepaliMiti } from '@/lib/nepali-date'
import { usePrintStudio, StudioColumnDefinition } from '@/hooks/use-print-studio'
import { StudioHeaderCell, StudioRowToggleButton } from '@/components/print/studio-table-primitives'

export interface PracticalLogItem {
  id: string
  period_label: string
  batch_group: string
  subject_name: string
  practical_title?: string | null
  topic_learned?: string | null
  profiles?: { full_name?: string } | null
  present_students: number
  total_students: number
  status?: string | null
  skip_reason?: string | null
  remarks?: string | null
  lab_id?: string | null
  date?: string | null
}

interface DailyLogSheetViewProps {
  initialLogs: PracticalLogItem[]
  labs: Array<{ id: string; name: string; type: string }>
  date: string
  labId: string
  labDisplayName: string
}

const STORAGE_KEY = 'lab_practical_logs_v1'

const DAILY_LOG_COLUMNS: StudioColumnDefinition[] = [
  { id: 'period', label: 'Period / Slot', widthPercent: 13, minWidthPercent: 8 },
  { id: 'batch', label: 'Batch / Grade', widthPercent: 13, minWidthPercent: 8 },
  { id: 'subject', label: 'Subject & Experiment Title', widthPercent: 30, minWidthPercent: 16 },
  { id: 'teacher', label: 'Faculty In-Charge', widthPercent: 15, minWidthPercent: 9 },
  { id: 'attendance', label: 'Attendance', widthPercent: 11, minWidthPercent: 7, defaultAlign: 'center' },
  { id: 'remarks', label: 'Remarks / Status', widthPercent: 18, minWidthPercent: 10 },
]

export default function DailyLogSheetView({
  initialLogs,
  labs,
  date,
  labId,
  labDisplayName,
}: DailyLogSheetViewProps) {
  const [logs, setLogs] = useState<PracticalLogItem[]>(initialLogs)
  const tableRef = useRef<HTMLTableElement | null>(null)

  const studio = usePrintStudio({
    storageKey: 'lmr_print_studio_daily_log_v2',
    columns: DAILY_LOG_COLUMNS,
  })

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed: PracticalLogRecord[] = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          const localMatching = parsed.filter((l) => {
            const matchesDate = l.date === date
            const matchesLab =
              labId === 'all' ||
              l.lab?.toLowerCase().includes(labId) ||
              l.sessionId?.toLowerCase().includes(labId)
            return matchesDate && matchesLab
          })

          if (localMatching.length > 0) {
            const mappedLocal: PracticalLogItem[] = localMatching.map((l) => ({
              id: l.id,
              period_label: l.timeSlot,
              batch_group: l.grade,
              subject_name: l.subjectTitle?.toLowerCase().startsWith(l.subjectCode.toLowerCase())
                ? l.subjectTitle
                : `${l.subjectCode} - ${l.subjectTitle}`,
              practical_title: l.topicLearned,
              topic_learned: l.topicLearned,
              profiles: { full_name: l.teacher },
              present_students: l.presentStudents,
              total_students: l.totalStudents,
              status: l.status,
              skip_reason: l.skipReason,
              remarks: l.remarks,
              lab_id: l.lab,
              date: l.date,
            }))

            const mapById = new Map<string, PracticalLogItem>()
            initialLogs.forEach((item) => mapById.set(item.id, item))
            mappedLocal.forEach((item) => {
              mapById.set(item.id, item)
            })

            setLogs(Array.from(mapById.values()))
          }
        }
      }
    } catch {}
  }, [initialLogs, date, labId])

  const orderedRowIds = useMemo(
    () => logs.map((l, idx) => String(l.id || `daily-${idx}`)),
    [logs]
  )

  const activeLogs = useMemo(
    () => logs.filter((l, idx) => !studio.isRowExcluded(String(l.id || `daily-${idx}`))),
    [logs, studio]
  )

  const displayedLogs = useMemo(
    () =>
      logs
        .map((l, idx) => ({
          ...l,
          _rowKey: String(l.id || `daily-${idx}`),
          _isExcluded: studio.isRowExcluded(String(l.id || `daily-${idx}`)),
        }))
        .filter((l) => !studio.hideExcludedOnScreen || !l._isExcluded),
    [logs, studio]
  )

  const totalSessions = activeLogs.length
  const conductedSessions = activeLogs.filter((l) => l.status !== 'skipped').length
  const totalStudents = activeLogs.reduce((acc, curr) => acc + (curr.present_students || 0), 0)
  const mitiInfo = formatToNepaliMiti(date)
  const formattedDateDisplay = mitiInfo ? `${mitiInfo.bsDateStr} B.S. (${date})` : date

  const alignClass = (colId: string, fallback: 'left' | 'center' | 'right' = 'left') => {
    const a = studio.columnAlignments[colId] ?? fallback
    return a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
  }

  return (
    <PrintLayout
      icon={ClipboardCheck}
      title="Official Daily Practical Log Sheet"
      subtitle="Daily laboratory session verification, attendance tally, and handover inspection register."
      backHref="/records"
      backLabel="Back to Records"
      documentTitleBadge="DAILY PRACTICAL EXPERIMENT RECORD & ATTENDANCE SHEET"
      headerAcademicYear={mitiInfo ? `${mitiInfo.bsYear} B.S.` : undefined}
      signatureTier="2-tier"
      defaultOrientation="landscape"
      fontSerif={true}
      studio={studio}
      footerNote="Certified Daily Laboratory Handover Copy"
      subHeaderBanner={
        <div className="space-y-3">
          <div className="print:hidden flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
            <span className="text-[11px] font-sans font-semibold text-zinc-600">
              Filter Daily Handover Sheet:
            </span>
            <PrintFilterControls labs={labs} currentDate={date} currentLabId={labId} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-zinc-50 border border-zinc-300 text-xs font-sans">
            <div>
              <span className="text-zinc-500 block font-mono text-[9.5px] uppercase">Record Date (????)</span>
              <strong className="text-zinc-950 font-mono">{formattedDateDisplay}</strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-mono text-[9.5px] uppercase">Target Facility</span>
              <strong className="text-zinc-950">{labDisplayName}</strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-mono text-[9.5px] uppercase">Conducted Sessions</span>
              <strong className="text-zinc-950 font-mono">
                {conductedSessions} / {totalSessions} Slots
              </strong>
            </div>
            <div>
              <span className="text-zinc-500 block font-mono text-[9.5px] uppercase">Students Attended</span>
              <strong className="text-zinc-950 font-mono">{totalStudents} Students</strong>
            </div>
          </div>
        </div>
      }
    >
      <div className="print-dense-table border border-zinc-900 rounded-sm overflow-visible">
        <table ref={tableRef} className="w-full table-fixed text-left border-collapse text-xs font-sans">
          <thead>
            <tr className="bg-zinc-100 border-b-2 border-zinc-900 text-zinc-950 uppercase font-mono font-bold text-[10px]">
              {studio.visibleColumns.map((col, idx) => (
                <StudioHeaderCell
                  key={col.id}
                  studio={studio}
                  col={col}
                  isFirst={idx === 0}
                  isLast={idx === studio.visibleColumns.length - 1}
                  tableRef={tableRef}
                  className="py-2 px-2.5 border-r last:border-r-0 border-zinc-400"
                />
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-300">
            {displayedLogs.length === 0 ? (
              <tr>
                <td colSpan={Math.max(1, studio.visibleColumns.length)} className="overflow-hidden py-8 text-center text-zinc-500 font-mono italic">
                  No practical session logs recorded for this selected date and laboratory.
                </td>
              </tr>
            ) : (
              displayedLogs.map((log) => {
                const isSkipped = log.status === 'skipped'
                const turnout =
                  log.total_students > 0
                    ? Math.round((log.present_students / log.total_students) * 100)
                    : 0

                return (
                  <tr
                    key={log._rowKey}
                    className={`group break-inside-avoid transition-colors ${
                      log._isExcluded
                        ? 'print:hidden opacity-45 bg-rose-50/40 line-through decoration-rose-400'
                        : 'hover:bg-zinc-50/60'
                    }`}
                  >
                    {studio.visibleColumns.map((col, cIdx) => {
                      const isFirst = cIdx === 0
                      const isLast = cIdx === studio.visibleColumns.length - 1
                      const borderCls = isLast ? '' : 'border-r border-zinc-300'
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

                      if (col.id === 'period') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 ${borderCls} font-mono font-medium align-top break-words ${alignClass(col.id)}`}>
                            {wrapFirst(log.period_label)}
                          </td>
                        )
                      }
                      if (col.id === 'batch') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 ${borderCls} align-top font-semibold text-zinc-950 break-words ${alignClass(col.id)}`}>
                            {wrapFirst(log.batch_group)}
                          </td>
                        )
                      }
                      if (col.id === 'subject') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 ${borderCls} align-top break-words ${alignClass(col.id)}`}>
                            {wrapFirst(
                              <>
                                <div className="font-bold text-zinc-950">{log.subject_name}</div>
                                <div className="text-[11px] text-zinc-700 mt-0.5">
                                  {log.practical_title || log.topic_learned || 'Practical Experiment'}
                                </div>
                              </>
                            )}
                          </td>
                        )
                      }
                      if (col.id === 'teacher') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 ${borderCls} align-top font-medium text-zinc-900 break-words ${alignClass(col.id)}`}>
                            {wrapFirst(log.profiles?.full_name || 'Assigned Faculty')}
                          </td>
                        )
                      }
                      if (col.id === 'attendance') {
                        return (
                          <td key={col.id} className={`${isFirst ? 'relative overflow-visible' : 'overflow-hidden'} py-2 px-2.5 ${borderCls} font-mono align-top ${alignClass(col.id, 'center')}`}>
                            {isSkipped ? (
                              <span className="text-amber-800 font-bold uppercase text-[10px]">Skipped</span>
                            ) : (
                              <div>
                                <span className="font-bold">{log.present_students}</span>
                                <span className="text-zinc-500"> / {log.total_students}</span>
                                <div className="text-[10px] text-zinc-600 font-mono">{turnout}%</div>
                              </div>
                            )}
                          </td>
                        )
                      }
                      return (
                        <td key={col.id} className={`overflow-hidden py-2 px-2.5 align-top text-[11px] text-zinc-800 break-words ${alignClass(col.id)}`}>
                          {isSkipped ? (
                            <span className="text-amber-900 italic font-medium">
                              {log.skip_reason || 'Class rescheduled / postponed'}
                            </span>
                          ) : (
                            log.remarks || 'Completed as scheduled. Equipment verified in good condition.'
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
