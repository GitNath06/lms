'use client'

import React, { useState } from 'react'
import {
  Monitor,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  WifiOff,
  CalendarOff,
  Clock,
  Sparkles,
  Upload,
  Camera,
} from 'lucide-react'

type MiniSeatState = 'present' | 'absent' | 'faulty'

interface MiniSeat {
  code: string
  roll: string
  student: string
  state: MiniSeatState
}

const INITIAL_SEATS: MiniSeat[] = [
  { code: 'PC-01', roll: '01', student: 'Aarav', state: 'present' },
  { code: 'PC-02', roll: '02', student: 'Bina', state: 'present' },
  { code: 'PC-03', roll: '03', student: 'Chirag', state: 'present' },
  { code: 'PC-04', roll: '04', student: 'Diya', state: 'present' },
  { code: 'PC-05', roll: '05', student: 'Eshan', state: 'present' },
  { code: 'PC-06', roll: '06', student: 'Fiza', state: 'absent' },
]

export function RollCallThresholdSandbox() {
  const [seats, setSeats] = useState<MiniSeat[]>(INITIAL_SEATS)

  const cycleSeat = (code: string) => {
    setSeats((prev) =>
      prev.map((seat) => {
        if (seat.code !== code) return seat
        const next: MiniSeatState =
          seat.state === 'present'
            ? 'absent'
            : seat.state === 'absent'
            ? 'faulty'
            : 'present'
        return { ...seat, state: next }
      })
    )
  }

  const presentCount = seats.filter((s) => s.state === 'present').length
  const faultyCount = seats.filter((s) => s.state === 'faulty').length
  const pct = Math.round((presentCount / seats.length) * 100)

  const tier =
    pct >= 85
      ? {
          label: 'Optimal (>= 85%)',
          pillClass:
            'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
          barClass: 'bg-emerald-500',
          textClass: 'text-emerald-600 dark:text-emerald-400',
        }
      : pct >= 75
      ? {
          label: 'Normal (75% Target Met)',
          pillClass:
            'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
          barClass: 'bg-indigo-500',
          textClass: 'text-indigo-600 dark:text-indigo-400',
        }
      : {
          label: 'Below 75% Target',
          pillClass:
            'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
          barClass: 'bg-rose-500',
          textClass: 'text-rose-600 dark:text-rose-400',
        }

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Interactive Sandbox 1 · Safe Practice</span>
          </div>
          <h3 className="text-sm sm:text-base font-heading font-bold text-zinc-900 dark:text-white">
            Click-a-Seat Roll-Call &amp; 75% Target Simulator
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Tap any simulated PC below to cycle Present, Absent, or Flagged Fault and watch live attendance colors shift.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSeats(INITIAL_SEATS)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-indigo-500/50 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Seats</span>
        </button>
      </div>

      {/* Live Threshold Telemetry Bar */}
      <div className="p-3 rounded-xl bg-zinc-50/90 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span
              className={`text-xl font-heading font-extrabold tabular-nums ${tier.textClass}`}
            >
              {pct}%
            </span>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              ({presentCount} / {seats.length} Present)
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${tier.pillClass}`}
          >
            {tier.label}
          </span>
        </div>

        <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${tier.barClass}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Interactive 6-PC Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
        {seats.map((seat) => {
          const cardStyle =
            seat.state === 'present'
              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
              : seat.state === 'absent'
              ? 'border-zinc-300 dark:border-zinc-700 bg-zinc-100/80 dark:bg-zinc-900/80 text-zinc-600 dark:text-zinc-400'
              : 'border-amber-500/60 bg-amber-500/15 text-amber-900 dark:text-amber-200'

          const dotStyle =
            seat.state === 'present'
              ? 'bg-emerald-500'
              : seat.state === 'absent'
              ? 'bg-zinc-400'
              : 'bg-amber-500 animate-pulse'

          return (
            <button
              key={seat.code}
              type="button"
              onClick={() => cycleSeat(seat.code)}
              className={`p-2.5 min-h-[72px] rounded-xl border text-left transition-all hover:scale-[1.02] cursor-pointer flex flex-col justify-between ${cardStyle}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold">
                  <Monitor className="h-3 w-3" />
                  {seat.code}
                </span>
                <span className={`h-2 w-2 rounded-full ${dotStyle}`} />
              </div>
              <div>
                <div className="text-xs font-bold truncate">
                  Roll {seat.roll} · {seat.student}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider opacity-80">
                  {seat.state === 'present'
                    ? 'Present'
                    : seat.state === 'absent'
                    ? 'Absent'
                    : 'Flagged Fault'}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {faultyCount > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            {faultyCount} station(s) flagged faulty: in the real Cockpit, affected students appear in the <strong>Displaced Students</strong> banner for 1-tap reassignment onto any empty desk.
          </span>
        </div>
      )}
    </div>
  )
}

export function GuardAndLockSandbox() {
  const [adminUnlocked, setAdminUnlocked] = useState(false)
  const [conflictFixed, setConflictFixed] = useState(false)
  const [guardTopic, setGuardTopic] = useState<'recess' | 'hold' | 'offline'>('recess')

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 space-y-4">
      <div className="space-y-0.5">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          <Lock className="h-3.5 w-3.5" />
          <span>Interactive Sandbox 2 · Fix Common Blocks</span>
        </div>
        <h3 className="text-sm sm:text-base font-heading font-bold text-zinc-900 dark:text-white">
          Test Precaution Guard, Timetable Conflicts &amp; System Locks
        </h3>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          New users often ask why an admin button is hidden or a booking rejects. Practice unblocking both scenarios below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Scenario A: Precaution Active Toggle */}
        <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/60 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-heading font-bold text-zinc-900 dark:text-zinc-100">
              1. Admin Safety Lock Challenge
            </span>
            <button
              type="button"
              onClick={() => setAdminUnlocked((u) => !u)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold border transition-colors ${
                adminUnlocked
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-zinc-300 dark:border-zinc-700'
              }`}
            >
              {adminUnlocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Edit Mode: Active</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span>Precaution Active</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                adminUnlocked
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                  : 'bg-zinc-200/70 dark:bg-zinc-800/70 text-zinc-400 border-zinc-300 dark:border-zinc-700 cursor-not-allowed'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{adminUnlocked ? 'Import Excel (Ready)' : 'Import Excel (Locked)'}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                adminUnlocked
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                  : 'bg-zinc-200/70 dark:bg-zinc-800/70 text-zinc-400 border-zinc-300 dark:border-zinc-700 cursor-not-allowed'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{adminUnlocked ? 'Batch Photos (Ready)' : 'Batch Photos (Locked)'}</span>
            </span>
          </div>

          <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
            {adminUnlocked
              ? 'Unlocked: Admin bulk tools and CAD dragging work normally. Turn Precaution Active back on when done.'
              : 'Click the "Precaution Active" pill above right now to unlock Edit Mode.'}
          </p>
        </div>

        {/* Scenario B: Triple-Collision Defense */}
        <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/60 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-heading font-bold text-zinc-900 dark:text-zinc-100">
              2. Resolve Triple-Collision Block
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                conflictFixed
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
              }`}
            >
              {conflictFixed ? 'Cleared' : 'Blocked'}
            </span>
          </div>

          <div
            className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              conflictFixed
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {conflictFixed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
              )}
              <span className="truncate">
                {conflictFixed
                  ? 'Friday Period 3 · Computer Lab · Ready to Save!'
                  : 'Friday Period 2 blocked: Teacher already booked elsewhere.'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConflictFixed((c) => !c)}
              className="px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-semibold bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 shrink-0 hover:border-indigo-500"
            >
              {conflictFixed ? 'Simulate Conflict' : 'Move to Period 3'}
            </button>
          </div>

          <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
            LabSync automatically checks Room, Teacher, and Class Cohort across overlapping slots so two classes never collide.
          </p>
        </div>
      </div>

      {/* Scenario C: Built-in Safety & Offline Policies Explained */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 bg-zinc-50/60 dark:bg-zinc-900/40 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGuardTopic('recess')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
              guardTopic === 'recess'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <CalendarOff className="h-3.5 w-3.5" />
            <span>Holiday &amp; Recess Card</span>
          </button>
          <button
            type="button"
            onClick={() => setGuardTopic('hold')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
              guardTopic === 'hold'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>10-Min Upcoming Hold</span>
          </button>
          <button
            type="button"
            onClick={() => setGuardTopic('offline')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
              guardTopic === 'offline'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline Queue Outbox</span>
          </button>
        </div>

        <div className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
          {guardTopic === 'recess' && (
            <span>
              <strong>Why Cockpit hides seats on holidays/Saturdays:</strong> When campus holiday policy or weekly recess matches today&apos;s date, attendance saving pauses automatically so fake holiday absences are never recorded. Switch to <em>Baseline Seating</em> to prep room plans anytime.
            </span>
          )}
          {guardTopic === 'hold' && (
            <span>
              <strong>Why early attendance unlocks 10 minutes before bell:</strong> Upcoming practical slots stay on standby until 10 minutes before start time so you never accidentally take roll-call for an afternoon class too early.
            </span>
          )}
          {guardTopic === 'offline' && (
            <span>
              <strong>What happens if Wi-Fi drops inside the lab:</strong> Logs &amp; attendance submitted while offline queue safely in your browser IndexedDB Outbox with idempotency keys and auto-sync without duplicates once signal returns.
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
