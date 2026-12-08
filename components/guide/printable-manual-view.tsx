'use client'

import React from 'react'
import Link from 'next/link'
import {
  BookOpen,
  ArrowUpRight,
  Sparkles,
  Smartphone,
  AlertTriangle,
  FileSpreadsheet,
  CheckCircle2,
  Printer,
} from 'lucide-react'
import PrintLayout from '@/components/print/print-layout'
import { AnnotatedScreenshot } from '@/components/guide/annotated-screenshot'
import { INSTITUTION_CONFIG } from '@/lib/institution'
import {
  MANUAL_ROLE_META,
  ROLE_WORKFLOW_LOOPS,
  MANUAL_BADGE_CHEATSHEET,
  MANUAL_SHORTCUTS,
  MANUAL_FAQS,
  ROLE_CAPABILITIES,
  PRINT_EXPORT_GUIDE,
  DESK_CHEAT_SHEET_SECTIONS,
  getCardsForRole,
  type ManualPrintEdition,
  type ManualRoleFilter,
} from '@/lib/manual/manual-content'

interface PrintableManualViewProps {
  edition: ManualPrintEdition
}

const EDITIONS: ManualPrintEdition[] = [
  'teacher',
  'lab_incharge',
  'hod',
  'super_admin',
  'all',
  'desk-card',
]

export function PrintableManualView({ edition }: PrintableManualViewProps) {
  const isDeskCard = edition === 'desk-card'
  const roleKey: ManualRoleFilter = isDeskCard ? 'teacher' : edition
  const cards = getCardsForRole(roleKey)
  const meta = MANUAL_ROLE_META[edition]
  const loopNodes = ROLE_WORKFLOW_LOOPS[roleKey] || ROLE_WORKFLOW_LOOPS.all
  const faqs = MANUAL_FAQS.filter(
    (faq) => roleKey === 'all' || faq.roles.includes(roleKey) || faq.roles.includes('all')
  )

  return (
    <div className="space-y-4">
      {/* Interactive Edition Selector Toolbar (Hidden during Print / PDF Save) */}
      <div className="max-w-7xl mx-auto px-1 print:hidden">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold mr-1">
              Print Edition:
            </span>
            {EDITIONS.map((ed) => {
              const active = ed === edition
              return (
                <Link
                  key={ed}
                  href={`/print/manual?edition=${ed}`}
                  className={`px-3 py-1.5 min-h-[38px] inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  {ed === 'desk-card' && <Printer className="h-3.5 w-3.5" />}
                  <span>{MANUAL_ROLE_META[ed].fieldGuideLabel}</span>
                </Link>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Enable Background graphics before Save as PDF.</span>
            <Link
              href={`/guide?role=${roleKey}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:text-indigo-600"
            >
              <span>Interactive Studio</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <PrintLayout
        title={`${meta.fieldGuideLabel} — LabSync LIMS`}
        subtitle={
          isDeskCard
            ? 'Single-Page Printable Lab Podium Reference Card'
            : 'Zero-Knowledge Visual Atlas · Desktop, Modals & Mobile (393px)'
        }
        documentTitleBadge={`${meta.fieldGuideLabel} · LIMS-MAN-V2`}
        defaultOrientation="portrait"
        hideSignatories={true}
        showDensityToggle={false}
        backHref={`/guide?role=${roleKey}`}
        backLabel="Back to Interactive Studio"
      >
        {isDeskCard ? (
          /* ================================================================
             1-PAGE A4 LAB DESK CHEAT SHEET (Formatted for Laminating at Podium)
             ================================================================ */
          <section className="space-y-3 print:space-y-2.5">
            <div className="border border-zinc-300 rounded-xl p-3 bg-zinc-50 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700">
                  Podium Quick-Reference Sheet · Laminate &amp; Keep at Desk
                </div>
                <h2 className="text-lg font-heading font-extrabold text-zinc-900">
                  LabSync Daily Quick Card — {INSTITUTION_CONFIG.name}
                </h2>
              </div>
              <div className="text-right font-mono text-[10px] text-zinc-600">
                <div>Full Visual Atlas: /guide</div>
                <div>Projector Display: /computer-lab/projector</div>
              </div>
            </div>

            {/* Compact 4-Step Flow Vector Strip */}
            <div className="border border-zinc-200 rounded-xl p-2.5 bg-white">
              <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Everyday 4-Step Practical Workflow
              </div>
              <svg
                viewBox="0 0 800 84"
                className="w-full h-auto"
                role="img"
                aria-label="4-step podium quick flow"
              >
                {ROLE_WORKFLOW_LOOPS.teacher.map((node, idx) => {
                  const x = idx * 202 + 8
                  return (
                    <g key={node.step}>
                      <rect
                        x={x}
                        y={6}
                        width={176}
                        height={70}
                        rx={10}
                        fill="#F8FAFC"
                        stroke="#CBD5E1"
                        strokeWidth={1.5}
                      />
                      <circle cx={x + 20} cy={24} r={10} fill="#4F46E5" />
                      <text
                        x={x + 20}
                        y={28}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {node.step}
                      </text>
                      <text x={x + 36} y={28} fill="#64748B" fontSize="9" fontFamily="monospace">
                        {node.route}
                      </text>
                      <text
                        x={x + 12}
                        y={49}
                        fill="#0F172A"
                        fontSize="11.5"
                        fontWeight="700"
                        fontFamily="sans-serif"
                      >
                        {node.title}
                      </text>
                      <text x={x + 12} y={64} fill="#475569" fontSize="9.5" fontFamily="sans-serif">
                        {node.subtitle}
                      </text>
                      {idx < 3 && (
                        <path
                          d={`M ${x + 180} 41 L ${x + 198} 41`}
                          stroke="#4F46E5"
                          strokeWidth={2}
                          strokeLinecap="round"
                        />
                      )}
                    </g>
                  )
                })}
              </svg>
            </div>

            {/* 3 Compact Bento Columns Fitting 1 A4 Sheet */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DESK_CHEAT_SHEET_SECTIONS.map((sec) => (
                <div
                  key={sec.title}
                  className="border border-zinc-200 rounded-xl p-2.5 bg-zinc-50/70 space-y-1.5"
                >
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700 border-b border-zinc-200 pb-1">
                    {sec.title}
                  </div>
                  <div className="space-y-1.5">
                    {sec.items.map((item) => (
                      <div key={item.label} className="text-[10px] leading-snug">
                        <div className="font-bold text-zinc-900 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                          <span>{item.label}</span>
                        </div>
                        <p className="text-zinc-600 pl-4">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Compact Bottom Directory Row */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="border border-zinc-200 rounded-xl p-2.5 bg-white space-y-1">
                <div className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-zinc-600">
                  All 5 Printable A4 Registers
                </div>
                {PRINT_EXPORT_GUIDE.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 text-[9.5px] border-b last:border-b-0 border-zinc-100 pb-0.5"
                  >
                    <span className="font-semibold text-zinc-800">{s.title}</span>
                    <span className="font-mono text-indigo-700 shrink-0">{s.route}</span>
                  </div>
                ))}
              </div>

              <div className="border border-zinc-200 rounded-xl p-2.5 bg-white space-y-1">
                <div className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-zinc-600">
                  Student Kiosks &amp; Mobile Shortcuts
                </div>
                <div className="text-[9.5px] text-zinc-700 space-y-1">
                  <div>
                    <strong>Student PC Portal:</strong> <code>/terminal/[code]</code> (zero student login; raises amber Help Beacons onto Cockpit &amp; Projector).
                  </div>
                  <div>
                    <strong>Mobile Aisle Roll-Call:</strong> On <code>393px</code> phone, tap <em>Aisle Deck</em> inside <code>/computer-lab</code> to mark rows with one thumb.
                  </div>
                  <div>
                    <strong>Need Help Anytime?</strong> Look for the compact <code>? Guide</code> pill in top toolbars or press <code>Ctrl + K</code> to jump.
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* ================================================================
             FULL CHAPTERED ROLE FIELD BOOK (/print/manual)
             ================================================================ */
          <>
            {/* COVER & TABLE OF CONTENTS */}
            <section className="space-y-4 pb-6 border-b border-zinc-300 print:break-after-page">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-50 border border-zinc-200 rounded-xl p-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Illustrated Handbook · {INSTITUTION_CONFIG.name}</span>
                  </div>
                  <h2 className="text-2xl font-heading font-extrabold text-zinc-900 tracking-tight">
                    {meta.fieldGuideLabel}
                  </h2>
                  <p className="text-xs text-zinc-600 max-w-2xl">{meta.description}</p>
                </div>

                <div className="text-right space-y-0.5 text-[10px] font-mono text-zinc-500">
                  <div>{cards.length} Visual Chapters</div>
                  <div>Role-Authentic Screens + Modals + 393px Mobile</div>
                  <div>Click Blue TOC Links in PDF</div>
                </div>
              </div>

              {/* Inline Vector 4-Step Visual Workflow Loop */}
              <div className="border border-zinc-200 rounded-xl p-3.5 bg-white">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 mb-2">
                  Core 4-Step Visual Workflow
                </div>
                <svg
                  viewBox="0 0 800 105"
                  className="w-full h-auto"
                  role="img"
                  aria-label="4-step LabSync workflow flow diagram"
                >
                  {loopNodes.map((node, idx) => {
                    const x = idx * 202 + 8
                    return (
                      <g key={node.step}>
                        <rect
                          x={x}
                          y={10}
                          width={176}
                          height={84}
                          rx={12}
                          fill="#F8FAFC"
                          stroke="#CBD5E1"
                          strokeWidth={1.5}
                        />
                        <circle cx={x + 22} cy={30} r={11} fill="#4F46E5" />
                        <text
                          x={x + 22}
                          y={34}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {node.step}
                        </text>
                        <text
                          x={x + 40}
                          y={34}
                          fill="#64748B"
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {node.route}
                        </text>
                        <text
                          x={x + 14}
                          y={58}
                          fill="#0F172A"
                          fontSize="12"
                          fontWeight="700"
                          fontFamily="sans-serif"
                        >
                          {node.title}
                        </text>
                        <text
                          x={x + 14}
                          y={76}
                          fill="#475569"
                          fontSize="10"
                          fontFamily="sans-serif"
                        >
                          {node.subtitle}
                        </text>
                        {idx < loopNodes.length - 1 && (
                          <path
                            d={`M ${x + 180} 52 L ${x + 198} 52`}
                            stroke="#4F46E5"
                            strokeWidth={2}
                            strokeLinecap="round"
                          />
                        )}
                      </g>
                    )
                  })}
                </svg>
              </div>

              {/* Native PDF Anchor Table of Contents (2 Columns) */}
              <div className="border border-zinc-200 rounded-xl p-3.5 bg-zinc-50/70">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-600 mb-2">
                  Contents — Click Any Chapter Below to Jump Inside PDF
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {cards.map((card, i) => (
                    <a
                      key={card.id}
                      href={`#sec-${card.id}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-[11px] hover:border-indigo-400"
                    >
                      <span className="font-semibold text-zinc-900 truncate">
                        <span className="font-mono text-indigo-700 mr-1.5">
                          {String(i + 1).padStart(2, '0')}.
                        </span>
                        {card.title}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500 shrink-0">
                        {card.stages.length} views · {card.primaryRoute.href}
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Quick Role Permissions + Badge Legend Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-zinc-200 rounded-xl p-3 bg-white space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                    Who Can Do What? (Quick Scope)
                  </div>
                  <div className="space-y-1">
                    {ROLE_CAPABILITIES.map((row) => (
                      <div
                        key={row.capability}
                        className="flex items-center justify-between gap-2 text-[10px] border-b last:border-b-0 border-zinc-100 pb-1"
                      >
                        <span className="font-semibold text-zinc-800">{row.capability}</span>
                        <span className="font-mono text-indigo-700 shrink-0">{row.whereHref}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-zinc-200 rounded-xl p-3 bg-white space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                    10-Second UI Color Key
                  </div>
                  <div className="space-y-1">
                    {MANUAL_BADGE_CHEATSHEET.map((item) => (
                      <div key={item.id} className="flex items-center gap-2 text-[10px]">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold border shrink-0 ${item.badgeClass}`}
                        >
                          {item.pillText}
                        </span>
                        <span className="text-zinc-600 truncate">{item.meaning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* VISUAL CHAPTER SPREADS */}
            <div className="space-y-8 pt-2">
              {cards.map((card, idx) => (
                <article
                  key={card.id}
                  id={`sec-${card.id}`}
                  className="space-y-4 pb-6 border-b border-zinc-300 last:border-b-0"
                >
                  {/* Spread Header */}
                  <div className="flex items-baseline justify-between gap-3 border-b border-zinc-200 pb-2 print:break-inside-avoid">
                    <div>
                      <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700">
                        <span>Chapter {String(idx + 1).padStart(2, '0')}</span>
                        <span>·</span>
                        <span>{card.roleBadge}</span>
                        <span>·</span>
                        <span>{card.stages.length} Annotated Screens</span>
                      </div>
                      <h3 className="text-lg font-heading font-bold text-zinc-900 mt-0.5">
                        {card.title}
                      </h3>
                      <p className="text-[11px] text-zinc-600">{card.tagline}</p>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-100 border border-zinc-300 text-zinc-800 shrink-0">
                      {card.primaryRoute.href}
                    </span>
                  </div>

                  {/* Storyboard Stage Spreads (Eager Load + Sync Decode for Print Safety) */}
                  <div className="space-y-5">
                    {card.stages.map((stage) => (
                      <div
                        key={stage.id}
                        className="space-y-2 border border-zinc-200 rounded-xl p-3 bg-white print:break-inside-avoid"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-heading font-bold text-zinc-900">
                            {stage.label}
                          </span>
                          <span className="text-zinc-500">{stage.summary}</span>
                        </div>

                        <AnnotatedScreenshot
                          src={stage.src}
                          alt={stage.alt}
                          routeBadge={card.primaryRoute.href}
                          pins={stage.pins}
                          variant={stage.variant}
                          mode="print"
                          showLegendBelow={true}
                          compactFrameClassName={
                            stage.variant === 'mobile'
                              ? 'max-w-[205px] mx-auto'
                              : 'max-w-[630px] mx-auto'
                          }
                        />
                      </div>
                    ))}
                  </div>

                  {/* Procedure, Field Inputs & Guard Explanations */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 print:break-inside-avoid">
                    <div className="border border-zinc-200 rounded-lg p-2.5 bg-zinc-50/80 space-y-1">
                      <div className="text-[10px] font-mono font-bold uppercase text-indigo-700">
                        Step-by-Step Procedure
                      </div>
                      {card.procedureSteps.map((ps) => (
                        <div key={ps.step} className="text-[10px] leading-snug text-zinc-700">
                          <span className="font-bold text-zinc-900">
                            {ps.step}. {ps.title}:{' '}
                          </span>
                          {ps.detail}
                        </div>
                      ))}
                    </div>

                    <div className="border border-zinc-200 rounded-lg p-2.5 bg-zinc-50/80 space-y-1">
                      <div className="text-[10px] font-mono font-bold uppercase text-emerald-700">
                        Key Fields &amp; Mobile Tip
                      </div>
                      {card.fieldInputs.map((fi) => (
                        <div key={fi.field} className="text-[10px] leading-snug text-zinc-700">
                          <span className="font-bold text-zinc-900">{fi.field}: </span>
                          {fi.inputRule}{' '}
                          <span className="font-mono text-[9px] text-zinc-500">({fi.example})</span>
                        </div>
                      ))}
                      <div className="pt-1 border-t border-zinc-200 text-[10px] leading-snug text-sky-900 flex items-start gap-1">
                        <Smartphone className="h-3 w-3 shrink-0 mt-0.5 text-sky-700" />
                        <span>{card.mobileTip}</span>
                      </div>
                    </div>

                    <div className="border border-amber-200 rounded-lg p-2.5 bg-amber-50/60 space-y-1">
                      <div className="text-[10px] font-mono font-bold uppercase text-amber-800 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        <span>Why Blocked / Locked?</span>
                      </div>
                      {card.guardRules.map((gr) => (
                        <div key={gr.condition} className="text-[10px] leading-snug text-zinc-700">
                          <div className="font-bold text-zinc-900">{gr.condition}</div>
                          <div>{gr.reason}</div>
                          <div className="text-emerald-800 font-medium">
                            Fix: {gr.howToUnblock}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Companion Modules */}
                  {card.companionActions && card.companionActions.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 print:break-inside-avoid">
                      {card.companionActions.map((comp) => (
                        <div
                          key={comp.title}
                          className="flex items-start gap-2 border border-zinc-200 rounded-lg p-2 bg-zinc-50/70"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                          <div className="text-[10px]">
                            <div className="font-bold text-zinc-900">
                              {comp.title}{' '}
                              <span className="font-mono font-normal text-indigo-700">
                                ({comp.route})
                              </span>
                            </div>
                            <div className="text-zinc-600 leading-snug">{comp.actionLine}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {/* BACK REFERENCE: PRINT SHEETS, SHORTCUTS & FAQS */}
            <section className="mt-6 pt-4 border-t border-zinc-300 space-y-4 print:break-inside-avoid">
              <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50/70 space-y-2">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-700 flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-700" />
                  <span>5 Official A4 Print Sheets &amp; Excel/CSV Exports</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {PRINT_EXPORT_GUIDE.map((sheet) => (
                    <div
                      key={sheet.id}
                      className="bg-white border border-zinc-200 rounded-lg p-2 text-[10px]"
                    >
                      <div className="font-bold text-zinc-900 flex items-center justify-between gap-2">
                        <span>{sheet.title}</span>
                        <span className="font-mono text-indigo-700">{sheet.route}</span>
                      </div>
                      <div className="text-zinc-600 mt-0.5">
                        {sheet.orientation} · {sheet.exportFormats} — {sheet.whenToUse}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-5 border border-zinc-200 rounded-xl p-3 bg-zinc-50/70 space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-600">
                    Keyboard &amp; Navigation Shortcuts
                  </div>
                  {MANUAL_SHORTCUTS.map((sc) => (
                    <div
                      key={sc.keys}
                      className="flex items-center justify-between gap-2 text-[11px] border-b last:border-b-0 border-zinc-200 pb-1"
                    >
                      <span className="text-zinc-700">{sc.action}</span>
                      <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-white border border-zinc-300 text-zinc-900 shrink-0">
                        {sc.keys}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="sm:col-span-7 border border-zinc-200 rounded-xl p-3 bg-zinc-50/70 space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-600">
                    Quick Troubleshooting Answers
                  </div>
                  {faqs.map((faq) => (
                    <div
                      key={faq.id}
                      className="text-[11px] pb-1 border-b last:border-b-0 border-zinc-200"
                    >
                      <div className="font-bold text-zinc-900">{faq.question}</div>
                      <div className="text-zinc-600">{faq.answer}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </PrintLayout>
    </div>
  )
}
