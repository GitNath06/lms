'use client'

import React from 'react'
import {
  Terminal,
  Atom,
  FlaskRound,
  Users,
  Clock,
  ArrowUpRight,
  Plus,
  Building2,
} from 'lucide-react'
import type { MasterRoutineItem } from '@/lib/master-data'
import { useInfrastructureState } from '@/hooks/use-infrastructure-state'
import type { LabFacilityItem } from '@/hooks/use-infrastructure-state'

interface LiveLabPodsProps {
  activeSessions: MasterRoutineItem[]
  onOpenSession: (session: MasterRoutineItem) => void
  onQuickBook: (lab: LabFacilityItem) => void
}

function getLabIcon(type: string) {
  if (type === 'physics_lab') return Atom
  if (type === 'chemistry_lab') return FlaskRound
  return Terminal
}

export default function LiveLabPods({
  activeSessions,
  onOpenSession,
  onQuickBook,
}: LiveLabPodsProps) {
  const { labs, isLoading } = useInfrastructureState()
  const displayLabs = labs.filter(
    (lab) => lab.status === 'Operational' || lab.status === 'Under Maintenance'
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <h3 className="text-xs font-mono font-bold tracking-wider text-zinc-900 dark:text-zinc-100 uppercase">
            Facility Telemetry // Live Room Occupancy
          </h3>
        </div>
        <span className="text-[11px] text-zinc-400 font-mono">Real-time status</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {isLoading && displayLabs.length === 0 ? (
          <div className="py-4 text-center text-xs text-zinc-500">Loading facility data...</div>
        ) : displayLabs.length === 0 ? (
          <div className="py-4 text-center text-xs text-zinc-500">No facilities are configured.</div>
        ) : displayLabs.map((lab) => {
          const Icon = getLabIcon(lab.type)
          const isMaintenance = lab.status === 'Under Maintenance'
          const activeSessionInLab = activeSessions.find(
            (s) =>
              !isMaintenance &&
              (s.labKey === lab.id ||
                s.secondaryLabKey === lab.id ||
                s.lab?.toLowerCase() === lab.name.toLowerCase() ||
                s.secondaryLab?.toLowerCase() === lab.name.toLowerCase())
          )

          const isOccupied = !!activeSessionInLab

          return (
            <div
              key={lab.id}
              className={`glass-card rounded-xl p-4 transition-all duration-200 flex flex-col justify-between ${
                isOccupied
                  ? 'border-emerald-500/50 dark:border-emerald-500/40 shadow-xs'
                  : 'hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-400 font-mono font-bold">
                        {lab.code}
                      </div>
                      <h4 className="text-xs font-bold font-heading text-zinc-950 dark:text-white tracking-tight">
                        {lab.name}
                      </h4>
                    </div>
                  </div>

                  {/* Hardware Status LED */}
                  {isMaintenance ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      Under Maintenance
                    </span>
                  ) : isOccupied ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                      OCCUPIED
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
                      AVAILABLE
                    </span>
                  )}
                </div>

                {/* Session Details or Free State */}
                {isOccupied && activeSessionInLab ? (
                  <div className="my-2 p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-zinc-700/60 space-y-1 font-sans text-xs">
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{activeSessionInLab.timeSlot}</span>
                      <div className="flex items-center gap-1.5">
                        {activeSessionInLab.isDualLab && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[9.5px] font-sans font-semibold flex items-center gap-1">
                            <Building2 className="h-2.5 w-2.5 text-indigo-500" />
                            Multi-Lab
                          </span>
                        )}
                        <span className="font-bold text-zinc-800 dark:text-zinc-200">
                          {activeSessionInLab.grade}
                        </span>
                      </div>
                    </div>
                    <div className="font-bold text-zinc-950 dark:text-white truncate font-sans">
                      {activeSessionInLab.subjectCode} — {activeSessionInLab.subjectTitle}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Faculty: <strong>{activeSessionInLab.teacher}</strong>
                    </div>
                  </div>
                ) : isMaintenance ? (
                  <div className="my-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 font-mono">
                    Booking suspended during maintenance.
                  </div>
                ) : (
                  <div className="my-2 p-2.5 rounded-lg bg-zinc-50/50 dark:bg-zinc-900/30 border border-dashed border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-400 font-mono flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    <span>Facility open for practical sessions.</span>
                  </div>
                )}
              </div>

              {/* Footer Specs & Quick Actions */}
              <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-1">
                <span className="flex items-center gap-1">
                  <Users className="h-3 w-3 text-zinc-400" />
                  Capacity: {lab.capacity > 0 ? lab.capacity : 'Not configured'}
                </span>

                {isOccupied && activeSessionInLab ? (
                  <button
                    onClick={() => onOpenSession(activeSessionInLab)}
                    className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-0.5 hover:underline cursor-pointer"
                  >
                    <span>Record Log</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                ) : isMaintenance ? (
                  <span className="text-zinc-400 font-bold">Booking suspended</span>
                ) : (
                  <button
                    onClick={() => onQuickBook(lab)}
                    className="text-zinc-700 dark:text-zinc-300 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Quick Book</span>
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
