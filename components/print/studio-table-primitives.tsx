'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Eye,
  EyeOff,
  Ban,
  CheckCircle2,
} from 'lucide-react'
import { PrintStudioController, StudioColumnDefinition } from '@/hooks/use-print-studio'

interface StudioHeaderCellProps {
  studio: PrintStudioController
  col: StudioColumnDefinition
  isLast?: boolean
  isFirst?: boolean
  tableRef: React.RefObject<HTMLTableElement | null>
  className?: string
  children?: React.ReactNode
}

export function StudioHeaderCell({
  studio,
  col,
  isLast = false,
  isFirst = false,
  tableRef,
  className = '',
  children,
}: StudioHeaderCellProps) {
  const [hovered, setHovered] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setHovered(true)
  }

  const handleMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setHovered(false)
    }, 220)
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [])

  const widthPct = (studio as any).effectiveWidths?.[col.id] ?? col.widthPercent
  const align = studio.columnAlignments?.[col.id] ?? col.defaultAlign ?? 'left'
  const alignClass =
    align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left'

  const AlignIcon =
    align === 'center' ? AlignCenter : align === 'right' ? AlignRight : AlignLeft

  const toolbarPositionClass = isFirst
    ? 'left-0'
    : isLast
    ? 'right-0'
    : 'left-1/2 -translate-x-1/2'

  const isResizingThis = studio.resizingColId === col.id

  return (
    <th
      style={{ width: `${widthPct}%` }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`group/th relative select-none overflow-visible ${alignClass} ${className}`}
    >
      {/* Stabilized Floating Column Toolbar with Zero-Gap Hover Bridge */}
      {hovered && !studio.resizingColId && (
        <div
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`print:hidden absolute bottom-full ${toolbarPositionClass} pb-1 z-40`}
        >
          <div className="inline-flex items-center gap-1 rounded-lg bg-white text-zinc-800 border border-zinc-300 shadow-md px-1.5 py-1 whitespace-nowrap">
            <button
              type="button"
              onClick={() => studio.cycleColumnAlignment(col.id)}
              title={`Text Align: ${align.toUpperCase()} (click to cycle)`}
              className="h-6 px-1.5 inline-flex items-center gap-1 rounded text-[10px] font-mono font-semibold text-zinc-700 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
            >
              <AlignIcon className="h-3.5 w-3.5" />
              <span className="uppercase">{align}</span>
            </button>

            {!col.locked && (
              <>
                <span className="w-px h-3.5 bg-zinc-200" />
                <button
                  type="button"
                  onClick={() => {
                    setHovered(false)
                    studio.toggleColumn(col.id)
                  }}
                  title="Hide column from printout"
                  className="h-6 px-1.5 inline-flex items-center gap-1 rounded text-[10px] font-mono font-semibold text-zinc-700 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Hide</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Clipped Header Label Content so long headers never spill into adjacent columns */}
      <div className="min-w-0 truncate">{children ?? col.label}</div>

      {/* Interactive Column Resize Handle */}
      {!isLast && (
        <div
          title="Drag to resize column ? Double-click to auto-fit"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            studio.startColumnResize(col.id, e.clientX, tableRef.current)
          }}
          onDoubleClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            studio.autoFitColumn(col.id, tableRef.current)
          }}
          className="print:hidden touch-none absolute top-0 right-0 h-full w-3 translate-x-1/2 cursor-col-resize z-30 flex items-center justify-center group/resizer"
        >
          <span
            className={`w-[2.5px] h-full rounded-full transition-colors ${
              isResizingThis
                ? 'bg-indigo-600'
                : 'bg-transparent group-hover/resizer:bg-indigo-500'
            }`}
          />
        </div>
      )}
    </th>
  )
}

interface StudioRowToggleButtonProps {
  studio: PrintStudioController
  rowId: string
  orderedRowIds: string[]
  isExcluded: boolean
}

export function StudioRowToggleButton({
  studio,
  rowId,
  orderedRowIds,
  isExcluded,
}: StudioRowToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={(e) => studio.toggleRowExcluded(rowId, orderedRowIds, e.shiftKey)}
      title={
        isExcluded
          ? 'Include row in printout (Shift+Click for range)'
          : 'Exclude row from printout (Shift+Click for range)'
      }
      className={`print:hidden absolute -left-7 top-1/2 -translate-y-1/2 z-30 h-5 w-5 inline-flex items-center justify-center rounded-full border shadow-xs transition-all cursor-pointer ${
        isExcluded
          ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 opacity-100'
          : 'bg-white border-zinc-200 text-zinc-400 hover:text-rose-700 hover:border-rose-300 hover:bg-rose-50 opacity-0 group-hover:opacity-100 focus:opacity-100'
      }`}
    >
      {isExcluded ? <CheckCircle2 className="h-3 w-3" /> : <Ban className="h-3 w-3" />}
    </button>
  )
}

interface StudioGroupToggleButtonProps {
  studio: PrintStudioController
  groupRowIds: string[]
  label?: string
}

export function StudioGroupToggleButton({
  studio,
  groupRowIds,
  label = 'Group',
}: StudioGroupToggleButtonProps) {
  if (groupRowIds.length === 0) return null
  const allExcluded = groupRowIds.every((id) => studio.isRowExcluded(id))

  return (
    <button
      type="button"
      onClick={() => studio.toggleRowGroup(groupRowIds)}
      className={`print:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold border shadow-2xs transition-colors cursor-pointer ${
        allExcluded
          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
          : 'bg-white text-zinc-700 border-zinc-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300'
      }`}
      title={allExcluded ? `Restore entire ${label} to printout` : `Exclude entire ${label} from printout`}
    >
      {allExcluded ? (
        <>
          <Eye className="h-3.5 w-3.5" />
          <span>Restore {label}</span>
        </>
      ) : (
        <>
          <EyeOff className="h-3.5 w-3.5" />
          <span>Exclude {label}</span>
        </>
      )}
    </button>
  )
}
