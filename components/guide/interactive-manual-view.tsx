'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
  BookOpen,
  Printer,
  Search,
  X,
  ArrowUpRight,
  Sparkles,
  Keyboard,
  HelpCircle,
  Shield,
  GraduationCap,
  Microscope,
  Landmark,
  Layers,
  FileDown,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Compass,
  CheckCircle2,
  Circle,
  Smartphone,
  Monitor,
  ListChecks,
  AlertTriangle,
  FileSpreadsheet,
  Target,
  Users,
  Check,
  LayoutGrid,
  Columns2,
  Film,
  Image as ImageIcon,
} from 'lucide-react'
import { AnnotatedScreenshot } from '@/components/guide/annotated-screenshot'
import { ManualVideoDemoPlayer } from '@/components/guide/manual-video-player'
import {
  RollCallThresholdSandbox,
  GuardAndLockSandbox,
} from '@/components/guide/manual-practice-sandboxes'
import {
  MANUAL_ROLE_META,
  ROLE_WORKFLOW_LOOPS,
  MANUAL_BADGE_CHEATSHEET,
  MANUAL_SHORTCUTS,
  MANUAL_FAQS,
  BEGINNER_GOALS,
  ROLE_CHECKLISTS,
  ROLE_CAPABILITIES,
  PRINT_EXPORT_GUIDE,
  filterManualCards,
  type ManualRoleFilter,
  type ManualVisualCard,
} from '@/lib/manual/manual-content'

interface InteractiveManualViewProps {
  initialRole: ManualRoleFilter
  initialChapter?: string | null
  userName?: string | null
  isPending?: boolean
}

const ROLE_ORDER: ManualRoleFilter[] = ['teacher', 'lab_incharge', 'hod', 'super_admin', 'all']

function getRoleIcon(role: ManualRoleFilter) {
  switch (role) {
    case 'teacher':
      return GraduationCap
    case 'lab_incharge':
      return Microscope
    case 'hod':
      return Landmark
    case 'super_admin':
      return Shield
    default:
      return Layers
  }
}

function getRoleAccent(role: ManualRoleFilter) {
  switch (role) {
    case 'teacher':
      return {
        pill: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
        activeBtn: 'bg-teal-600 text-white border-teal-600 shadow-sm',
        bar: 'bg-teal-500',
      }
    case 'lab_incharge':
      return {
        pill: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
        activeBtn: 'bg-indigo-600 text-white border-indigo-600 shadow-sm',
        bar: 'bg-indigo-500',
      }
    case 'hod':
      return {
        pill: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
        activeBtn: 'bg-violet-600 text-white border-violet-600 shadow-sm',
        bar: 'bg-violet-500',
      }
    case 'super_admin':
      return {
        pill: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        activeBtn: 'bg-amber-600 text-white border-amber-600 shadow-sm',
        bar: 'bg-amber-500',
      }
    default:
      return {
        pill: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
        activeBtn: 'bg-indigo-600 text-white border-indigo-600 shadow-sm',
        bar: 'bg-indigo-500',
      }
  }
}

export function InteractiveManualView({
  initialRole,
  initialChapter = null,
  userName,
  isPending = false,
}: InteractiveManualViewProps) {
  const [selectedRole, setSelectedRole] = useState<ManualRoleFilter>(initialRole || 'teacher')
  const [searchQuery, setSearchQuery] = useState('')
  const [studioMode, setStudioMode] = useState<'focused' | 'all'>('focused')
  const [focusedCardId, setFocusedCardId] = useState<string>(initialChapter || 'visual-orientation')
  const [activePins, setActivePins] = useState<Record<string, number | null>>({})
  const [activeStages, setActiveStages] = useState<Record<string, string>>({})
  const [activeMediaTab, setActiveMediaTab] = useState<Record<string, 'video' | 'pictures'>>({})
  const [activeInfoTab, setActiveInfoTab] = useState<Record<string, 'recipe' | 'fields' | 'guards'>>({})
  const [isChecklistOpen, setIsChecklistOpen] = useState(false)
  const [isSandboxesOpen, setIsSandboxesOpen] = useState(true)
  const [completedChecklistIds, setCompletedChecklistIds] = useState<string[]>([])
  const [masteredChapterIds, setMasteredChapterIds] = useState<string[]>([])

  const roleMeta = MANUAL_ROLE_META[selectedRole]
  const roleAccent = getRoleAccent(selectedRole)
  const workflowNodes = ROLE_WORKFLOW_LOOPS[selectedRole] || ROLE_WORKFLOW_LOOPS.all
  const roleChecklist = ROLE_CHECKLISTS[selectedRole] || ROLE_CHECKLISTS.all

  useEffect(() => {
    try {
      const checklistSaved = window.localStorage.getItem(`labsync_manual_checklist_${selectedRole}`)
      setCompletedChecklistIds(checklistSaved ? (JSON.parse(checklistSaved) as string[]) : [])
      const masteredSaved = window.localStorage.getItem(`labsync_manual_mastered_${selectedRole}`)
      setMasteredChapterIds(masteredSaved ? (JSON.parse(masteredSaved) as string[]) : [])
    } catch {
      setCompletedChecklistIds([])
      setMasteredChapterIds([])
    }
  }, [selectedRole])

  const filteredCards = useMemo(
    () => filterManualCards(selectedRole, searchQuery),
    [selectedRole, searchQuery]
  )

  // Keep focused chapter synchronized cleanly when role/search filters change or initialChapter arrives
  useEffect(() => {
    if (filteredCards.length === 0) return
    if (initialChapter && filteredCards.some((c) => c.id === initialChapter)) {
      setFocusedCardId(initialChapter)
      return
    }
    if (!filteredCards.some((c) => c.id === focusedCardId)) {
      setFocusedCardId(filteredCards[0].id)
    }
  }, [filteredCards, focusedCardId, initialChapter])

  const toggleChecklistItem = (itemId: string) => {
    setCompletedChecklistIds((prev) => {
      const next = prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
      try {
        window.localStorage.setItem(`labsync_manual_checklist_${selectedRole}`, JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const toggleMasteredChapter = (cardId: string) => {
    setMasteredChapterIds((prev) => {
      const next = prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
      try {
        window.localStorage.setItem(`labsync_manual_mastered_${selectedRole}`, JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const filteredGoals = useMemo(
    () =>
      BEGINNER_GOALS.filter(
        (g) => selectedRole === 'all' || g.roles.includes(selectedRole) || g.roles.includes('all')
      ),
    [selectedRole]
  )

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return MANUAL_FAQS.filter((faq) => {
      const roleMatch =
        selectedRole === 'all' || faq.roles.includes(selectedRole) || faq.roles.includes('all')
      if (!roleMatch) return false
      if (!q) return true
      return faq.question.toLowerCase().includes(q) || faq.answer.toLowerCase().includes(q)
    })
  }, [selectedRole, searchQuery])

  const jumpToChapter = (cardId: string, stageId?: string) => {
    setFocusedCardId(cardId)
    if (stageId) {
      setActiveMediaTab((prev) => ({ ...prev, [cardId]: 'pictures' }))
      setActiveStages((prev) => ({ ...prev, [cardId]: stageId }))
      setActivePins((prev) => ({ ...prev, [cardId]: null }))
    }
    if (studioMode === 'all') {
      window.setTimeout(() => {
        document.getElementById(cardId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 40)
    } else {
      window.setTimeout(() => {
        document.getElementById('studio-stage-anchor')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 40)
    }
  }

  const getActiveStage = (card: ManualVisualCard) => {
    const selectedId = activeStages[card.id]
    return card.stages.find((s) => s.id === selectedId) || card.stages[0]
  }

  const activeCardsToDisplay = useMemo(() => {
    if (searchQuery.trim().length > 0 || studioMode === 'all') {
      return filteredCards
    }
    const found = filteredCards.find((c) => c.id === focusedCardId) || filteredCards[0]
    return found ? [found] : []
  }, [filteredCards, focusedCardId, studioMode, searchQuery])

  const currentFocusIndex = Math.max(
    0,
    filteredCards.findIndex((c) => c.id === (activeCardsToDisplay[0]?.id || ''))
  )

  const masteredCount = filteredCards.filter((c) => masteredChapterIds.includes(c.id)).length
  const masteryPct =
    filteredCards.length > 0 ? Math.round((masteredCount / filteredCards.length) * 100) : 0
  const checklistDoneCount = roleChecklist.filter((item) =>
    completedChecklistIds.includes(item.id)
  ).length

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-28 md:pb-8 space-y-5 overflow-x-hidden">
      {/* Top Interactive Product Studio Header */}
      <section className="glass-card rounded-2xl p-4 sm:p-6 border border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider border ${roleAccent.pill}`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Interactive Product Studio
              </span>
              {userName && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                  Hi, {userName}
                </span>
              )}
              {isPending && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Pending Approval · Read-Only Studio
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-heading font-extrabold tracking-tight text-zinc-900 dark:text-white">
              {roleMeta.label}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-3xl">
              {roleMeta.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/print/manual?edition=desk-card"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-indigo-500/60 transition-colors"
            >
              <Printer className="h-4 w-4 text-indigo-500" />
              <span>1-Page Desk Card</span>
            </Link>

            <Link
              href={`/print/manual?edition=${selectedRole}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors"
            >
              <FileDown className="h-4 w-4" />
              <span>Download Visual PDF</span>
            </Link>
          </div>
        </div>

        {/* Role Selector + Search + Studio Layout Mode Switch */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-zinc-200 dark:border-zinc-800/80">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 no-scrollbar"
            role="tablist"
            aria-label="Filter studio guide by institutional role"
          >
            {ROLE_ORDER.map((roleKey) => {
              const Icon = getRoleIcon(roleKey)
              const active = selectedRole === roleKey
              const accent = getRoleAccent(roleKey)
              const label = MANUAL_ROLE_META[roleKey].shortLabel
              return (
                <button
                  key={roleKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedRole(roleKey)
                    setActivePins({})
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-semibold whitespace-nowrap transition-colors border ${
                    active
                      ? accent.activeBtn
                      : 'bg-zinc-100/80 dark:bg-zinc-900/70 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Focused Chapter Studio vs All Chapters Mode */}
            <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
              <button
                type="button"
                onClick={() => setStudioMode('focused')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                  studioMode === 'focused'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5 text-indigo-500" />
                <span>Focused Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                  studioMode === 'all'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 text-indigo-500" />
                <span>All Chapters ({filteredCards.length})</span>
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search screens, modals, Excel, Dual-OTP..."
                aria-label="Search visual guide chapters and steps"
                className="w-full pl-9 pr-9 py-2 min-h-[44px] text-xs sm:text-sm rounded-xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* "I Want To..." Natural-Language Quick Jumps */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-indigo-500" />
            <h2 className="text-xs sm:text-sm font-heading font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
              I Want To... (Instant Screen Jump)
            </h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            Jump right to the exact tab or modal you need
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {filteredGoals.map((goal) => (
            <button
              key={goal.id}
              type="button"
              onClick={() => jumpToChapter(goal.targetCardId, goal.targetStageId)}
              className="text-left p-3 min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/60 hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-all group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-heading font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                  {goal.goalTitle}
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-indigo-500" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                {goal.subtitle}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Main Sticky 2-Pane Interactive Product Studio */}
      <div id="studio-stage-anchor" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT STICKY CHAPTER RAIL (Desktop lg+) */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-3">
          <div className="glass-card rounded-2xl p-4 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-heading font-bold text-zinc-900 dark:text-white">
                <span>Chapter Mastery</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {masteredCount}/{filteredCards.length} ({masteryPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${roleAccent.bar}`}
                  style={{ width: `${masteryPct}%` }}
                />
              </div>
            </div>

            <nav aria-label="Manual chapter navigation" className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
              {filteredCards.map((card, i) => {
                const isSelected = activeCardsToDisplay.some((c) => c.id === card.id) &&
                  (studioMode === 'focused' ? focusedCardId === card.id : i === currentFocusIndex)
                const isMastered = masteredChapterIds.includes(card.id)
                const hasMobile = card.stages.some((s) => s.variant === 'mobile')

                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => jumpToChapter(card.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-xl border transition-all flex items-start gap-2 ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/10 text-zinc-950 dark:text-white'
                        : 'border-transparent hover:bg-zinc-100/80 dark:hover:bg-zinc-900/60 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {isMastered ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-zinc-200 dark:bg-zinc-800 text-[9px] font-mono font-bold">
                          {i + 1}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{card.title}</div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                        <span className="truncate">{card.primaryRoute.href}</span>
                        {hasMobile && <Smartphone className="h-2.5 w-2.5 text-sky-500 shrink-0" />}
                      </div>
                    </div>
                  </button>
                )
              })}
            </nav>
          </div>
        </aside>

        {/* RIGHT INTERACTIVE STUDIO WORKSPACE */}
        <div className="lg:col-span-9 min-w-0 space-y-5">
          {/* Compact Horizontal Chapter Rail for Mobile (< lg) */}
          {filteredCards.length > 0 && (
            <div className="lg:hidden glass-card rounded-2xl p-3 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                <span>
                  Chapter {currentFocusIndex + 1} of {filteredCards.length}
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                  {masteredCount}/{filteredCards.length} Mastered
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {filteredCards.map((card, i) => {
                  const active =
                    studioMode === 'focused'
                      ? (activeCardsToDisplay[0]?.id || '') === card.id
                      : i === currentFocusIndex
                  return (
                    <button
                      key={`mob-chap-${card.id}`}
                      type="button"
                      onClick={() => jumpToChapter(card.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                        active
                          ? roleAccent.activeBtn
                          : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <span className="font-mono text-[10px]">{i + 1}.</span>
                      <span>{card.title.split(':')[0].split(',')[0]}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Active Visual Chapter Deck / Cards */}
          {filteredCards.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center border border-zinc-200 dark:border-zinc-800 space-y-3">
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                No visual guide chapter matches &ldquo;{searchQuery}&rdquo; under {roleMeta.shortLabel}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedRole('all')
                }}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500"
              >
                Show All Modules
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {activeCardsToDisplay.map((card) => {
                const activeStage = getActiveStage(card)
                const activePin = activePins[card.id] ?? null
                const isMastered = masteredChapterIds.includes(card.id)
                const infoTab = activeInfoTab[card.id] || 'recipe'
                const mediaMode: 'video' | 'pictures' = card.video
                  ? activeMediaTab[card.id] || 'pictures'
                  : 'pictures'

                return (
                  <article
                    key={card.id}
                    id={card.id}
                    className="glass-card rounded-2xl p-4 sm:p-6 border border-zinc-200 dark:border-zinc-800 space-y-4 scroll-mt-20"
                  >
                    {/* Chapter Top Bar */}
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider border ${roleAccent.pill}`}
                          >
                            {card.roleBadge}
                          </span>
                          {card.shortcutPills.map((pill) => (
                            <span
                              key={pill}
                              className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-zinc-100 dark:bg-zinc-800/90 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700/70"
                            >
                              {pill}
                            </span>
                          ))}
                        </div>
                        <h2 className="text-lg sm:text-xl font-heading font-bold text-zinc-900 dark:text-white">
                          {card.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                          {card.tagline}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleMasteredChapter(card.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-semibold border transition-colors ${
                            isMastered
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                              : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-emerald-500/50'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isMastered ? 'Got It' : 'Mark Got It'}</span>
                        </button>

                        <Link
                          href={card.primaryRoute.href}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-indigo-600 dark:hover:bg-indigo-400 dark:hover:text-white transition-colors"
                        >
                          <span>{card.primaryRoute.label}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Media Mode Tabs: Annotated Pictures (default) vs Video Demo */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div
                        role="tablist"
                        aria-label={`Media mode for ${card.title}`}
                        className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={mediaMode === 'pictures'}
                          onClick={() =>
                            setActiveMediaTab((prev) => ({ ...prev, [card.id]: 'pictures' }))
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-all ${
                            mediaMode === 'pictures'
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                          }`}
                        >
                          <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>Annotated Pictures</span>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                              mediaMode === 'pictures'
                                ? 'bg-white/20 text-white'
                                : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {card.stages.length} views
                          </span>
                        </button>
                        {card.video && (
                          <button
                            type="button"
                            role="tab"
                            aria-selected={mediaMode === 'video'}
                            onClick={() =>
                              setActiveMediaTab((prev) => ({ ...prev, [card.id]: 'video' }))
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-all ${
                              mediaMode === 'video'
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                            }`}
                          >
                            <Film className="h-3.5 w-3.5 shrink-0" />
                            <span>Video Demo</span>
                            <span
                              className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                                mediaMode === 'video'
                                  ? 'bg-white/20 text-white'
                                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              MP4
                            </span>
                          </button>
                        )}
                      </div>

                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                        {mediaMode === 'video'
                          ? 'Real recorded workflow clip with scrub bar & Desktop/Mobile switch'
                          : 'Static labeled screenshots with numbered 1–4 control callouts'}
                      </span>
                    </div>

                    {mediaMode === 'video' && card.video ? (
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                        <div className="xl:col-span-8 min-w-0">
                          <ManualVideoDemoPlayer
                            title={card.title}
                            routeBadge={card.primaryRoute.href}
                            video={card.video}
                          />
                        </div>

                        {/* Synchronized Walkthrough Highlights & Quick Picture Jump */}
                        <div className="xl:col-span-4 space-y-2.5 min-w-0">
                          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                            Key Controls Shown in Clip
                          </div>

                          <div className="space-y-1.5">
                            {activeStage.pins.map((pin) => (
                              <div
                                key={`vid-key-${activeStage.id}-${pin.number}`}
                                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 p-2.5 flex items-start gap-2.5"
                              >
                                <span className="h-5 w-5 rounded-full shrink-0 flex items-center justify-center text-[11px] font-mono font-bold tabular-nums bg-indigo-600 text-white">
                                  {pin.number}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                      {pin.title}
                                    </span>
                                    {pin.shortcutPill && (
                                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0">
                                        {pin.shortcutPill}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                                    {pin.description}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setActiveMediaTab((prev) => ({ ...prev, [card.id]: 'pictures' }))
                            }
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200 hover:border-indigo-500/50 transition-colors"
                          >
                            <ImageIcon className="h-3.5 w-3.5 text-indigo-500" />
                            <span>Switch to Pin-by-Pin Pictures ({card.stages.length})</span>
                          </button>

                          <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-start gap-2">
                            <Smartphone className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                            <p className="text-[11px] text-sky-900 dark:text-sky-200 leading-snug">
                              <span className="font-bold">On Mobile (393px): </span>
                              {card.mobileTip}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Multi-Stage Storyboard Switcher Tabs */}
                        {card.stages.length > 1 && (
                          <div className="space-y-1.5">
                            <div
                              className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
                              role="tablist"
                              aria-label={`Storyboard views for ${card.title}`}
                            >
                              {card.stages.map((stage) => {
                                const isStageActive = activeStage.id === stage.id
                                return (
                                  <button
                                    key={stage.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={isStageActive}
                                    onClick={() => {
                                      setActiveStages((prev) => ({ ...prev, [card.id]: stage.id }))
                                      setActivePins((prev) => ({ ...prev, [card.id]: null }))
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                                      isStageActive
                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                        : 'bg-zinc-100/80 dark:bg-zinc-900/70 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/40'
                                    }`}
                                  >
                                    {stage.variant === 'mobile' ? (
                                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                                    ) : (
                                      <Monitor className="h-3.5 w-3.5 shrink-0 opacity-75" />
                                    )}
                                    <span>{stage.label}</span>
                                  </button>
                                )
                              })}
                            </div>
                            <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                              {activeStage.summary}
                            </p>
                          </div>
                        )}

                        {/* Visual Split: Annotated Pictures + Synchronized Pin Legend */}
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                          <div className="xl:col-span-8 min-w-0">
                            <AnnotatedScreenshot
                              src={activeStage.src}
                              alt={activeStage.alt}
                              routeBadge={card.primaryRoute.href}
                              pins={activeStage.pins}
                              variant={activeStage.variant}
                              mode="interactive"
                              activePinNumber={activePin}
                              onPinChange={(num) =>
                                setActivePins((prev) => ({ ...prev, [card.id]: num }))
                              }
                              walkthroughStages={card.stages}
                              activeStageId={activeStage.id}
                              onStageChange={(stId) =>
                                setActiveStages((prev) => ({ ...prev, [card.id]: stId }))
                              }
                              showLegendBelow={false}
                            />
                          </div>

                          {/* Synchronized Pin Callout Keys */}
                          <div className="xl:col-span-4 space-y-2 min-w-0">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                              Annotated Hotspots · Tap Pin to Inspect
                            </div>
                            {activeStage.pins.map((pin) => {
                              const isSelected = activePin === pin.number
                              return (
                                <button
                                  key={`${activeStage.id}-pin-${pin.number}`}
                                  type="button"
                                  onMouseEnter={() =>
                                    setActivePins((prev) => ({ ...prev, [card.id]: pin.number }))
                                  }
                                  onMouseLeave={() =>
                                    setActivePins((prev) => ({ ...prev, [card.id]: null }))
                                  }
                                  onClick={() =>
                                    setActivePins((prev) => ({
                                      ...prev,
                                      [card.id]: prev[card.id] === pin.number ? null : pin.number,
                                    }))
                                  }
                                  className={`w-full text-left p-2.5 min-h-[44px] rounded-xl border transition-all flex items-start gap-2.5 ${
                                    isSelected
                                      ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-indigo-500/40'
                                  }`}
                                >
                                  <span
                                    className={`h-6 w-6 rounded-full shrink-0 flex items-center justify-center text-xs font-mono font-bold tabular-nums transition-colors ${
                                      isSelected
                                        ? 'bg-amber-400 text-zinc-950'
                                        : 'bg-zinc-900 dark:bg-zinc-700 text-white'
                                    }`}
                                  >
                                    {pin.number}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                        {pin.title}
                                      </span>
                                      {pin.shortcutPill && (
                                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0">
                                          {pin.shortcutPill}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                                      {pin.description}
                                    </p>
                                  </div>
                                </button>
                              )
                            })}

                            {card.video && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveMediaTab((prev) => ({ ...prev, [card.id]: 'video' }))
                                }
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200 hover:border-indigo-500/50 transition-colors"
                              >
                                <Film className="h-3.5 w-3.5 text-indigo-500" />
                                <span>Watch Recorded Video</span>
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                  MP4
                                </span>
                              </button>
                            )}

                            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-start gap-2">
                              <Smartphone className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                              <p className="text-[11px] text-sky-900 dark:text-sky-200 leading-snug">
                                <span className="font-bold">On Mobile (393px): </span>
                                {card.mobileTip}
                              </p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* Clean 3-Tab Reference Tray (Step-by-Step Recipe | Fields | Why Locked?) */}
                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 overflow-hidden">
                      <div className="flex items-center gap-1 p-1.5 border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto no-scrollbar">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveInfoTab((prev) => ({ ...prev, [card.id]: 'recipe' }))
                          }
                          className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                            infoTab === 'recipe'
                              ? 'bg-white dark:bg-zinc-950 text-indigo-600 dark:text-indigo-400 shadow-2xs border border-zinc-200 dark:border-zinc-700'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                          }`}
                        >
                          1. Step-by-Step Procedure
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveInfoTab((prev) => ({ ...prev, [card.id]: 'fields' }))
                          }
                          className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                            infoTab === 'fields'
                              ? 'bg-white dark:bg-zinc-950 text-emerald-600 dark:text-emerald-400 shadow-2xs border border-zinc-200 dark:border-zinc-700'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                          }`}
                        >
                          2. What Goes Into Fields?
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveInfoTab((prev) => ({ ...prev, [card.id]: 'guards' }))
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                            infoTab === 'guards'
                              ? 'bg-white dark:bg-zinc-950 text-amber-600 dark:text-amber-400 shadow-2xs border border-zinc-200 dark:border-zinc-700'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                          }`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>3. Why Is This Locked?</span>
                        </button>
                      </div>

                      <div className="p-3.5">
                        {infoTab === 'recipe' && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {card.procedureSteps.map((ps) => (
                              <div
                                key={ps.step}
                                className="p-3 rounded-xl bg-white dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-1"
                              >
                                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                  <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-1">
                                    {ps.step}.
                                  </span>
                                  {ps.title}
                                </div>
                                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                                  {ps.detail}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {infoTab === 'fields' && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {card.fieldInputs.map((fi) => (
                              <div
                                key={fi.field}
                                className="p-3 rounded-xl bg-white dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                    {fi.field}
                                  </span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                    {fi.example}
                                  </span>
                                </div>
                                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 leading-snug">
                                  {fi.inputRule}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {infoTab === 'guards' && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {card.guardRules.map((gr) => (
                              <div
                                key={gr.condition}
                                className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/25 space-y-1"
                              >
                                <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                                  {gr.condition}
                                </div>
                                <p className="text-[11px] text-zinc-700 dark:text-zinc-300 leading-snug">
                                  <span className="font-semibold">Why: </span>
                                  {gr.reason}
                                </p>
                                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 leading-snug">
                                  <span className="font-semibold">Fix: </span>
                                  {gr.howToUnblock}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Companion Modules Strip */}
                    {card.companionActions && card.companionActions.length > 0 && (
                      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {card.companionActions.map((comp) => (
                          <Link
                            key={comp.title}
                            href={comp.route}
                            className="group flex items-center justify-between gap-3 p-3 min-h-[44px] rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/60 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <Sparkles className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                                <span className="text-xs font-heading font-bold text-zinc-900 dark:text-zinc-100 truncate">
                                  {comp.title}
                                </span>
                                {comp.badge && (
                                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                    {comp.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                                {comp.actionLine}
                              </p>
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-zinc-400 group-hover:text-indigo-500 shrink-0" />
                          </Link>
                        ))}
                      </div>
                    )}

                    {/* Focused Studio Prev / Next Stepping Footer */}
                    {studioMode === 'focused' && searchQuery.trim().length === 0 && filteredCards.length > 1 && (
                      <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={currentFocusIndex === 0}
                          onClick={() => {
                            const prevCard = filteredCards[currentFocusIndex - 1]
                            if (prevCard) jumpToChapter(prevCard.id)
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 disabled:opacity-40 hover:border-indigo-500/50 transition-colors"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          <span>Previous</span>
                        </button>

                        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                          Chapter {currentFocusIndex + 1} / {filteredCards.length}
                        </span>

                        <button
                          type="button"
                          disabled={currentFocusIndex >= filteredCards.length - 1}
                          onClick={() => {
                            const nextCard = filteredCards[currentFocusIndex + 1]
                            if (nextCard) jumpToChapter(nextCard.id)
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 transition-colors"
                        >
                          <span className="truncate max-w-[140px] sm:max-w-[220px]">
                            Next:{' '}
                            {filteredCards[currentFocusIndex + 1]?.title.split(',')[0] || 'End'}
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0" />
                        </button>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}

          {/* Hands-On Interactive Mini-Sandboxes Section */}
          <section className="space-y-3">
            <button
              type="button"
              onClick={() => setIsSandboxesOpen((v) => !v)}
              aria-expanded={isSandboxesOpen}
              className="w-full glass-card rounded-2xl px-4 py-3 min-h-[48px] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                <span className="text-xs sm:text-sm font-heading font-bold text-zinc-900 dark:text-white">
                  Hands-On Practice Sandboxes (Try Roll-Call Colors &amp; Guards Risk-Free)
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-zinc-400 transition-transform ${
                  isSandboxesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isSandboxesOpen && (
              <div className="space-y-4">
                <RollCallThresholdSandbox />
                <GuardAndLockSandbox />
              </div>
            )}
          </section>

          {/* Collapsible First-Day Interactive Onboarding Checklist */}
          <section className="glass-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsChecklistOpen((prev) => !prev)}
              aria-expanded={isChecklistOpen}
              className="w-full px-4 sm:px-5 py-3.5 min-h-[48px] flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <ListChecks className="h-4 w-4 text-emerald-500 shrink-0" />
                <div>
                  <h2 className="text-xs sm:text-sm font-heading font-bold text-zinc-900 dark:text-zinc-100">
                    My First-Day Interactive Checklist ({roleMeta.shortLabel})
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Saved automatically in your browser as you try each live workflow
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 tabular-nums">
                  {checklistDoneCount} / {roleChecklist.length} Done
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-zinc-400 transition-transform ${
                    isChecklistOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isChecklistOpen && (
              <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-zinc-200 dark:border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {roleChecklist.map((item) => {
                  const checked = completedChecklistIds.includes(item.id)
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                        checked
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-zinc-50/70 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleChecklistItem(item.id)}
                        className="flex items-center gap-2.5 text-left min-h-[40px] flex-1"
                      >
                        {checked ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-zinc-400 shrink-0" />
                        )}
                        <span
                          className={`text-xs font-medium ${
                            checked
                              ? 'line-through text-zinc-500 dark:text-zinc-400'
                              : 'text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                      <Link
                        href={item.routeHref}
                        className="px-2 py-1 rounded-lg text-[10px] font-mono font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 shrink-0"
                      >
                        Try It
                      </Link>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* 4-Step Visual Workflow Map */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-indigo-500" />
            <h2 className="text-xs sm:text-sm font-heading font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              4-Step {roleMeta.shortLabel} Workflow Map
            </h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hidden sm:inline">
            Follow left-to-right or tap a step
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {workflowNodes.map((node, index) => (
            <button
              key={`${selectedRole}-${node.step}`}
              type="button"
              onClick={() => jumpToChapter(node.targetCardId)}
              className="group relative text-left p-3 min-h-[44px] rounded-xl bg-zinc-50/90 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-mono font-bold tabular-nums">
                  {node.step}
                </span>
                <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 group-hover:text-indigo-500 truncate">
                  {node.route}
                </span>
              </div>
              <div className="mt-2 font-heading font-bold text-xs sm:text-sm text-zinc-900 dark:text-white flex items-center justify-between gap-1">
                <span className="truncate">{node.title}</span>
                {index < workflowNodes.length - 1 && (
                  <ChevronRight className="h-3.5 w-3.5 text-zinc-400 hidden lg:inline shrink-0" />
                )}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                {node.subtitle}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* All 5 Official A4 Print Sheets & Exports Chooser */}
      <section className="glass-card rounded-2xl p-4 sm:p-6 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm sm:text-base font-heading font-bold text-zinc-900 dark:text-white">
              Which A4 Print Sheet or Excel Export Should I Pick?
            </h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            5 Printable School Registers
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {PRINT_EXPORT_GUIDE.map((sheet) => (
            <Link
              key={sheet.id}
              href={sheet.route}
              className="group p-3.5 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/60 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-heading font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                  {sheet.title}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 group-hover:text-indigo-500 shrink-0" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                  {sheet.orientation}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  {sheet.exportFormats}
                </span>
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                {sheet.whenToUse}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Who Can Do What? Role Permissions Guide */}
      <section className="glass-card rounded-2xl p-4 sm:p-6 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm sm:text-base font-heading font-bold text-zinc-900 dark:text-white">
            Who Can Do What? (Role Permissions Reference)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="py-2 pr-3 font-bold">Module / Task</th>
                <th className="py-2 px-3 font-bold">Teacher</th>
                <th className="py-2 px-3 font-bold">Lab In-Charge</th>
                <th className="py-2 px-3 font-bold">Head of Dept</th>
                <th className="py-2 px-3 font-bold">Super Admin</th>
                <th className="py-2 pl-3 font-bold text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {ROLE_CAPABILITIES.map((row) => (
                <tr key={row.capability} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                  <td className="py-2.5 pr-3 font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                    {row.capability}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                    {row.teacher}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                    {row.lab_incharge}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                    {row.hod}
                  </td>
                  <td className="py-2.5 px-3 text-indigo-600 dark:text-indigo-400 font-medium whitespace-nowrap">
                    {row.super_admin}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <Link
                      href={row.whereHref}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <span>{row.whereHref}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 10-Second UI Color & Badge Cheat-Sheet */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <h2 className="text-xs sm:text-sm font-heading font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
          10-Second Status &amp; Attendance Badge Key
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {MANUAL_BADGE_CHEATSHEET.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-1.5"
            >
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${item.badgeClass}`}
              >
                {item.dotClass && (
                  <span className={`h-1.5 w-1.5 rounded-full ${item.dotClass}`} />
                )}
                {item.pillText}
              </span>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                {item.meaning}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Shortcuts & Quick Answers Footer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-indigo-500" />
            <h2 className="text-xs sm:text-sm font-heading font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              Speed Shortcuts
            </h2>
          </div>
          <div className="space-y-2">
            {MANUAL_SHORTCUTS.map((sc) => (
              <div
                key={sc.keys}
                className="flex items-center justify-between gap-2 py-1.5 border-b last:border-b-0 border-zinc-200/70 dark:border-zinc-800/70"
              >
                <span className="text-xs text-zinc-700 dark:text-zinc-300">{sc.action}</span>
                <kbd className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 shrink-0">
                  {sc.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 glass-card rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-indigo-500" />
            <h2 className="text-xs sm:text-sm font-heading font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              Quick Answers for Beginners
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredFaqs.map((faq) => (
              <div
                key={faq.id}
                className="p-3 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-1"
              >
                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                  {faq.question}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                  {faq.answer}
                </p>
                {faq.relatedHref && (
                  <Link
                    href={faq.relatedHref}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline pt-0.5"
                  >
                    <span>Open module</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
