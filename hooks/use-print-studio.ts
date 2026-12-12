'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'

export type ColumnAlign = 'left' | 'center' | 'right'

export interface StudioColumnDefinition {
  id: string
  label: string
  widthPercent: number
  maxChars?: number
  minWidthPercent?: number
  defaultAlign?: ColumnAlign
  locked?: boolean
}

interface PersistedStudioState {
  visibleIds?: string[]
  widths?: Record<string, number>
  alignments?: Record<string, ColumnAlign>
  fontScale?: number
}

export interface PrintStudioOptions {
  storageKey: string
  columns: StudioColumnDefinition[]
  defaultFontScale?: number
}

export interface PrintStudioController {
  columns: StudioColumnDefinition[]
  visibleColumnIds: string[]
  visibleColumns: StudioColumnDefinition[]
  effectiveWidths: Record<string, number>
  columnAlignments: Record<string, ColumnAlign>
  resizingColId: string | null
  excludedRowIds: string[]
  hideExcludedOnScreen: boolean
  setHideExcludedOnScreen: (val: boolean) => void
  fontScale: number
  setFontScale: (val: number) => void
  isCustomized: boolean
  toggleColumn: (colId: string) => void
  excludeColumn: (colId: string) => void
  showAllColumns: () => void
  cycleColumnAlignment: (colId: string) => void
  startColumnResize: (colId: string, startClientX: number, tableEl: HTMLTableElement | null) => void
  autoFitColumn: (colId: string, tableEl: HTMLTableElement | null) => void
  getEffectiveMaxChars: (colId: string, fallback?: number) => number
  toggleRowExcluded: (rowId: string, orderedRowIds?: string[], shiftKey?: boolean) => void
  toggleRowGroup: (groupRowIds: string[]) => void
  isRowExcluded: (rowId: string) => boolean
  restoreAllRows: () => void
  resetLayout: () => void
}

function normalizeWidths(
  visibleCols: StudioColumnDefinition[],
  rawWidths: Record<string, number>
): Record<string, number> {
  if (visibleCols.length === 0) return {}
  let sum = 0
  for (const col of visibleCols) {
    sum += Math.max(col.minWidthPercent ?? 4, rawWidths[col.id] ?? col.widthPercent)
  }
  if (sum <= 0) {
    const equal = Number((100 / visibleCols.length).toFixed(2))
    const fallback: Record<string, number> = {}
    visibleCols.forEach((c) => {
      fallback[c.id] = equal
    })
    return fallback
  }
  const normalized: Record<string, number> = {}
  let running = 0
  visibleCols.forEach((col, i) => {
    if (i === visibleCols.length - 1) {
      normalized[col.id] = Number(Math.max(3, 100 - running).toFixed(2))
    } else {
      const base = Math.max(col.minWidthPercent ?? 4, rawWidths[col.id] ?? col.widthPercent)
      const val = Number(((base / sum) * 100).toFixed(2))
      normalized[col.id] = val
      running += val
    }
  })
  return normalized
}

export function usePrintStudio({
  storageKey,
  columns,
  defaultFontScale = 100,
}: PrintStudioOptions): PrintStudioController {
  const defaultVisibleIds = useMemo(() => columns.map((c) => c.id), [columns])
  const defaultWidths = useMemo(() => {
    const map: Record<string, number> = {}
    columns.forEach((c) => {
      map[c.id] = c.widthPercent
    })
    return map
  }, [columns])
  const defaultAlignments = useMemo(() => {
    const map: Record<string, ColumnAlign> = {}
    columns.forEach((c) => {
      map[c.id] = c.defaultAlign ?? 'left'
    })
    return map
  }, [columns])

  const [visibleColumnIds, setVisibleColumnIds] = useState<string[]>(defaultVisibleIds)
  const [widths, setWidths] = useState<Record<string, number>>(defaultWidths)
  const [columnAlignments, setColumnAlignments] = useState<Record<string, ColumnAlign>>(defaultAlignments)
  const [fontScale, setFontScaleState] = useState<number>(defaultFontScale)
  const [excludedRowIds, setExcludedRowIds] = useState<string[]>([])
  const [hideExcludedOnScreen, setHideExcludedOnScreen] = useState<boolean>(false)
  const [resizingColId, setResizingColId] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const lastToggledRowRef = useRef<string | null>(null)

  useEffect(() => {
    setVisibleColumnIds((prev) => {
      const validSet = new Set(columns.map((c) => c.id))
      const filtered = prev.filter((id) => validSet.has(id))
      return filtered.length > 0 ? filtered : columns.map((c) => c.id)
    })
    setWidths((prev) => {
      const next = { ...prev }
      columns.forEach((c) => {
        if (next[c.id] === undefined) next[c.id] = c.widthPercent
      })
      return next
    })
    setColumnAlignments((prev) => {
      const next = { ...prev }
      columns.forEach((c) => {
        if (next[c.id] === undefined) next[c.id] = c.defaultAlign ?? 'left'
      })
      return next
    })
  }, [columns])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed: PersistedStudioState = JSON.parse(raw)
        const validIds = new Set(columns.map((c) => c.id))
        if (Array.isArray(parsed.visibleIds) && parsed.visibleIds.length > 0) {
          const filtered = parsed.visibleIds.filter((id) => validIds.has(id))
          if (filtered.length > 0) setVisibleColumnIds(filtered)
        }
        if (parsed.widths && typeof parsed.widths === 'object') {
          setWidths((prev) => ({ ...prev, ...parsed.widths }))
        }
        if (parsed.alignments && typeof parsed.alignments === 'object') {
          setColumnAlignments((prev) => ({ ...prev, ...parsed.alignments }))
        }
        if (typeof parsed.fontScale === 'number' && parsed.fontScale >= 85 && parsed.fontScale <= 115) {
          setFontScaleState(parsed.fontScale)
        }
      }
    } catch {}
    setHydrated(true)
  }, [storageKey, columns])

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return
    try {
      const payload: PersistedStudioState = {
        visibleIds: visibleColumnIds,
        widths,
        alignments: columnAlignments,
        fontScale,
      }
      localStorage.setItem(storageKey, JSON.stringify(payload))
    } catch {}
  }, [hydrated, storageKey, visibleColumnIds, widths, columnAlignments, fontScale])

  const visibleColumns = useMemo(() => {
    const visibleSet = new Set(visibleColumnIds)
    return columns.filter((c) => visibleSet.has(c.id))
  }, [columns, visibleColumnIds])

  const effectiveWidths = useMemo(
    () => normalizeWidths(visibleColumns, widths),
    [visibleColumns, widths]
  )

  const applyColumnWidthTarget = useCallback(
    (colId: string, desiredWidthPct: number) => {
      const idx = visibleColumns.findIndex((c) => c.id === colId)
      if (idx === -1 || idx >= visibleColumns.length - 1) return

      const current = normalizeWidths(visibleColumns, widths)
      const leftCol = visibleColumns[idx]
      const leftMin = leftCol.minWidthPercent ?? 4
      const clampedTarget = Math.max(leftMin, desiredWidthPct)
      const deltaPct = clampedTarget - current[leftCol.id]

      const nextWidths: Record<string, number> = { ...current }

      if (deltaPct > 0) {
        const rightCols = visibleColumns.slice(idx + 1)
        const slacks = rightCols.map((c) => Math.max(0, current[c.id] - (c.minWidthPercent ?? 4)))
        const totalSlack = slacks.reduce((a, b) => a + b, 0)
        if (totalSlack <= 0.05) return

        const actualGrow = Math.min(deltaPct, totalSlack)
        nextWidths[leftCol.id] = Number((current[leftCol.id] + actualGrow).toFixed(2))
        rightCols.forEach((rc, rIdx) => {
          const share = slacks[rIdx] / totalSlack
          nextWidths[rc.id] = Number(Math.max(rc.minWidthPercent ?? 4, current[rc.id] - actualGrow * share).toFixed(2))
        })
      } else if (deltaPct < 0) {
        const rightCol = visibleColumns[idx + 1]
        const maxShrink = Math.max(0, current[leftCol.id] - leftMin)
        const actualShrink = Math.min(-deltaPct, maxShrink)
        nextWidths[leftCol.id] = Number((current[leftCol.id] - actualShrink).toFixed(2))
        nextWidths[rightCol.id] = Number((current[rightCol.id] + actualShrink).toFixed(2))
      }

      setWidths((prev) => ({ ...prev, ...normalizeWidths(visibleColumns, nextWidths) }))
    },
    [visibleColumns, widths]
  )

  const toggleColumn = useCallback(
    (colId: string) => {
      const target = columns.find((c) => c.id === colId)
      if (!target || target.locked) return
      setVisibleColumnIds((prev) => {
        const exists = prev.includes(colId)
        if (exists) {
          if (prev.length <= 2) return prev
          return prev.filter((id) => id !== colId)
        }
        const nextSet = new Set([...prev, colId])
        return columns.filter((c) => nextSet.has(c.id)).map((c) => c.id)
      })
    },
    [columns]
  )

  const excludeColumn = useCallback(
    (colId: string) => {
      const target = columns.find((c) => c.id === colId)
      if (!target || target.locked) return
      setVisibleColumnIds((prev) => {
        if (!prev.includes(colId) || prev.length <= 2) return prev
        return prev.filter((id) => id !== colId)
      })
    },
    [columns]
  )

  const showAllColumns = useCallback(() => {
    setVisibleColumnIds(columns.map((c) => c.id))
  }, [columns])

  const cycleColumnAlignment = useCallback((colId: string) => {
    setColumnAlignments((prev) => {
      const curr = prev[colId] ?? 'left'
      const next: ColumnAlign = curr === 'left' ? 'center' : curr === 'center' ? 'right' : 'left'
      return { ...prev, [colId]: next }
    })
  }, [])

  const startColumnResize = useCallback(
    (colId: string, startClientX: number, tableEl: HTMLTableElement | null) => {
      const idx = visibleColumns.findIndex((c) => c.id === colId)
      if (idx === -1 || idx >= visibleColumns.length - 1) return

      const tableWidthPx = tableEl?.getBoundingClientRect().width || 960
      const startSnapshot = { ...effectiveWidths }
      const leftCol = visibleColumns[idx]
      const rightCol = visibleColumns[idx + 1]
      const rightCols = visibleColumns.slice(idx + 1)
      const leftMin = leftCol.minWidthPercent ?? 4

      setResizingColId(colId)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const onPointerMove = (e: PointerEvent) => {
        const deltaPx = e.clientX - startClientX
        const deltaPct = (deltaPx / tableWidthPx) * 100
        const nextWidths: Record<string, number> = { ...startSnapshot }

        if (deltaPct >= 0) {
          const slacks = rightCols.map((c) => Math.max(0, startSnapshot[c.id] - (c.minWidthPercent ?? 4)))
          const totalSlack = slacks.reduce((a, b) => a + b, 0)
          const actualGrow = Math.min(deltaPct, totalSlack)
          nextWidths[leftCol.id] = Number((startSnapshot[leftCol.id] + actualGrow).toFixed(2))
          if (totalSlack > 0) {
            rightCols.forEach((rc, rIdx) => {
              const share = slacks[rIdx] / totalSlack
              nextWidths[rc.id] = Number(
                Math.max(rc.minWidthPercent ?? 4, startSnapshot[rc.id] - actualGrow * share).toFixed(2)
              )
            })
          }
        } else {
          const maxShrink = Math.max(0, startSnapshot[leftCol.id] - leftMin)
          const actualShrink = Math.min(-deltaPct, maxShrink)
          nextWidths[leftCol.id] = Number((startSnapshot[leftCol.id] - actualShrink).toFixed(2))
          nextWidths[rightCol.id] = Number((startSnapshot[rightCol.id] + actualShrink).toFixed(2))
        }

        setWidths((prev) => ({ ...prev, ...normalizeWidths(visibleColumns, nextWidths) }))
      }

      const onPointerUp = () => {
        setResizingColId(null)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
      }

      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)
    },
    [visibleColumns, effectiveWidths]
  )

  const autoFitColumn = useCallback(
    (colId: string, tableEl: HTMLTableElement | null) => {
      const idx = visibleColumns.findIndex((c) => c.id === colId)
      if (idx === -1 || idx >= visibleColumns.length - 1 || !tableEl) return

      const tableWidthPx = tableEl.getBoundingClientRect().width || 960
      let maxTextLen = 6
      const rows = tableEl.querySelectorAll('tr')
      rows.forEach((tr) => {
        const cell = tr.children[idx] as HTMLElement | undefined
        if (!cell || (cell as HTMLTableCellElement).colSpan > 1) return
        const txt = (cell.textContent || '').trim()
        if (txt.length > maxTextLen) maxTextLen = Math.min(48, txt.length)
      })

      const estimatedPx = Math.max(64, maxTextLen * 7.5 + 28)
      const desiredPct = Math.min(44, Math.max(visibleColumns[idx].minWidthPercent ?? 5, (estimatedPx / tableWidthPx) * 100))
      applyColumnWidthTarget(colId, desiredPct)
    },
    [visibleColumns, applyColumnWidthTarget]
  )

  const getEffectiveMaxChars = useCallback(
    (colId: string, fallback = 60) => {
      const col = columns.find((c) => c.id === colId)
      const baseMax = col?.maxChars ?? fallback
      const baseWidth = col?.widthPercent ?? 20
      const currWidth = effectiveWidths[colId] ?? baseWidth
      const widthRatio = baseWidth > 0 ? currWidth / baseWidth : 1
      const fontRatio = 100 / Math.max(85, fontScale)
      return Math.max(24, Math.round(baseMax * widthRatio * fontRatio))
    },
    [columns, effectiveWidths, fontScale]
  )

  const setFontScale = useCallback((val: number) => {
    const clamped = Math.min(115, Math.max(85, Math.round(val)))
    setFontScaleState(clamped)
  }, [])

  const toggleRowExcluded = useCallback(
    (rowId: string, orderedRowIds?: string[], shiftKey?: boolean) => {
      setExcludedRowIds((prev) => {
        const prevSet = new Set(prev)
        const targetState = !prevSet.has(rowId)

        if (shiftKey && orderedRowIds && lastToggledRowRef.current) {
          const startIdx = orderedRowIds.indexOf(lastToggledRowRef.current)
          const endIdx = orderedRowIds.indexOf(rowId)
          if (startIdx !== -1 && endIdx !== -1) {
            const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx]
            for (let i = from; i <= to; i++) {
              if (targetState) prevSet.add(orderedRowIds[i])
              else prevSet.delete(orderedRowIds[i])
            }
            lastToggledRowRef.current = rowId
            return Array.from(prevSet)
          }
        }

        if (targetState) prevSet.add(rowId)
        else prevSet.delete(rowId)
        lastToggledRowRef.current = rowId
        return Array.from(prevSet)
      })
    },
    []
  )

  const toggleRowGroup = useCallback((groupRowIds: string[]) => {
    if (groupRowIds.length === 0) return
    setExcludedRowIds((prev) => {
      const prevSet = new Set(prev)
      const allExcluded = groupRowIds.every((id) => prevSet.has(id))
      if (allExcluded) {
        groupRowIds.forEach((id) => prevSet.delete(id))
      } else {
        groupRowIds.forEach((id) => prevSet.add(id))
      }
      return Array.from(prevSet)
    })
  }, [])

  const excludedSet = useMemo(() => new Set(excludedRowIds), [excludedRowIds])
  const isRowExcluded = useCallback((rowId: string) => excludedSet.has(rowId), [excludedSet])

  const restoreAllRows = useCallback(() => {
    setExcludedRowIds([])
    lastToggledRowRef.current = null
  }, [])

  const resetLayout = useCallback(() => {
    setVisibleColumnIds(columns.map((c) => c.id))
    const resetW: Record<string, number> = {}
    const resetA: Record<string, ColumnAlign> = {}
    columns.forEach((c) => {
      resetW[c.id] = c.widthPercent
      resetA[c.id] = c.defaultAlign ?? 'left'
    })
    setWidths(resetW)
    setColumnAlignments(resetA)
    setFontScaleState(defaultFontScale)
    setExcludedRowIds([])
    setHideExcludedOnScreen(false)
    lastToggledRowRef.current = null
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(storageKey)
      } catch {}
    }
  }, [columns, defaultFontScale, storageKey])

  const isCustomized = useMemo(() => {
    if (excludedRowIds.length > 0) return true
    if (fontScale !== defaultFontScale) return true
    if (visibleColumnIds.length !== columns.length) return true
    for (const col of columns) {
      const currW = widths[col.id]
      if (currW !== undefined && Math.abs(currW - col.widthPercent) > 0.6) return true
      const currA = columnAlignments[col.id]
      if (currA !== undefined && currA !== (col.defaultAlign ?? 'left')) return true
    }
    return false
  }, [excludedRowIds.length, fontScale, defaultFontScale, visibleColumnIds.length, columns, widths, columnAlignments])

  return {
    columns,
    visibleColumnIds,
    visibleColumns,
    effectiveWidths,
    columnAlignments,
    resizingColId,
    excludedRowIds,
    hideExcludedOnScreen,
    setHideExcludedOnScreen,
    fontScale,
    setFontScale,
    isCustomized,
    toggleColumn,
    excludeColumn,
    showAllColumns,
    cycleColumnAlignment,
    startColumnResize,
    autoFitColumn,
    getEffectiveMaxChars,
    toggleRowExcluded,
    toggleRowGroup,
    isRowExcluded,
    restoreAllRows,
    resetLayout,
  }
}
