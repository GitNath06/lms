'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Monitor, Smartphone, ImageOff, Pin } from 'lucide-react'

export interface ScreenshotCalloutPin {
  number: number
  xPercent: number
  yPercent: number
  title: string
  description: string
  shortcutPill?: string
}

export interface AnnotatedWalkthroughStage {
  id: string
  label: string
  summary?: string
  src: string
  alt: string
  variant: 'desktop' | 'mobile'
  pins: ScreenshotCalloutPin[]
}

export interface AnnotatedScreenshotProps {
  src: string
  alt: string
  routeBadge?: string
  pins: ScreenshotCalloutPin[]
  variant?: 'desktop' | 'mobile'
  mode?: 'interactive' | 'print'
  activePinNumber?: number | null
  onPinChange?: (num: number | null) => void
  showLegendBelow?: boolean
  compactFrameClassName?: string
  walkthroughStages?: AnnotatedWalkthroughStage[]
  activeStageId?: string
  onStageChange?: (stageId: string) => void
}

export function AnnotatedScreenshot({
  src,
  alt,
  routeBadge,
  pins,
  variant = 'desktop',
  mode = 'interactive',
  activePinNumber,
  onPinChange,
  showLegendBelow = mode === 'print',
  compactFrameClassName = '',
  walkthroughStages,
  activeStageId,
  onStageChange,
}: AnnotatedScreenshotProps) {
  const [internalPin, setInternalPin] = useState<number | null>(null)
  const [hasError, setHasError] = useState(false)

  const currentPin = activePinNumber !== undefined ? activePinNumber : internalPin

  useEffect(() => {
    setHasError(false)
  }, [src])

  const handleSelectPin = (num: number | null) => {
    setInternalPin(num)
    onPinChange?.(num)
  }

  const isMobile = variant === 'mobile'
  const isPrint = mode === 'print'

  const desktopStage = walkthroughStages?.find((s) => s.variant === 'desktop')
  const mobileStage = walkthroughStages?.find((s) => s.variant === 'mobile')
  const hasViewportPair = Boolean(desktopStage && mobileStage && onStageChange)

  const activePinObj = useMemo(
    () => pins.find((p) => p.number === currentPin) || null,
    [pins, currentPin]
  )

  return (
    <div className="space-y-3 break-inside-avoid print:break-inside-avoid">
      {/* Static Inspector Toolbar (Interactive Web Mode Only) */}
      {!isPrint && (hasViewportPair || pins.length > 0) && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-900/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            <Pin className="h-3.5 w-3.5 text-indigo-500" />
            <span>
              Click or hover numbered pins{' '}
              {pins.length > 0 ? `(1–${pins.length})` : ''} to inspect UI controls
            </span>
          </div>

          {hasViewportPair && desktopStage && mobileStage && onStageChange && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 border border-zinc-300/70 dark:border-zinc-700">
              <button
                type="button"
                onClick={() => onStageChange(desktopStage.id)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  !isMobile
                    ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                }`}
              >
                <Monitor className="h-3 w-3" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => onStageChange(mobileStage.id)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  isMobile
                    ? 'bg-white dark:bg-zinc-950 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                <span>Mobile (393px)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Crisp Browser / Realistic Smartphone Bezel Frame */}
      <div
        className={`${
          isMobile
            ? 'max-w-[272px] mx-auto rounded-[2.2rem] p-2 bg-zinc-950 border-[3px] border-zinc-800 shadow-2xl overflow-hidden'
            : `rounded-xl border border-zinc-300 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-zinc-950 ${compactFrameClassName}`
        } ${isPrint ? 'print:shadow-none print:border-zinc-400' : ''}`}
      >
        {/* Top Browser Chrome Strip (Desktop) or Dynamic Island Bar (Mobile) */}
        {isMobile ? (
          <div className="bg-zinc-950 px-4 py-1.5 flex items-center justify-between text-[9px] font-mono text-zinc-400">
            <span className="flex items-center gap-1">
              <Smartphone className="h-2.5 w-2.5 text-indigo-400" />
              <span>393px</span>
            </span>
            <span className="h-2.5 w-14 rounded-full bg-zinc-800 border border-zinc-700/70" />
            <span className="text-emerald-400">PWA</span>
          </div>
        ) : (
          <div className="bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-3 py-1.5 flex items-center justify-between gap-2 print:bg-zinc-100 print:border-zinc-300">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
            </div>
            {routeBadge && (
              <div className="px-2.5 py-0.5 rounded-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[10px] font-mono text-zinc-600 dark:text-zinc-300 truncate max-w-[260px] print:bg-white print:text-zinc-800 print:border-zinc-300">
                labsync.app{routeBadge}
              </div>
            )}
            <Monitor className="h-3 w-3 text-zinc-400 shrink-0" />
          </div>
        )}

        {/* Relative Image Stage + Numbered Callout Pin Layer */}
        <div
          className={`relative w-full bg-zinc-100 dark:bg-zinc-900 ${
            isMobile ? 'rounded-[1.5rem] overflow-hidden' : ''
          }`}
        >
          {!hasError ? (
            <img
              src={src}
              alt={alt}
              onError={() => setHasError(true)}
              loading={isPrint ? 'eager' : 'lazy'}
              decoding={isPrint ? 'sync' : 'async'}
              className="w-full h-auto block select-none"
            />
          ) : (
            <div className="aspect-[16/10] w-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400">
              <ImageOff className="h-7 w-7 text-zinc-400" />
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                {alt}
              </div>
              {routeBadge && (
                <div className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800">
                  {routeBadge}
                </div>
              )}
            </div>
          )}

          {/* Callout Pin Overlays */}
          {pins.map((pin) => {
            const isActive = !isPrint && currentPin === pin.number
            const tooltipBelow = pin.yPercent < 24
            return (
              <button
                key={pin.number}
                type="button"
                onMouseEnter={() => !isPrint && handleSelectPin(pin.number)}
                onMouseLeave={() => !isPrint && handleSelectPin(null)}
                onClick={() => {
                  if (isPrint) return
                  handleSelectPin(currentPin === pin.number ? null : pin.number)
                }}
                aria-label={`Pin ${pin.number}: ${pin.title}`}
                style={{
                  left: `${pin.xPercent}%`,
                  top: `${pin.yPercent}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center rounded-full font-mono font-extrabold transition-all duration-150 ${
                  isPrint
                    ? 'h-5 w-5 text-[10px] bg-indigo-600 text-white ring-2 ring-white shadow-md cursor-default'
                    : isActive
                    ? 'h-7 w-7 text-xs bg-amber-400 text-zinc-950 ring-4 ring-amber-400/50 scale-125 shadow-xl cursor-pointer'
                    : 'h-6 w-6 text-[11px] bg-indigo-600 hover:bg-indigo-500 text-white ring-2 ring-white shadow-[0_2px_10px_rgba(79,70,229,0.75)] hover:scale-110 cursor-pointer'
                }`}
              >
                <span>{pin.number}</span>

                {!isPrint && isActive && (
                  <span
                    className={`hidden sm:block absolute left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-zinc-950 text-white text-[10px] font-sans font-semibold whitespace-nowrap shadow-xl border border-zinc-700 pointer-events-none z-30 ${
                      tooltipBelow ? 'top-full mt-2' : 'bottom-full mb-2'
                    }`}
                  >
                    {pin.title}
                  </span>
                )}
              </button>
            )
          })}

          {/* Crisp Selected Pin Explanation Strip */}
          {!isPrint && currentPin !== null && activePinObj && (
            <div className="px-3 py-2 bg-zinc-950/95 border-t border-zinc-800 text-white flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-amber-400 text-zinc-950 font-mono font-bold text-[10px] shrink-0">
                  {activePinObj.number}
                </span>
                <span className="font-bold text-amber-300 shrink-0">
                  {activePinObj.title}:
                </span>
                <span className="text-zinc-200 truncate">{activePinObj.description}</span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Home Indicator Pill on Smartphone Frame */}
        {isMobile && (
          <div className="bg-zinc-950 pt-1.5 pb-0.5 flex justify-center">
            <span className="h-1 w-20 rounded-full bg-zinc-700" />
          </div>
        )}
      </div>

      {/* Touch-Friendly Mobile Pin Selector Strip (393px Phone Ergo) */}
      {!isPrint && !showLegendBelow && pins.length > 0 && (
        <div
          aria-label="Tap pin number to highlight callout"
          className="sm:hidden flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          <span className="text-[10px] font-mono uppercase font-bold text-zinc-400 shrink-0 mr-0.5">
            Pins:
          </span>
          {pins.map((pin) => {
            const isHighlighted = currentPin === pin.number
            return (
              <button
                key={pin.number}
                type="button"
                onClick={() =>
                  handleSelectPin(currentPin === pin.number ? null : pin.number)
                }
                className={`inline-flex items-center gap-1 px-2.5 min-h-[44px] rounded-xl text-xs font-mono font-bold border shrink-0 transition-colors ${
                  isHighlighted
                    ? 'bg-amber-400 text-zinc-950 border-amber-500 shadow-xs'
                    : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <span>Pin {pin.number}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Printable 2-Column Numbered Legend Key */}
      {showLegendBelow && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {pins.map((pin) => {
            const isSelected = !isPrint && currentPin === pin.number
            return (
              <button
                key={pin.number}
                type="button"
                disabled={isPrint}
                onMouseEnter={() => !isPrint && handleSelectPin(pin.number)}
                onMouseLeave={() => !isPrint && handleSelectPin(null)}
                onClick={() =>
                  !isPrint && handleSelectPin(currentPin === pin.number ? null : pin.number)
                }
                className={`text-left rounded-lg border p-2.5 transition-all flex items-start gap-2.5 ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 print:bg-white print:border-zinc-300'
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full shrink-0 flex items-center justify-center text-[11px] font-mono font-bold tabular-nums ${
                    isSelected
                      ? 'bg-amber-400 text-zinc-950'
                      : 'bg-indigo-600 text-white print:bg-indigo-700'
                  }`}
                >
                  {pin.number}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 print:text-zinc-950">
                      {pin.title}
                    </span>
                    {pin.shortcutPill && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 print:bg-zinc-100 print:text-zinc-700">
                        {pin.shortcutPill}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 print:text-zinc-700 leading-snug mt-0.5">
                    {pin.description}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
