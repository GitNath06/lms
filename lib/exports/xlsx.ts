import ExcelJS from 'exceljs'
import type {
  PracticalGroupedSection,
  IncidentRecordItem,
  IncidentSummaryMetrics,
  MaintenanceRecordItem,
  MaintenanceSummaryMetrics,
} from '@/types/records'
import type { StudentComplianceReport } from '@/lib/types/institutional-reports'
import { INSTITUTION_CONFIG } from '../institution'
import {
  formatClassCode,
  cleanSubjectCode,
  cleanPracticalTitle,
  formatFacilityShortCode,
} from '@/lib/report-spec/practical-spec'
import { formatToNepaliMiti } from '@/lib/nepali-date'

interface PracticalMeta {
  labName?: string
  dateRange?: string
  groupByLabel?: string
  academicYear?: string
  traceabilityNote?: string
  visibleColumns?: string[]
}

interface IncidentMeta {
  labName?: string
  dateRange?: string
  traceabilityNote?: string
  visibleColumns?: string[]
}

function getColumnLetter(colIndex: number): string {
  let letter = ''
  let temp = colIndex
  while (temp > 0) {
    const rem = (temp - 1) % 26
    letter = String.fromCharCode(65 + rem) + letter
    temp = Math.floor((temp - 1) / 26)
  }
  return letter || 'A'
}

/**
 * Prevents spreadsheet formula/DDE injection when user strings begin with =, +, -, @
 */
function sanitizeExcelCellValue(val: any): any {
  if (typeof val !== 'string') return val
  const trimmed = val.trimStart()
  if (/^[=+@-]/.test(trimmed) && !/^[-+]?\d+(\.\d+)?%?$/.test(trimmed)) {
    return `'${val}`
  }
  return val
}

/**
 * Calculates wrapped row height in points based on measured column widths
 */
function computeWrappedRowHeight(values: any[], widths: number[], minHeight = 20): number {
  let maxLines = 1
  values.forEach((val, idx) => {
    if (val === null || val === undefined) return
    const str = String(val)
    const effectiveWidth = Math.max(8, (widths[idx] || 14) - 2.5)
    const lines = str
      .split(/\r?\n/)
      .reduce((sum, segment) => sum + Math.max(1, Math.ceil(segment.length / effectiveWidth)), 0)
    if (lines > maxLines) maxLines = lines
  })
  return Math.min(96, Math.max(minHeight, maxLines * 13 + 7))
}

/**
 * Applies content-measured column widths clamped between minWidth and maxWidth
 * so Excel fitToWidth=1 prints crisply without horizontal bloat.
 */
function applySmartColumnWidths(
  sheet: ExcelJS.Worksheet,
  headers: string[],
  rows: any[][],
  bounds: Array<{ min: number; max: number }>
): number[] {
  const computed: number[] = headers.map((h, idx) => {
    const b = bounds[idx] || { min: 10, max: 28 }
    let longestToken = h.length + 3
    for (const r of rows) {
      const cell = r[idx]
      if (cell === null || cell === undefined) continue
      const str = String(cell)
      const lineMax = str.split(/\r?\n/).reduce((m, line) => Math.max(m, line.length + 2), 0)
      if (lineMax > longestToken) longestToken = lineMax
    }
    const width = Math.max(b.min, Math.min(b.max, longestToken))
    sheet.getColumn(idx + 1).width = width
    return width
  })
  return computed
}

function configureA4LandscapeSheet(
  sheet: ExcelJS.Worksheet,
  headerRowNumber: number,
  lastColLetter: string
) {
  sheet.views = [{ state: 'frozen', ySplit: headerRowNumber }]
  sheet.autoFilter = `A${headerRowNumber}:${lastColLetter}${headerRowNumber}`
  sheet.pageSetup = {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `1:${headerRowNumber}`,
    margins: {
      left: 0.3,
      right: 0.3,
      top: 0.4,
      bottom: 0.45,
      header: 0.2,
      footer: 0.2,
    },
  }
  sheet.headerFooter = {
    oddFooter: `&L&8${INSTITUTION_CONFIG.systemTitle} — Certified Institutional Record&R&8Page &P of &N`,
  }
}

function appendMergedSignatures(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  totalCols: number,
  blocks: Array<{ title: string; subtitle: string }>
) {
  const spans: Array<[number, number]> =
    blocks.length === 3
      ? [
          [1, Math.max(1, Math.floor(totalCols / 3))],
          [Math.max(2, Math.floor(totalCols / 3) + 1), Math.max(2, Math.floor((totalCols * 2) / 3))],
          [Math.max(3, Math.floor((totalCols * 2) / 3) + 1), totalCols],
        ]
      : [
          [1, Math.max(1, Math.min(3, Math.floor(totalCols / 2)))],
          [Math.max(2, totalCols - Math.min(2, Math.floor(totalCols / 2))), totalCols],
        ]

  blocks.forEach((blk, idx) => {
    const [cStart, cEnd] = spans[idx] || [1, totalCols]
    const colStartLetter = getColumnLetter(cStart)
    const colEndLetter = getColumnLetter(cEnd)

    if (cEnd > cStart) {
      sheet.mergeCells(`${colStartLetter}${startRow}:${colEndLetter}${startRow}`)
      sheet.mergeCells(`${colStartLetter}${startRow + 1}:${colEndLetter}${startRow + 1}`)
    }

    const titleCell = sheet.getCell(`${colStartLetter}${startRow}`)
    titleCell.value = blk.title.toUpperCase()
    titleCell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF0F172A' } }
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' }
    titleCell.border = { top: { style: 'medium', color: { argb: 'FF0F172A' } } }

    const subCell = sheet.getCell(`${colStartLetter}${startRow + 1}`)
    subCell.value = blk.subtitle
    subCell.font = { name: 'Arial', size: 8, italic: true, color: { argb: 'FF475569' } }
    subCell.alignment = { horizontal: 'center', vertical: 'middle' }
  })

  sheet.getRow(startRow).height = 20
  sheet.getRow(startRow + 1).height = 16
}

interface PracticalXlsxCol {
  id: string
  header: string
  minWidth: number
  maxWidth: number
  align: 'left' | 'center' | 'right'
  isStatus?: boolean
  getValue: (r: any) => any
}

const ALL_PRACTICAL_XLSX_COLS: PracticalXlsxCol[] = [
  {
    id: 'date',
    header: 'Date (मिति)',
    minWidth: 16,
    maxWidth: 21,
    align: 'center',
    getValue: (r) => {
      const miti = formatToNepaliMiti(r.date)
      return miti ? `${miti.bsDateStr} B.S. (${miti.adDateStr})` : r.date
    },
  },
  {
    id: 'period',
    header: 'Period',
    minWidth: 10,
    maxWidth: 14,
    align: 'center',
    getValue: (r) => (r.period_label ? r.period_label.replace(/\s*\([^)]*\)/, '') : '—'),
  },
  {
    id: 'facility',
    header: 'Facility',
    minWidth: 10,
    maxWidth: 15,
    align: 'center',
    getValue: (r) => formatFacilityShortCode(r.labs?.name || r.lab_id),
  },
  {
    id: 'class_batch',
    header: 'Class',
    minWidth: 10,
    maxWidth: 14,
    align: 'center',
    getValue: (r) => formatClassCode(r.batch_group),
  },
  {
    id: 'subject',
    header: 'Subject',
    minWidth: 11,
    maxWidth: 16,
    align: 'left',
    getValue: (r) => cleanSubjectCode(r.subject_code, r.subject_name),
  },
  {
    id: 'experiment',
    header: 'Practicals',
    minWidth: 22,
    maxWidth: 32,
    align: 'left',
    getValue: (r) => cleanPracticalTitle(r.practical_title),
  },
  {
    id: 'teacher',
    header: 'Subject Teacher',
    minWidth: 16,
    maxWidth: 22,
    align: 'left',
    getValue: (r) => r.profiles?.full_name || 'Assigned Subject Teacher',
  },
  {
    id: 'attendance',
    header: 'Attendance',
    minWidth: 13,
    maxWidth: 17,
    align: 'center',
    getValue: (r) => {
      const attPct = r.total_students > 0 ? (r.present_students / r.total_students) * 100 : 0
      return r.status === 'skipped' ? 'N/A' : `${r.present_students}/${r.total_students} (${attPct.toFixed(1)}%)`
    },
  },
  {
    id: 'status',
    header: 'Status',
    minWidth: 11,
    maxWidth: 14,
    align: 'center',
    isStatus: true,
    getValue: (r) => (r.status === 'skipped' ? 'SKIPPED' : 'CONDUCTED'),
  },
  {
    id: 'remarks',
    header: 'Remark',
    minWidth: 20,
    maxWidth: 30,
    align: 'left',
    getValue: (r) =>
      r.status === 'skipped'
        ? r.skip_reason || 'Postponed / Holiday'
        : r.remarks || 'Standard practical routine executed.',
  },
]

/**
 * 1. Practical Experiment & Attendance Register (.xlsx)
 */
export async function generatePracticalRecordsXlsxBuffer(
  sections: PracticalGroupedSection[],
  meta?: PracticalMeta
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = INSTITUTION_CONFIG.name
  workbook.lastModifiedBy = 'LabSync LIMS'
  workbook.created = new Date()
  workbook.modified = new Date()

  const sheet = workbook.addWorksheet('Practical Records')

  const visibleSet =
    meta?.visibleColumns && meta.visibleColumns.length > 0 ? new Set(meta.visibleColumns) : null
  const activeCols = visibleSet
    ? ALL_PRACTICAL_XLSX_COLS.filter((c) => visibleSet.has(c.id))
    : ALL_PRACTICAL_XLSX_COLS
  const resolvedCols = activeCols.length > 0 ? activeCols : ALL_PRACTICAL_XLSX_COLS
  const lastCol = getColumnLetter(resolvedCols.length)

  // Compact 3-Row Institutional Letterhead
  sheet.mergeCells(`A1:${lastCol}1`)
  const r1 = sheet.getCell('A1')
  r1.value = `${INSTITUTION_CONFIG.name.toUpperCase()} — ${INSTITUTION_CONFIG.department}`
  r1.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } }
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } }
  r1.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(1).height = 24

  sheet.mergeCells(`A2:${lastCol}2`)
  const r2 = sheet.getCell('A2')
  r2.value = `OFFICIAL PRACTICAL EXPERIMENT RECORD & ATTENDANCE AUDIT SHEET (Academic Year: ${meta?.academicYear || INSTITUTION_CONFIG.academicYear})`
  r2.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0F172A' } }
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
  r2.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(2).height = 19

  sheet.mergeCells(`A3:${lastCol}3`)
  const r3 = sheet.getCell('A3')
  r3.value = `Facility: ${meta?.labName || 'All Laboratories'}  |  Date Range: ${meta?.dateRange || 'All Time'}  |  Grouping: ${meta?.groupByLabel || 'None'}  |  Exported: ${new Date().toISOString().split('T')[0]}`
  r3.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF475569' } }
  r3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
  r3.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(3).height = 17

  let currentRowIndex = 4

  if (meta?.traceabilityNote) {
    sheet.mergeCells(`A${currentRowIndex}:${lastCol}${currentRowIndex}`)
    const rTrace = sheet.getCell(`A${currentRowIndex}`)
    rTrace.value = `Audit Traceability: ${meta.traceabilityNote}`
    rTrace.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF4338CA' } }
    rTrace.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } }
    rTrace.alignment = { vertical: 'middle', horizontal: 'center' }
    sheet.getRow(currentRowIndex).height = 17
    currentRowIndex++
  }

  const headerRowNum = currentRowIndex
  const headerRow = sheet.getRow(headerRowNum)
  headerRow.values = resolvedCols.map((c) => c.header)
  headerRow.height = 24
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F172A' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    }
  })
  currentRowIndex++

  // Measure column widths from actual dataset
  const allSampleRows: any[][] = []
  for (const sec of sections) {
    for (const rec of sec.records) {
      allSampleRows.push(resolvedCols.map((col) => sanitizeExcelCellValue(col.getValue(rec))))
    }
  }
  const colWidths = applySmartColumnWidths(
    sheet,
    resolvedCols.map((c) => c.header),
    allSampleRows,
    resolvedCols.map((c) => ({ min: c.minWidth, max: c.maxWidth }))
  )

  for (const section of sections) {
    if (section.groupKey !== 'all') {
      sheet.mergeCells(`A${currentRowIndex}:${lastCol}${currentRowIndex}`)
      const groupCell = sheet.getCell(`A${currentRowIndex}`)
      groupCell.value = `SECTION: ${section.groupTitle.toUpperCase()}`
      groupCell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF1E293B' } }
      groupCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }
      groupCell.alignment = { vertical: 'middle', indent: 1 }
      sheet.getRow(currentRowIndex).height = 20
      currentRowIndex++
    }

    for (const record of section.records) {
      const row = sheet.getRow(currentRowIndex)
      const isSkipped = record.status === 'skipped'
      const rowVals = resolvedCols.map((col) => sanitizeExcelCellValue(col.getValue(record)))
      row.values = rowVals
      row.height = computeWrappedRowHeight(rowVals, colWidths, 20)

      row.eachCell((cell, colNumber) => {
        const colDef = resolvedCols[colNumber - 1]
        cell.font = { name: 'Arial', size: 9, color: { argb: 'FF0F172A' } }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        }
        cell.alignment = { vertical: 'middle', horizontal: colDef.align, wrapText: true }

        if (colDef.isStatus) {
          if (isSkipped) {
            cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB45309' } }
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }
          } else {
            cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF047857' } }
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }
          }
        }
      })
      currentRowIndex++
    }

    if (section.groupKey !== 'all') {
      const subtotalRow = sheet.getRow(currentRowIndex)
      sheet.mergeCells(`A${currentRowIndex}:${lastCol}${currentRowIndex}`)
      const subLabel = sheet.getCell(`A${currentRowIndex}`)
      subLabel.value = `SUBTOTAL [${section.groupTitle}]: ${section.subtotal.totalSessions} Sessions (${section.subtotal.conductedSessions} Conducted, ${section.subtotal.skippedSessions} Skipped) | Attendance: ${section.subtotal.totalPresent}/${section.subtotal.totalEnrolled} (${section.subtotal.averageAttendancePct.toFixed(1)}%)`
      subLabel.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF1E293B' } }
      subLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
      subLabel.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
      subtotalRow.height = 20
      currentRowIndex++
    }
  }

  configureA4LandscapeSheet(sheet, headerRowNum, lastCol)
  appendMergedSignatures(sheet, currentRowIndex + 2, resolvedCols.length, [
    { title: INSTITUTION_CONFIG.signatures.left.title, subtitle: 'Technical Verification & Attendance Audit' },
    { title: INSTITUTION_CONFIG.signatures.right.title, subtitle: 'Academic Oversight & Curricular Verification' },
  ])

  return (await workbook.xlsx.writeBuffer()) as unknown as Buffer
}

interface IncidentXlsxCol {
  id: string
  header: string
  minWidth: number
  maxWidth: number
  align: 'left' | 'center' | 'right'
  isSeverity?: boolean
  isStatus?: boolean
  getValue: (r: IncidentRecordItem) => any
}

const ALL_INCIDENT_XLSX_COLS: IncidentXlsxCol[] = [
  {
    id: 'date_case',
    header: 'Date & Case #',
    minWidth: 18,
    maxWidth: 23,
    align: 'center',
    getValue: (inc) => {
      const rawDate = inc.date || inc.created_at?.split('T')[0]
      const miti = formatToNepaliMiti(rawDate)
      const datePart = miti ? `${miti.bsDateStr} B.S.` : rawDate
      const caseSuffix = `#${inc.id.slice(-6).toUpperCase()}`
      return `${datePart} (${caseSuffix})`
    },
  },
  {
    id: 'facility',
    header: 'Facility Room',
    minWidth: 14,
    maxWidth: 20,
    align: 'left',
    getValue: (inc) => inc.labs?.name || inc.lab_id || '—',
  },
  {
    id: 'equipment',
    header: 'Lab Equipment / Workstation',
    minWidth: 18,
    maxWidth: 25,
    align: 'left',
    getValue: (inc) =>
      `${inc.equipment_name || '—'}${inc.quantity && inc.quantity > 1 ? ` (${inc.quantity} units)` : ''}`,
  },
  {
    id: 'title_circ',
    header: 'Circumstances & Description',
    minWidth: 22,
    maxWidth: 32,
    align: 'left',
    getValue: (inc) => inc.title || '—',
  },
  {
    id: 'severity',
    header: 'Severity',
    minWidth: 12,
    maxWidth: 15,
    align: 'center',
    isSeverity: true,
    getValue: (inc) => (inc.severity || '').toUpperCase(),
  },
  {
    id: 'teacher_batch',
    header: 'Faculty & Class',
    minWidth: 16,
    maxWidth: 22,
    align: 'left',
    getValue: (inc) => `${inc.subject_teacher_name || inc.reported_by || '—'} [${formatClassCode(inc.batch_name)}]`,
  },
  {
    id: 'status',
    header: 'Status',
    minWidth: 13,
    maxWidth: 17,
    align: 'center',
    isStatus: true,
    getValue: (inc) => (inc.status || '').toUpperCase(),
  },
  {
    id: 'resolution',
    header: 'Action / Resolution Notes',
    minWidth: 22,
    maxWidth: 32,
    align: 'left',
    getValue: (inc) => inc.resolution_notes || 'Pending Triage / Inspection',
  },
]

/**
 * 2. Laboratory Equipment Damage & Safety Incident Register (.xlsx)
 */
export async function generateIncidentRecordsXlsxBuffer(
  incidents: IncidentRecordItem[],
  metrics?: IncidentSummaryMetrics,
  filtersMeta?: IncidentMeta
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = INSTITUTION_CONFIG.name
  workbook.lastModifiedBy = 'LabSync LIMS'

  const visibleSet =
    filtersMeta?.visibleColumns && filtersMeta.visibleColumns.length > 0
      ? new Set(filtersMeta.visibleColumns)
      : null
  const activeCols = visibleSet
    ? ALL_INCIDENT_XLSX_COLS.filter((c) => visibleSet.has(c.id))
    : ALL_INCIDENT_XLSX_COLS
  const resolvedCols = activeCols.length > 0 ? activeCols : ALL_INCIDENT_XLSX_COLS
  const lastCol = getColumnLetter(resolvedCols.length)

  const sheet = workbook.addWorksheet('Incident Register')

  sheet.mergeCells(`A1:${lastCol}1`)
  const r1 = sheet.getCell('A1')
  r1.value = `${INSTITUTION_CONFIG.name.toUpperCase()} — OFFICIAL EQUIPMENT DAMAGE & SAFETY INCIDENT REGISTER`
  r1.font = { name: 'Arial', size: 11.5, bold: true, color: { argb: 'FFFFFFFF' } }
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF991B1B' } }
  r1.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(1).height = 24

  sheet.mergeCells(`A2:${lastCol}2`)
  const r2 = sheet.getCell('A2')
  r2.value = `Facility: ${filtersMeta?.labName || 'All Facilities'}  |  Date Range: ${filtersMeta?.dateRange || 'All Time'}  |  Exported: ${new Date().toISOString().split('T')[0]}`
  r2.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF475569' } }
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
  r2.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(2).height = 17

  let currentRow = 3

  if (filtersMeta?.traceabilityNote) {
    sheet.mergeCells(`A${currentRow}:${lastCol}${currentRow}`)
    const rTrace = sheet.getCell(`A${currentRow}`)
    rTrace.value = `Audit Traceability: ${filtersMeta.traceabilityNote}`
    rTrace.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF991B1B' } }
    rTrace.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }
    rTrace.alignment = { vertical: 'middle', horizontal: 'center' }
    sheet.getRow(currentRow).height = 17
    currentRow++
  }

  if (metrics) {
    sheet.mergeCells(`A${currentRow}:${lastCol}${currentRow}`)
    const rMetrics = sheet.getCell(`A${currentRow}`)
    rMetrics.value = `Total: ${metrics.totalIncidents}  |  Open: ${metrics.openCount}  |  Resolved: ${metrics.resolvedCount}  |  Critical: ${metrics.criticalCount}  |  Moderate: ${metrics.moderateCount}  |  Minor: ${metrics.minorCount}  |  Avg Resolution: ${metrics.averageTimeToResolveLabel}`
    rMetrics.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF1E293B' } }
    rMetrics.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
    rMetrics.alignment = { vertical: 'middle', horizontal: 'center' }
    sheet.getRow(currentRow).height = 19
    currentRow++
  }

  const headerRowNum = currentRow
  const headerRow = sheet.getRow(headerRowNum)
  headerRow.values = resolvedCols.map((c) => c.header)
  headerRow.height = 24
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7F1D1D' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F172A' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF475569' } },
      right: { style: 'thin', color: { argb: 'FF475569' } },
    }
  })
  currentRow++

  const sampleRows = incidents.map((inc) =>
    resolvedCols.map((col) => sanitizeExcelCellValue(col.getValue(inc)))
  )
  const colWidths = applySmartColumnWidths(
    sheet,
    resolvedCols.map((c) => c.header),
    sampleRows,
    resolvedCols.map((c) => ({ min: c.minWidth, max: c.maxWidth }))
  )

  for (let i = 0; i < incidents.length; i++) {
    const inc = incidents[i]
    const rowVals = sampleRows[i]
    const row = sheet.getRow(currentRow)
    row.values = rowVals
    row.height = computeWrappedRowHeight(rowVals, colWidths, 20)

    row.eachCell((cell, colNumber) => {
      const colDef = resolvedCols[colNumber - 1]
      cell.font = { name: 'Arial', size: 9, color: { argb: 'FF0F172A' } }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      }
      cell.alignment = { vertical: 'middle', horizontal: colDef.align, wrapText: true }

      if (colDef.isSeverity) {
        if (inc.severity === 'major_critical') {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF991B1B' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }
        } else if (inc.severity === 'moderate') {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB45309' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }
        } else {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF0369A1' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } }
        }
      } else if (colDef.isStatus) {
        if (inc.status === 'resolved') {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF047857' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }
        } else if (inc.status === 'escalated_to_hod') {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF991B1B' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }
        }
      }
    })
    currentRow++
  }

  configureA4LandscapeSheet(sheet, headerRowNum, lastCol)
  appendMergedSignatures(sheet, currentRow + 2, resolvedCols.length, [
    { title: INSTITUTION_CONFIG.signatures.left.title, subtitle: 'Damage Assessment & Triage Verification' },
    { title: INSTITUTION_CONFIG.signatures.right.title, subtitle: 'Departmental Review & Replacement Endorsement' },
  ])

  return (await workbook.xlsx.writeBuffer()) as unknown as Buffer
}

/**
 * 3. Laboratory Preventive Maintenance & Servicing Audit Register (.xlsx)
 */
export async function generateMaintenanceRecordsXlsxBuffer(
  records: MaintenanceRecordItem[],
  metrics?: MaintenanceSummaryMetrics,
  filtersMeta?: { labName?: string; dateRange?: string }
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = INSTITUTION_CONFIG.name
  workbook.lastModifiedBy = 'LabSync LIMS'

  const sheet = workbook.addWorksheet('Maintenance Records')
  const lastCol = 'N'

  sheet.mergeCells('A1:N1')
  const r1 = sheet.getCell('A1')
  r1.value = `${INSTITUTION_CONFIG.name.toUpperCase()} — PREVENTIVE MAINTENANCE & SERVICING AUDIT REGISTER`
  r1.font = { name: 'Arial', size: 11.5, bold: true, color: { argb: 'FFFFFFFF' } }
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }
  r1.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(1).height = 24

  sheet.mergeCells('A2:N2')
  const r2 = sheet.getCell('A2')
  r2.value = `Facility: ${filtersMeta?.labName || 'All Facilities'}  |  Scope: ${filtersMeta?.dateRange || 'All Time'}  |  Exported: ${new Date().toISOString().split('T')[0]}`
  r2.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF475569' } }
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
  r2.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(2).height = 17

  let currentRow = 3

  if (metrics) {
    sheet.mergeCells(`A${currentRow}:C${currentRow}`)
    sheet.getCell(`A${currentRow}`).value = `Total Servicing Logs: ${metrics.totalLogs}`
    sheet.getCell(`A${currentRow}`).font = { name: 'Arial', bold: true, size: 9 }

    sheet.mergeCells(`D${currentRow}:F${currentRow}`)
    sheet.getCell(`D${currentRow}`).value = `Overdue Reminders: ${metrics.overdueCount}`
    sheet.getCell(`D${currentRow}`).font = { name: 'Arial', bold: true, size: 9, color: { argb: 'FFB45309' } }

    sheet.mergeCells(`G${currentRow}:J${currentRow}`)
    sheet.getCell(`G${currentRow}`).value = `Servicing Cycles Completed: ${metrics.completedThisPeriodCount}`
    sheet.getCell(`G${currentRow}`).font = { name: 'Arial', bold: true, size: 9, color: { argb: 'FF047857' } }

    sheet.mergeCells(`K${currentRow}:N${currentRow}`)
    sheet.getCell(`K${currentRow}`).value = `Assets Maintained: ${metrics.uniqueAssetsCount ?? records.length}`
    sheet.getCell(`K${currentRow}`).font = { name: 'Arial', bold: true, size: 9, color: { argb: 'FF4338CA' } }

    sheet.getRow(currentRow).height = 19
    sheet.getRow(currentRow).eachCell((c) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
      c.alignment = { vertical: 'middle', horizontal: 'center' }
    })
    currentRow++
  }

  // Phase Group Banner
  sheet.mergeCells(`A${currentRow}:G${currentRow}`)
  const rPhase1 = sheet.getCell(`A${currentRow}`)
  rPhase1.value = 'SECTION 1: PLAN & PREVENTIVE SCHEDULE SPECIFICATION'
  rPhase1.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
  rPhase1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }
  rPhase1.alignment = { vertical: 'middle', horizontal: 'center' }

  sheet.mergeCells(`H${currentRow}:N${currentRow}`)
  const rPhase2 = sheet.getCell(`H${currentRow}`)
  rPhase2.value = 'SECTION 2: SERVICE EXECUTION & TECHNICAL CERTIFICATION'
  rPhase2.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
  rPhase2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }
  rPhase2.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(currentRow).height = 19
  currentRow++

  const headerRowNum = currentRow
  const headers = [
    'Target Asset / Hardware',
    'Category',
    'Routine Plan Title',
    'Cadence',
    'Target Role',
    'Scheduled Due Date',
    'SOP Checklist Items',
    'Work Performed / Action Taken',
    'Checklist Completed %',
    'Parts Replaced',
    'Service Date',
    'Certified Technician',
    'Next Recommended Due',
    'Remarks / Observations',
  ]
  const headerRow = sheet.getRow(headerRowNum)
  headerRow.values = headers
  headerRow.height = 25
  headerRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: colNumber <= 7 ? 'FF0F172A' : 'FF064E3B' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F172A' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    }
  })
  currentRow++

  const rowsMatrix = records.map((record) => {
    const planChecklist = Array.isArray(record.plan?.checklist) ? record.plan.checklist : []
    const completedChecklist = Array.isArray(record.checklist_completed)
      ? (record.checklist_completed as string[])
      : []
    const totalSteps = planChecklist.length > 0 ? planChecklist.length : completedChecklist.length
    const checklistSummary =
      totalSteps > 0 ? `${completedChecklist.length}/${totalSteps} (${record.checklist_completed_pct}%)` : '—'
    const intervalLabel = record.plan?.interval_days ? `Every ${record.plan.interval_days} Days` : 'As Needed'
    const checklistItemsStr =
      planChecklist.length > 0
        ? planChecklist.map((step, idx) => `${idx + 1}. ${step}`).join('; ')
        : completedChecklist.length > 0
        ? completedChecklist.join('; ')
        : 'Routine Technical Checklist'

    return [
      record.asset_identifier,
      (record.plan?.category || 'general').toUpperCase(),
      record.plan_title || record.plan?.title || 'Preventive Maintenance',
      intervalLabel,
      (record.plan?.target_role || 'lab_incharge').replace('_', ' ').toUpperCase(),
      record.service_date,
      checklistItemsStr,
      record.work_performed,
      checklistSummary,
      record.parts_replaced || 'None (Serviced / Cleaned)',
      record.service_date,
      record.performed_by_name || 'Laboratory Staff',
      record.next_service_due || '—',
      record.remarks || 'Routine maintenance verified.',
    ].map(sanitizeExcelCellValue)
  })

  const bounds = [
    { min: 14, max: 20 },
    { min: 10, max: 14 },
    { min: 18, max: 24 },
    { min: 11, max: 15 },
    { min: 12, max: 16 },
    { min: 12, max: 15 },
    { min: 20, max: 28 },
    { min: 20, max: 28 },
    { min: 12, max: 16 },
    { min: 15, max: 22 },
    { min: 12, max: 15 },
    { min: 15, max: 20 },
    { min: 12, max: 15 },
    { min: 18, max: 26 },
  ]
  const colWidths = applySmartColumnWidths(sheet, headers, rowsMatrix, bounds)

  for (const rowVals of rowsMatrix) {
    const row = sheet.getRow(currentRow)
    row.values = rowVals
    row.height = computeWrappedRowHeight(rowVals, colWidths, 20)
    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Arial', size: 8.5, color: { argb: 'FF0F172A' } }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      }
      if (colNumber === 9) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
        cell.font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF047857' } }
      } else if ([2, 4, 5, 6, 11, 13].includes(colNumber)) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
      }
    })
    currentRow++
  }

  configureA4LandscapeSheet(sheet, headerRowNum, lastCol)
  appendMergedSignatures(sheet, currentRow + 2, 14, [
    { title: 'LABORATORY IN-CHARGE', subtitle: 'Technical Verification & Servicing Audit' },
    { title: 'ACADEMIC COORDINATOR', subtitle: 'Curricular Oversight & Schedule Verification' },
    { title: 'CAMPUS CHIEF / PRINCIPAL', subtitle: 'Institutional Endorsement & Certification' },
  ])

  return (await workbook.xlsx.writeBuffer()) as unknown as Buffer
}

/**
 * 4. School Practical Attendance Target Register (.xlsx)
 */
export async function generateStudentBoardComplianceXlsxBuffer(
  report: StudentComplianceReport
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = INSTITUTION_CONFIG.name
  workbook.lastModifiedBy = 'LabSync LIMS'
  workbook.created = new Date()
  workbook.modified = new Date()

  const sheet = workbook.addWorksheet('75% Attendance Target')
  const lastCol = 'I'

  sheet.mergeCells(`A1:${lastCol}1`)
  const r1 = sheet.getCell('A1')
  r1.value = `${INSTITUTION_CONFIG.name.toUpperCase()} — PRACTICAL ATTENDANCE REGISTER (75% TARGET BENCHMARK)`
  r1.font = { name: 'Arial', size: 11.5, bold: true, color: { argb: 'FFFFFFFF' } }
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } }
  r1.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(1).height = 24

  sheet.mergeCells(`A2:${lastCol}2`)
  const r2 = sheet.getCell('A2')
  r2.value = `CLASS / COHORT: ${report.class_name.toUpperCase()}  |  ACADEMIC YEAR: ${report.academic_year_name}  |  GENERATED: ${new Date().toISOString().split('T')[0]}`
  r2.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF475569' } }
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
  r2.alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(2).height = 17

  sheet.mergeCells('A3:B3')
  sheet.getCell('A3').value = `Total Enrolled: ${report.total_students}`
  sheet.getCell('A3').font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF0F172A' } }
  sheet.getCell('A3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
  sheet.getCell('A3').alignment = { vertical: 'middle', horizontal: 'center' }

  sheet.mergeCells('C3:D3')
  sheet.getCell('C3').value = `Meets Target (≥75%): ${report.eligible_students}`
  sheet.getCell('C3').font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF047857' } }
  sheet.getCell('C3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } }
  sheet.getCell('C3').alignment = { vertical: 'middle', horizontal: 'center' }

  sheet.mergeCells('E3:F3')
  sheet.getCell('E3').value = `Below Target (<75%): ${report.barred_students}`
  sheet.getCell('E3').font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB91C1C' } }
  sheet.getCell('E3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } }
  sheet.getCell('E3').alignment = { vertical: 'middle', horizontal: 'center' }

  sheet.mergeCells(`G3:${lastCol}3`)
  sheet.getCell('G3').value = `Cohort Average: ${report.cohort_avg_rate_pct}%`
  sheet.getCell('G3').font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF4338CA' } }
  sheet.getCell('G3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } }
  sheet.getCell('G3').alignment = { vertical: 'middle', horizontal: 'center' }
  sheet.getRow(3).height = 20

  const headerRowNum = 4
  const headers = [
    { label: 'S.N.', min: 6, max: 8, align: 'center' },
    { label: 'Roll No', min: 9, max: 12, align: 'center' },
    { label: 'Student Full Name', min: 20, max: 28, align: 'left' },
    { label: 'Registration No', min: 14, max: 18, align: 'center' },
    { label: 'Practicals Held', min: 13, max: 16, align: 'center' },
    { label: 'Practicals Attended', min: 15, max: 18, align: 'center' },
    { label: 'Absences', min: 10, max: 13, align: 'center' },
    { label: 'Attendance Rate', min: 14, max: 17, align: 'center' },
    { label: 'Target Status', min: 15, max: 19, align: 'center' },
  ]

  const headerRow = sheet.getRow(headerRowNum)
  headerRow.height = 24
  headers.forEach((h, idx) => {
    const colLetter = getColumnLetter(idx + 1)
    const cell = sheet.getCell(`${colLetter}${headerRowNum}`)
    cell.value = h.label.toUpperCase()
    cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }
    cell.alignment = { vertical: 'middle', horizontal: h.align as any, wrapText: true }
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F172A' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF475569' } },
      right: { style: 'thin', color: { argb: 'FF475569' } },
    }
  })

  const rowsMatrix = report.records.map((rec, idx) => [
    idx + 1,
    rec.roll_number,
    sanitizeExcelCellValue(rec.full_name),
    sanitizeExcelCellValue(rec.registration_no || '—'),
    rec.sessions_held,
    rec.sessions_attended,
    rec.absent_count,
    `${rec.attendance_rate_pct}%`,
    rec.is_eligible ? 'ELIGIBLE' : 'BARRED (<75%)',
  ])

  const colWidths = applySmartColumnWidths(
    sheet,
    headers.map((h) => h.label.toUpperCase()),
    rowsMatrix,
    headers.map((h) => ({ min: h.min, max: h.max }))
  )

  let currentRow = 5
  report.records.forEach((rec, idx) => {
    const dataRow = sheet.getRow(currentRow)
    const values = rowsMatrix[idx]
    dataRow.height = computeWrappedRowHeight(values, colWidths, 19)
    const rowBg = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC'

    values.forEach((val, colIdx) => {
      const colLetter = getColumnLetter(colIdx + 1)
      const cell = sheet.getCell(`${colLetter}${currentRow}`)
      cell.value = val
      cell.font = { name: 'Arial', size: 9, color: { argb: 'FF0F172A' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } }
      cell.alignment = { vertical: 'middle', horizontal: headers[colIdx].align as any, wrapText: true }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      }

      if (colIdx === 8) {
        if (rec.is_eligible) {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF047857' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } }
        } else {
          cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB91C1C' } }
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } }
        }
      }

      if (colIdx === 7 && !rec.is_eligible) {
        cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFB91C1C' } }
      }
    })
    currentRow++
  })

  configureA4LandscapeSheet(sheet, headerRowNum, lastCol)
  appendMergedSignatures(sheet, currentRow + 2, 9, [
    { title: 'SUBJECT INSTRUCTOR / FACULTY', subtitle: 'Practical Conduct & Tally Verification' },
    { title: 'LABORATORY IN-CHARGE', subtitle: 'Lab Operations & Attendance Audit' },
    { title: 'CAMPUS CHIEF / PRINCIPAL', subtitle: 'School Attendance Endorsement' },
  ])

  return (await workbook.xlsx.writeBuffer()) as unknown as Buffer
}
