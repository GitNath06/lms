'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Film, Gauge, Monitor, Pause, Play, RotateCcw, Smartphone } from 'lucide-react'

export interface ManualVideoTrack {
  desktopSrc: string
  desktopPoster: string
  desktopSummary: string
  mobileSrc?: string
  mobilePoster?: string
  mobileSummary?: string
}

export interface ManualVideoDemoPlayerProps {
  title: string
  routeBadge: string
  video: ManualVideoTrack
  defaultViewport?: 'desktop' | 'mobile'
}

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const

export function ManualVideoDemoPlayer({
  title,
  routeBadge,
  video,
  defaultViewport = 'desktop',
}: ManualVideoDemoPlayerProps) {
  const hasMobile = Boolean(video.mobileSrc && video.mobilePoster)
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>(
    defaultViewport === 'mobile' && hasMobile ? 'mobile' : 'desktop',
  )
  const [speed, setSpeed] = useState<(typeof PLAYBACK_SPEEDS)[number]>(1)
  const [isPlaying, setIsPlaying] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const activeViewport: 'desktop' | 'mobile' =
    viewport === 'mobile' && hasMobile ? 'mobile' : 'desktop'

  const activeSrc =
    activeViewport === 'mobile' && video.mobileSrc ? video.mobileSrc : video.desktopSrc
  const activePoster =
    activeViewport === 'mobile' && video.mobilePoster
      ? video.mobilePoster
      : video.desktopPoster
  const activeSummary =
    activeViewport === 'mobile' && video.mobileSummary
      ? video.mobileSummary
      : video.desktopSummary

  useEffect(() => {
    setViewport(defaultViewport === 'mobile' && hasMobile ? 'mobile' : 'desktop')
  }, [video.desktopSrc, defaultViewport, hasMobile])

  useEffect(() => {
    setIsPlaying(false)
  }, [activeSrc])

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed
    }
  }, [speed, activeSrc])

  const handleTogglePlay = async () => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      el.playbackRate = speed
      try {
        await el.play()
      } catch {
        // Ignore browser autoplay rejection if interrupted quickly
      }
    } else {
      el.pause()
    }
  }

  const handleReplay = async () => {
    const el = videoRef.current
    if (!el) return
    el.currentTime = 0
    el.playbackRate = speed
    try {
      await el.play()
    } catch {
      // Ignore playback interruption
    }
  }

  return (
    <div className="rounded-xl border border-border/80 bg-card shadow-sm overflow-hidden">
      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-border/70 bg-muted/40">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
            <Film className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-semibold text-foreground truncate">
            Real Workflow Recording
          </span>
          <span className="hidden sm:inline-flex items-center rounded-md border border-border/70 bg-background/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            {routeBadge}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Viewport Switcher */}
          {hasMobile ? (
            <div
              role="group"
              aria-label="Recording viewport size"
              className="inline-flex items-center rounded-lg border border-border/80 bg-background/80 p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors min-h-[28px] ${
                  activeViewport === 'desktop'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Monitor className="h-3 w-3" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors min-h-[28px] ${
                  activeViewport === 'mobile'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                <span>Mobile</span>
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/60 px-2 py-1 text-[10px] font-medium text-muted-foreground">
              <Monitor className="h-3 w-3" />
              <span>Desktop Only</span>
            </span>
          )}

          {/* Playback Speed Selector */}
          <div
            role="group"
            aria-label="Video playback speed"
            className="inline-flex items-center gap-0.5 rounded-lg border border-border/80 bg-background/80 p-0.5"
          >
            <span className="px-1.5 text-muted-foreground" title="Playback speed">
              <Gauge className="h-3 w-3" />
            </span>
            {PLAYBACK_SPEEDS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeed(rate)}
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors min-h-[26px] ${
                  speed === rate
                    ? 'bg-emerald-600 text-white'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stage Area */}
      <div className="p-3 sm:p-4 bg-zinc-950/95">
        {activeViewport === 'desktop' ? (
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 overflow-hidden shadow-lg">
            {/* Browser Top Chrome */}
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-zinc-900 border-b border-zinc-800">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/75" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500/75" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/75" />
              </div>
              <div className="rounded bg-zinc-950/90 border border-zinc-800 px-2.5 py-0.5 font-mono text-[10px] text-zinc-400 truncate max-w-[260px] sm:max-w-md">
                labsync{routeBadge}
              </div>
              <span className="font-mono text-[10px] text-zinc-500 tabular-nums shrink-0">
                1200×760 MP4
              </span>
            </div>

            <video
              ref={videoRef}
              key={activeSrc}
              src={activeSrc}
              poster={activePoster}
              aria-label={`${title} desktop workflow recording`}
              controls
              playsInline
              preload="metadata"
              loop
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onLoadedMetadata={() => {
                if (videoRef.current) {
                  videoRef.current.playbackRate = speed
                }
              }}
              className="w-full h-auto block bg-zinc-950"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-1">
            <div className="w-full max-w-[300px] sm:max-w-[320px] rounded-[2.2rem] border-[6px] border-zinc-800 bg-zinc-950 p-2 shadow-2xl">
              {/* Mobile Dynamic Island */}
              <div className="mx-auto mb-2 flex h-3.5 w-20 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
              </div>

              <div className="overflow-hidden rounded-[1.55rem] border border-zinc-800 bg-zinc-950">
                <video
                  ref={videoRef}
                  key={activeSrc}
                  src={activeSrc}
                  poster={activePoster}
                  aria-label={`${title} mobile workflow recording`}
                  controls
                  playsInline
                  preload="metadata"
                  loop
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onLoadedMetadata={() => {
                    if (videoRef.current) {
                      videoRef.current.playbackRate = speed
                    }
                  }}
                  className="w-full h-auto block bg-zinc-950"
                />
              </div>

              <div className="mt-2 text-center font-mono text-[10px] text-zinc-500 tabular-nums">
                393×873 Mobile Viewport
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Caption & Quick Playback Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-t border-border/70 bg-muted/30">
        <p className="text-xs text-muted-foreground leading-relaxed flex-1 min-w-[200px]">
          <span className="font-semibold text-foreground mr-1.5">What happens here:</span>
          {activeSummary}
        </p>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[32px]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause Video' : 'Play Video'}</span>
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background hover:bg-muted text-foreground px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[32px]"
            title="Restart recording from beginning"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>
    </div>
  )
}
