import type { ScreenshotCalloutPin } from '@/components/guide/annotated-screenshot'
import type { ManualVideoTrack } from '@/components/guide/manual-video-player'

export type ManualRoleKey = 'teacher' | 'lab_incharge' | 'hod' | 'super_admin'
export type ManualRoleFilter = 'all' | ManualRoleKey
export type ManualPrintEdition = ManualRoleFilter | 'desk-card'

export interface ManualWorkflowNode {
  step: number
  title: string
  route: string
  targetCardId: string
  subtitle: string
}

export interface ManualCompanionAction {
  title: string
  route: string
  actionLine: string // <= 15 words
  badge?: string
}

export interface ManualRouteRef {
  label: string
  href: string
}

export interface ManualStoryboardStage {
  id: string
  label: string
  summary: string
  src: string
  alt: string
  variant: 'desktop' | 'mobile'
  pins: ScreenshotCalloutPin[]
}

export interface ManualProcedureStep {
  step: number
  title: string
  detail: string
}

export interface ManualFieldInput {
  field: string
  inputRule: string
  example: string
}

export interface ManualGuardRule {
  condition: string
  reason: string
  howToUnblock: string
}

export interface ManualVisualCard {
  id: string
  order: number
  role: ManualRoleFilter
  roleBadge: string
  workflowStep?: number
  title: string
  tagline: string // <= 18 words
  primaryRoute: ManualRouteRef
  shortcutPills: string[]
  keywords: string[]
  mobileTip: string
  screenshot: {
    src: string
    alt: string
    variant: 'desktop' | 'mobile'
    pins: ScreenshotCalloutPin[]
  }
  video?: ManualVideoTrack
  stages: ManualStoryboardStage[]
  procedureSteps: ManualProcedureStep[]
  fieldInputs: ManualFieldInput[]
  guardRules: ManualGuardRule[]
  companionActions?: ManualCompanionAction[]
}

export interface ManualBadgePillItem {
  id: string
  pillText: string
  meaning: string // <= 15 words
  badgeClass: string
  dotClass?: string
}

export interface ManualShortcut {
  keys: string
  action: string
  scope: string
}

export interface ManualFaqItem {
  id: string
  question: string
  answer: string // <= 18 words
  roles: ManualRoleFilter[]
  relatedHref?: string
}

export interface ManualBeginnerGoal {
  id: string
  goalTitle: string
  subtitle: string
  targetCardId: string
  targetStageId: string
  roles: ManualRoleFilter[]
  routeHref: string
}

export interface ManualChecklistItem {
  id: string
  label: string
  routeHref: string
}

export interface ManualCapabilityRow {
  capability: string
  teacher: string
  lab_incharge: string
  hod: string
  super_admin: string
  whereHref: string
}

export interface ManualPrintSheetGuide {
  id: string
  title: string
  route: string
  orientation: 'Landscape A4' | 'Portrait A4' | 'Switchable A4'
  audience: string
  whenToUse: string
  exportFormats: string
}

export interface DeskCheatCardSection {
  title: string
  items: { label: string; detail: string }[]
}

export const MANUAL_ROLE_META: Record<
  ManualPrintEdition,
  { label: string; fieldGuideLabel: string; shortLabel: string; description: string }
> = {
  all: {
    label: 'Complete System Visual Studio',
    fieldGuideLabel: 'Complete Visual Manual',
    shortLabel: 'All Modules',
    description:
      'Step-by-step interactive studio with Live Demo playback, practice sandboxes, modals, and 393px mobile guides.',
  },
  teacher: {
    label: 'Teacher Interactive Studio',
    fieldGuideLabel: 'Teacher Field Guide',
    shortLabel: 'Teacher',
    description:
      'Daily teaching flow: Sign-In, Weekly Timetable, Live Roll-Call, Session Logs, and Equipment Breakages.',
  },
  lab_incharge: {
    label: 'Lab In-Charge Operations Studio',
    fieldGuideLabel: 'Lab In-Charge Guide',
    shortLabel: 'Lab In-Charge',
    description:
      'Workstation floor triage, Baseline Seating, Wall Projector, Fleet Checklists, Student Terminals, and Print Sheets.',
  },
  hod: {
    label: 'HOD & Oversight Studio',
    fieldGuideLabel: 'HOD Guide',
    shortLabel: 'Head of Dept',
    description:
      'Escalated damage resolution, 75% attendance target tracking, syllabus progress, MTTR reliability, and school registers.',
  },
  super_admin: {
    label: 'Super Admin Control Studio',
    fieldGuideLabel: 'Admin Guide',
    shortLabel: 'Super Admin',
    description:
      'Precaution lock, bulk Excel rosters, Batch Photos, CAD Floor Architect, email logs, Audit Diffs, and Trash Restore.',
  },
  'desk-card': {
    label: '1-Page Lab Desk Cheat Sheet',
    fieldGuideLabel: '1-Page Desk Cheat Sheet',
    shortLabel: 'Desk Card',
    description:
      'Single-page laminated reference card built for the computer lab instructor podium.',
  },
}

/**
 * Swaps Chapter 1 (Command Dashboard) screenshot based on the active role tab
 * so Teacher, Lab In-Charge, HOD, and Admin each see their authentic greeting & permissions.
 */
export const ROLE_AUTHENTIC_DASHBOARD_SHOT: Record<
  ManualRoleFilter,
  { src: string; alt: string; greetingNote: string }
> = {
  all: {
    src: '/manual/11-dashboard-command.png',
    alt: 'Teacher Command Dashboard displaying Prakash Adhikari greeting, live slots, and room status',
    greetingNote: 'Captured using verified Prakash Adhikari (Teacher) view.',
  },
  teacher: {
    src: '/manual/11-dashboard-command.png',
    alt: 'Teacher Command Dashboard displaying Prakash Adhikari greeting, live slots, and room status',
    greetingNote: 'Role-authentic view logged in as Prakash Adhikari (Teacher).',
  },
  lab_incharge: {
    src: '/manual/35-dashboard-incharge.png',
    alt: 'Lab In-Charge Command Dashboard displaying Rajesh Sharma greeting, facility rooms, and incidents',
    greetingNote: 'Role-authentic view logged in as Rajesh Sharma (Lab In-Charge).',
  },
  hod: {
    src: '/manual/36-dashboard-hod.png',
    alt: 'HOD Command Dashboard displaying Head of Department greeting, attendance rate, and breakage alerts',
    greetingNote: 'Role-authentic view logged in as Head of Department (HOD).',
  },
  super_admin: {
    src: '/manual/37-dashboard-admin.png',
    alt: 'Super Admin Command Dashboard displaying full system operations and shortcuts',
    greetingNote: 'Role-authentic view logged in as System Super Administrator.',
  },
}

/**
 * Role-authentic video walkthroughs for Chapter 1 (Command Dashboard)
 * so every role watches a recording of their actual workspace.
 */
export const ROLE_AUTHENTIC_VIDEO_TRACKS: Record<ManualRoleFilter, ManualVideoTrack> = {
  all: {
    desktopSrc: '/manual/videos/01-teacher-dashboard-desktop.mp4',
    desktopPoster: '/manual/11-dashboard-command.png',
    desktopSummary:
      'Tour of the Teacher Command Dashboard, header Active Period pill, AD + BS dual clock, Live Lab cards, and Global Search.',
    mobileSrc: '/manual/videos/01-teacher-dashboard-mobile.mp4',
    mobilePoster: '/manual/29-dashboard-mobile.png',
    mobileSummary:
      'Mobile phone walkthrough: scrolling lab telemetry cards and tapping the 5-tab bottom navigation dock.',
  },
  teacher: {
    desktopSrc: '/manual/videos/01-teacher-dashboard-desktop.mp4',
    desktopPoster: '/manual/11-dashboard-command.png',
    desktopSummary:
      'Teacher workspace overview showing active period pill, live room telemetry, recent logs, and quick navigation.',
    mobileSrc: '/manual/videos/01-teacher-dashboard-mobile.mp4',
    mobilePoster: '/manual/29-dashboard-mobile.png',
    mobileSummary:
      'Mobile 393px dashboard walkthrough showing bottom navigation dock and scrollable lab cards.',
  },
  lab_incharge: {
    desktopSrc: '/manual/videos/01b-incharge-dashboard-desktop.mp4',
    desktopPoster: '/manual/35-dashboard-incharge.png',
    desktopSummary:
      'Lab In-Charge command screen highlighting workstation maintenance alerts, open facility rooms, and rapid triage links.',
    mobileSrc: '/manual/videos/01-teacher-dashboard-mobile.mp4',
    mobilePoster: '/manual/29-dashboard-mobile.png',
    mobileSummary:
      'Mobile command view showing fast switching across Cockpit, Logbook, Maintenance, and Guide tabs.',
  },
  hod: {
    desktopSrc: '/manual/videos/01c-hod-dashboard-desktop.mp4',
    desktopPoster: '/manual/36-dashboard-hod.png',
    desktopSummary:
      'HOD oversight dashboard reviewing attendance summary, escalated breakage alerts, and analytics access.',
    mobileSrc: '/manual/videos/01-teacher-dashboard-mobile.mp4',
    mobilePoster: '/manual/29-dashboard-mobile.png',
    mobileSummary:
      'Mobile oversight layout showing condensed summary cards and quick access to departmental registers.',
  },
  super_admin: {
    desktopSrc: '/manual/videos/01d-admin-dashboard-desktop.mp4',
    desktopPoster: '/manual/37-dashboard-admin.png',
    desktopSummary:
      'Super Admin control center showing system-wide telemetry, active header search, and quick admin links.',
    mobileSrc: '/manual/videos/01-teacher-dashboard-mobile.mp4',
    mobilePoster: '/manual/29-dashboard-mobile.png',
    mobileSummary:
      'Mobile system view with bottom navigation dock and instant switch into /admin controls.',
  },
}

/**
 * Canonical 25-clip MP4 recording catalog mapped across all 12 manual chapters.
 */
export const MANUAL_CHAPTER_VIDEO_TRACKS: Record<string, ManualVideoTrack> = {
  'visual-orientation': ROLE_AUTHENTIC_VIDEO_TRACKS.teacher,
  'visual-profile': {
    desktopSrc: '/manual/videos/02-profile-desktop.mp4',
    desktopPoster: '/manual/13-profile-scope.png',
    desktopSummary:
      'Inspecting assigned facility scope, opening Change Email Dual-OTP modal, and viewing password update controls.',
    mobileSrc: '/manual/videos/02-profile-mobile.mp4',
    mobilePoster: '/manual/30-profile-mobile.png',
    mobileSummary:
      'Phone view of /profile security and role identity cards with 44px touch targets.',
  },
  'visual-schedules': {
    desktopSrc: '/manual/videos/03-schedules-desktop.mp4',
    desktopPoster: '/manual/02-schedules-booking.png',
    desktopSummary:
      'Browsing Sunday–Friday routine grid, opening a scheduled lab slot, and inspecting extend double-period or edit modal controls.',
    mobileSrc: '/manual/videos/03-schedules-mobile.mp4',
    mobilePoster: '/manual/16-schedules-mobile.png',
    mobileSummary:
      'Day-by-day mobile timetable deck filtering today’s practical sessions cleanly on a 393px screen.',
  },
  'visual-cockpit': {
    desktopSrc: '/manual/videos/04-cockpit-desktop.mp4',
    desktopPoster: '/manual/03-live-lab-cockpit.png',
    desktopSummary:
      'Tapping live PC nodes for roll-call, checking attendance percentage pill updates, and opening Baseline Seating Plan.',
    mobileSrc: '/manual/videos/04-cockpit-mobile.mp4',
    mobilePoster: '/manual/04-mobile-aisle-deck.png',
    mobileSummary:
      'Using the mobile Tactical Aisle Deck on 393px phones to toggle student seats during lab rounds.',
  },
  'visual-logbook': {
    desktopSrc: '/manual/videos/05-records-desktop.mp4',
    desktopPoster: '/manual/05-practical-logbook.png',
    desktopSummary:
      'Filtering Practical Logbook sessions, switching between Active and Skipped views, and inspecting /records/new session submission.',
    mobileSrc: '/manual/videos/05-records-mobile.mp4',
    mobilePoster: '/manual/31-records-mobile.png',
    mobileSummary:
      'Scrolling card-based practical logs and filling mobile session attendance tally inputs on phone.',
  },
  'visual-incidents': {
    desktopSrc: '/manual/videos/06-incidents-desktop.mp4',
    desktopPoster: '/manual/06-incident-triage.png',
    desktopSummary:
      'Reviewing equipment breakage rows, opening the Log Incident modal, selecting severity/equipment, and checking status filters.',
    mobileSrc: '/manual/videos/06-incidents-mobile.mp4',
    mobilePoster: '/manual/32-incidents-mobile.png',
    mobileSummary:
      'Mobile breakage reporting workflow: opening the dialog, reviewing severity pills, and browsing hazard cards.',
  },
  'visual-maintenance': {
    desktopSrc: '/manual/videos/07-maintenance-desktop.mp4',
    desktopPoster: '/manual/07-maintenance-hub.png',
    desktopSummary:
      'Navigating Preventive Radar health percentages, toggling to Service History Logbook, and inspecting Fleet batch checklists.',
    mobileSrc: '/manual/videos/07-maintenance-mobile.mp4',
    mobilePoster: '/manual/33-maintenance-mobile.png',
    mobileSummary:
      'Mobile Maintenance Workbench checking overdue alerts, terminal checkboxes, and snooze controls.',
  },
  'visual-terminal': {
    desktopSrc: '/manual/videos/08-terminal-desktop.mp4',
    desktopPoster: '/manual/08-student-terminal.png',
    desktopSummary:
      'Opening the Student Kiosk gateway, choosing a workstation code (PC-01), and seeing the one-tap Assistance Beacon.',
  },
  'visual-analytics': {
    desktopSrc: '/manual/videos/09-analytics-desktop.mp4',
    desktopPoster: '/manual/09-analytics-targets.png',
    desktopSummary:
      'Inspecting 75% attendance target thresholds, student compliance tables, syllabus progress quotas, and workstation MTTR reliability.',
    mobileSrc: '/manual/videos/09-analytics-mobile.mp4',
    mobilePoster: '/manual/34-analytics-mobile.png',
    mobileSummary:
      'Mobile Analytics view swiping through target KPIs and lab reliability standings.',
  },
  'visual-print-exports': {
    desktopSrc: '/manual/videos/10-print-desktop.mp4',
    desktopPoster: '/manual/24-print-sheet-preview.png',
    desktopSummary:
      'Testing A4 Portrait/Landscape orientation, switching 2/3/4 official signature blocks, and inspecting export formats.',
    mobileSrc: '/manual/videos/10-print-mobile.mp4',
    mobilePoster: '/manual/39-print-mobile.png',
    mobileSummary:
      'Mobile Print Register toolbar ready to Save as PDF or share directly from mobile.',
  },
  'visual-admin-curriculum': {
    desktopSrc: '/manual/videos/11-admin-rosters-desktop.mp4',
    desktopPoster: '/manual/25-admin-curriculum-rosters.png',
    desktopSummary:
      'Navigating Tab 01 Access approvals & Precaution Guard, Tab 02 Curriculum rosters, Excel bulk importer modal, and batch photo matching.',
    mobileSrc: '/manual/videos/11-admin-rosters-mobile.mp4',
    mobilePoster: '/manual/38-admin-mobile.png',
    mobileSummary:
      'Mobile Super Admin console showing pinned Precaution Active safety lock and tab switcher.',
  },
  'visual-admin-infra': {
    desktopSrc: '/manual/videos/12-admin-ops-desktop.mp4',
    desktopPoster: '/manual/27-admin-facilities-cad.png',
    desktopSummary:
      'Opening Tab 03 CAD Floor Architect, Tab 04 Institutional Operations, Audit Trail JSONB Inspect Diff drawer, and Recycle Bin restore.',
  },
}

export const ROLE_WORKFLOW_LOOPS: Record<ManualRoleFilter, ManualWorkflowNode[]> = {
  teacher: [
    {
      step: 1,
      title: 'Check Timetable',
      route: '/schedules',
      targetCardId: 'visual-schedules',
      subtitle: 'Routine & Modals',
    },
    {
      step: 2,
      title: 'Live Lab Roll-Call',
      route: '/computer-lab',
      targetCardId: 'visual-cockpit',
      subtitle: 'Seat Tap or Mobile',
    },
    {
      step: 3,
      title: 'Submit Practical Log',
      route: '/records/new',
      targetCardId: 'visual-logbook',
      subtitle: 'Save & Submit Log',
    },
    {
      step: 4,
      title: 'Report Breakage',
      route: '/records/incidents',
      targetCardId: 'visual-incidents',
      subtitle: 'Photo & File',
    },
  ],
  lab_incharge: [
    {
      step: 1,
      title: 'Floor & Projector',
      route: '/computer-lab',
      targetCardId: 'visual-cockpit',
      subtitle: 'Triage & Wall Kiosk',
    },
    {
      step: 2,
      title: 'Fleet Maintenance',
      route: '/maintenance',
      targetCardId: 'visual-maintenance',
      subtitle: 'Checklists & Snooze',
    },
    {
      step: 3,
      title: 'Student Terminals',
      route: '/terminal',
      targetCardId: 'visual-terminal',
      subtitle: 'Help Beacon Gateway',
    },
    {
      step: 4,
      title: '5 A4 Print Sheets',
      route: '/print/records',
      targetCardId: 'visual-print-exports',
      subtitle: 'PDF & Excel Pack',
    },
  ],
  hod: [
    {
      step: 1,
      title: 'Verify Session Logs',
      route: '/records',
      targetCardId: 'visual-logbook',
      subtitle: 'Dual Sign-Off Audit',
    },
    {
      step: 2,
      title: 'Triage Escalations',
      route: '/records/incidents',
      targetCardId: 'visual-incidents',
      subtitle: 'Major Hazard Queue',
    },
    {
      step: 3,
      title: '75% Target & MTTR',
      route: '/analytics',
      targetCardId: 'visual-analytics',
      subtitle: 'Standing & Reliability',
    },
    {
      step: 4,
      title: 'School Registers',
      route: '/print/records',
      targetCardId: 'visual-print-exports',
      subtitle: 'Standard Signatories',
    },
  ],
  super_admin: [
    {
      step: 1,
      title: 'Identity & Approvals',
      route: '/admin',
      targetCardId: 'visual-admin-curriculum',
      subtitle: 'Roles & Precaution',
    },
    {
      step: 2,
      title: 'Rosters & Photos',
      route: '/admin?tab=curriculum',
      targetCardId: 'visual-admin-curriculum',
      subtitle: 'Excel & Promotion',
    },
    {
      step: 3,
      title: 'CAD Architect',
      route: '/admin?tab=facilities',
      targetCardId: 'visual-admin-infra',
      subtitle: 'Desks & Lab Agent',
    },
    {
      step: 4,
      title: 'Audit & Restore',
      route: '/admin?tab=operations',
      targetCardId: 'visual-admin-infra',
      subtitle: 'Diffs & Recycle Bin',
    },
  ],
  all: [
    {
      step: 1,
      title: 'Sign In & Timetable',
      route: '/schedules',
      targetCardId: 'visual-schedules',
      subtitle: 'Command & Schedule',
    },
    {
      step: 2,
      title: 'Live Cockpit & Mobile',
      route: '/computer-lab',
      targetCardId: 'visual-cockpit',
      subtitle: 'Seat & Aisle Flow',
    },
    {
      step: 3,
      title: 'Logbook & Breakages',
      route: '/records',
      targetCardId: 'visual-logbook',
      subtitle: 'Attendance & Evidence',
    },
    {
      step: 4,
      title: 'Fleet, Analytics & Admin',
      route: '/analytics',
      targetCardId: 'visual-analytics',
      subtitle: 'Targets, Print & Config',
    },
  ],
}

export const BEGINNER_GOALS: ManualBeginnerGoal[] = [
  {
    id: 'goal-rollcall',
    goalTitle: 'Take Class Roll-Call',
    subtitle: 'Tap workstation seats or swipe rows on mobile',
    targetCardId: 'visual-cockpit',
    targetStageId: 'cockpit-desktop',
    roles: ['teacher', 'lab_incharge', 'all'],
    routeHref: '/computer-lab',
  },
  {
    id: 'goal-submit-log',
    goalTitle: 'Submit a Practical Log',
    subtitle: 'Pick period chips, mark absentees, save in AD & BS',
    targetCardId: 'visual-logbook',
    targetStageId: 'logbook-form',
    roles: ['teacher', 'lab_incharge', 'all'],
    routeHref: '/records/new',
  },
  {
    id: 'goal-extend-period',
    goalTitle: 'Merge Double Period or Substitute',
    subtitle: 'Use Session Operations modal inside the weekly grid',
    targetCardId: 'visual-schedules',
    targetStageId: 'schedules-modal',
    roles: ['teacher', 'lab_incharge', 'super_admin', 'all'],
    routeHref: '/schedules',
  },
  {
    id: 'goal-report-damage',
    goalTitle: 'Report Broken Hardware',
    subtitle: 'Attach mobile photo and escalate major lab hazards',
    targetCardId: 'visual-incidents',
    targetStageId: 'incidents-modal',
    roles: ['teacher', 'lab_incharge', 'hod', 'all'],
    routeHref: '/records/incidents',
  },
  {
    id: 'goal-fleet-care',
    goalTitle: 'Run Fleet Care Checklist',
    subtitle: 'Batch update PC-01..PC-48 or snooze reminders',
    targetCardId: 'visual-maintenance',
    targetStageId: 'maintenance-fleet',
    roles: ['lab_incharge', 'super_admin', 'all'],
    routeHref: '/maintenance',
  },
  {
    id: 'goal-print-register',
    goalTitle: 'Print School Attendance Register',
    subtitle: 'Configure A4 signatures and export styled workbooks',
    targetCardId: 'visual-print-exports',
    targetStageId: 'print-preview',
    roles: ['teacher', 'lab_incharge', 'hod', 'super_admin', 'all'],
    routeHref: '/print/records',
  },
  {
    id: 'goal-import-excel',
    goalTitle: 'Import Students from Excel',
    subtitle: 'Unlock Precaution guard and batch upload spreadsheets',
    targetCardId: 'visual-admin-curriculum',
    targetStageId: 'admin-import',
    roles: ['super_admin', 'all'],
    routeHref: '/admin?tab=curriculum',
  },
  {
    id: 'goal-restore-trash',
    goalTitle: 'Inspect Audit Diffs or Restore',
    subtitle: 'Compare JSONB before/after snapshots and recover items',
    targetCardId: 'visual-admin-infra',
    targetStageId: 'admin-operations',
    roles: ['super_admin', 'all'],
    routeHref: '/admin?tab=operations',
  },
]

export const ROLE_CHECKLISTS: Record<ManualRoleFilter, ManualChecklistItem[]> = {
  teacher: [
    { id: 't-1', label: 'Confirm your subjects & email security in Profile', routeHref: '/profile' },
    { id: 't-2', label: 'Open Timetable and inspect today’s practical slots', routeHref: '/schedules' },
    { id: 't-3', label: 'Mark a roll-call in Live Cockpit (or mobile Aisle Deck)', routeHref: '/computer-lab' },
    { id: 't-4', label: 'Save & Submit a session log and verify AD + BS dates', routeHref: '/records/new' },
  ],
  lab_incharge: [
    { id: 'l-1', label: 'Review Baseline Seating chart & unassigned students', routeHref: '/computer-lab' },
    { id: 'l-2', label: 'Test Wall Projector mode before student batch entry', routeHref: '/computer-lab/projector' },
    { id: 'l-3', label: 'Run a Fleet Execution routine batch checklist', routeHref: '/maintenance' },
    { id: 'l-4', label: 'Verify Student Terminal kiosk beacons & print Seating Chart', routeHref: '/terminal' },
  ],
  hod: [
    { id: 'h-1', label: 'Audit Practical Logbook & pending dual sign-off remarks', routeHref: '/records' },
    { id: 'h-2', label: 'Review Major/Critical incidents escalated to HOD', routeHref: '/records/incidents' },
    { id: 'h-3', label: 'Check Class 11/12 75% attendance target alerts', routeHref: '/analytics' },
    { id: 'h-4', label: 'Export A4 School Attendance Register with 3-tier signatures', routeHref: '/print/records' },
  ],
  super_admin: [
    { id: 'a-1', label: 'Practice toggling Precaution Active safely before edits', routeHref: '/admin' },
    { id: 'a-2', label: 'Inspect Student Rosters, Excel Import & Batch Photo matcher', routeHref: '/admin?tab=curriculum' },
    { id: 'a-3', label: 'Verify CAD Floor Architect and Lab Agent download flow', routeHref: '/admin?tab=facilities' },
    { id: 'a-4', label: 'Inspect Holiday calendar, Audit Diffs & Recycle Bin restore', routeHref: '/admin?tab=operations' },
  ],
  all: [
    { id: 'all-1', label: 'Press Play Demo on Chapter 1 to watch interactive cursor walkthroughs', routeHref: '/' },
    { id: 'all-2', label: 'Try both Practice Sandboxes below to test colors & guards safely', routeHref: '/guide' },
    { id: 'all-3', label: 'Toggle Desktop vs Mobile (393px) on any chapter preview', routeHref: '/schedules' },
    { id: 'all-4', label: 'Print your role A4 handbook or 1-page Desk Cheat Sheet', routeHref: '/print/manual?edition=desk-card' },
  ],
}

export const ROLE_CAPABILITIES: ManualCapabilityRow[] = [
  {
    capability: 'Log Practicals & Roll-Call',
    teacher: 'Full (Own / Assigned)',
    lab_incharge: 'Full + Verify Remarks',
    hod: 'View & Audit All',
    super_admin: 'Full Override',
    whereHref: '/computer-lab',
  },
  {
    capability: 'Merge / Skip / Substitute Slots',
    teacher: 'Log / Skip / Extend',
    lab_incharge: 'Extend & Reassign',
    hod: 'Oversight View',
    super_admin: 'Full Edit & Delete',
    whereHref: '/schedules',
  },
  {
    capability: 'Fleet Maintenance & Snooze',
    teacher: 'Read-Only Health',
    lab_incharge: 'Execute, Certify, Snooze',
    hod: 'History Review',
    super_admin: 'Configure Plans & Run',
    whereHref: '/maintenance',
  },
  {
    capability: '75% Target & MTTR Biography',
    teacher: 'Subject Progress',
    lab_incharge: 'MTTR & Node Bio',
    hod: 'Full Cohort Audits',
    super_admin: 'All Academic Cycles',
    whereHref: '/analytics',
  },
  {
    capability: 'Rosters, CAD & Audit Diffs',
    teacher: 'No Access',
    lab_incharge: 'Assign Seats / Report Faults',
    hod: 'Department Audits',
    super_admin: 'Full Control (Unlock Guard)',
    whereHref: '/admin',
  },
]

export const PRINT_EXPORT_GUIDE: ManualPrintSheetGuide[] = [
  {
    id: 'print-daily',
    title: 'Daily Lab Operations Register',
    route: '/print/daily-log',
    orientation: 'Landscape A4',
    audience: 'Lab In-Charge & Principal Desk',
    whenToUse: 'End-of-day single-sheet register summarizing every period run today.',
    exportFormats: 'A4 Print PDF',
  },
  {
    id: 'print-records',
    title: 'School Attendance & Practical Register',
    route: '/print/records',
    orientation: 'Switchable A4',
    audience: 'School Auditors & HOD',
    whenToUse: 'Monthly or term-end attendance ledger with 2/3/4-tier signature blocks.',
    exportFormats: 'A4 Print PDF, Styled .xlsx, Raw .csv',
  },
  {
    id: 'print-incidents',
    title: 'Equipment Breakage & Hazard Register',
    route: '/print/incidents',
    orientation: 'Portrait A4',
    audience: 'HOD & Procurement Store',
    whenToUse: 'Term breakage accountability, severity trace, and repair audit trail.',
    exportFormats: 'A4 Print PDF',
  },
  {
    id: 'print-maintenance',
    title: 'Certified Maintenance Compliance Sheet',
    route: '/print/maintenance',
    orientation: 'Landscape A4',
    audience: 'Lab In-Charge & Infrastructure Inspect',
    whenToUse: 'Proof of completed PC servicing, deep cleans, and OS updates.',
    exportFormats: 'A4 Print PDF, Filtered .xlsx',
  },
  {
    id: 'print-seating',
    title: 'Official Lab Wall Seating Chart',
    route: '/print/seating-chart',
    orientation: 'Landscape A4',
    audience: 'Students & Practical Invigilators',
    whenToUse: 'Laminate and pin on the computer lab wall grouped by Rows A–H.',
    exportFormats: 'A4 Print PDF',
  },
]

export const DESK_CHEAT_SHEET_SECTIONS: DeskCheatCardSection[] = [
  {
    title: '4-Step Daily Class Flow',
    items: [
      { label: '1. Before Bell (/schedules)', detail: 'Check today slot, Extend 2nd period or pick Substitute if needed.' },
      { label: '2. Roll-Call (/computer-lab)', detail: 'Tap PCs (or mobile Aisle Deck) to flip Present/Absent; move Displaced students off broken seats.' },
      { label: '3. Submit Log (/records/new)', detail: 'Write practical experiment topic, verify auto-count & save in AD + B.S. date.' },
      { label: '4. Hardware Faults (/records/incidents)', detail: 'Snap mobile photo, pick Equipment name & severity, submit for repair.' },
    ],
  },
  {
    title: 'Why Is Something Locked or Missing?',
    items: [
      { label: 'Institutional Recess Card', detail: 'Saturdays, Sunday Week-Offs, and school holidays pause logs automatically.' },
      { label: '10-Min Upcoming Hold', detail: 'Roll-call opens cleanly 10 minutes before scheduled period start.' },
      { label: 'Precaution Active (Admin)', detail: 'Toggle Precaution Active off top-right in /admin to unlock Excel/Photo/CAD edits.' },
      { label: 'Offline Mode Queue', detail: 'No Wi-Fi? Logs queue safely in IndexedDB Outbox and sync when back online.' },
    ],
  },
  {
    title: 'Attendance Colors & Lab Podium Shortcuts',
    items: [
      { label: 'Optimal (>= 85%)', detail: 'Emerald green · Healthy practical engagement.' },
      { label: 'Normal (75% - 84%)', detail: 'Indigo neutral · Meets school 75% attendance target cleanly.' },
      { label: 'Below 75% Target', detail: 'Rose alert · Flagged early for teacher/HOD follow-up.' },
      { label: 'Speed Shortcuts', detail: 'Ctrl+K Search · Space+Drag Pan CAD · Wall Projector: /computer-lab/projector' },
    ],
  },
]

export const MANUAL_VISUAL_CARDS: ManualVisualCard[] = [
  // =========================================================================
  // 1. COMMAND CENTER, HEADER, MOBILE HOME & QUICK SIGN-IN
  // =========================================================================
  {
    id: 'visual-orientation',
    order: 1,
    role: 'all',
    roleBadge: '01 · Everyone',
    title: 'Command Dashboard, Top Bar & Quick Sign-In',
    tagline: 'Check live class status, Nepali B.S. date, rooms, mobile dock, and sign-in in seconds.',
    primaryRoute: { label: 'Open Command Dashboard', href: '/' },
    shortcutPills: ['Ctrl K Search', 'Live Status Dot', 'B.S. Miti'],
    keywords: ['dashboard', 'header', 'home', 'login', 'signin', 'signup', 'otp', 'nepali date', 'search', 'kpi', 'mobile'],
    mobileTip: 'On 393px phones, the 5-tab bottom dock stays pinned while KPIs stack cleanly above live rooms.',
    screenshot: {
      src: '/manual/11-dashboard-command.png',
      alt: 'Command Dashboard with today slots, live status, quick operations, and room availability',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 21,
          yPercent: 20,
          title: 'Daily KPI Cards',
          description: 'See total practical slots, live attendance rate, and logged count at a glance.',
          shortcutPill: 'KPI Strip',
        },
        {
          number: 2,
          xPercent: 46,
          yPercent: 36,
          title: 'Live Session & Feed Tabs',
          description: 'Track ongoing classes now or switch Upcoming, Pending, and Logged queues.',
          shortcutPill: 'Live Status',
        },
        {
          number: 3,
          xPercent: 84,
          yPercent: 20,
          title: 'Quick Operations Launchers',
          description: 'Jump in one click to New Session Log, Print Report, or Daily Register.',
          shortcutPill: 'Quick Actions',
        },
        {
          number: 4,
          xPercent: 84,
          yPercent: 64,
          title: 'Facility Rooms & Breakages',
          description: 'Spot free vs active rooms right now and inspect flagged equipment faults.',
          shortcutPill: 'Book Lab Slot',
        },
      ],
    },
    stages: [
      {
        id: 'orientation-dashboard',
        label: '1. Command Dashboard',
        summary: 'Role-tailored home view displaying live attendance, ongoing rooms, and pending queue.',
        src: '/manual/11-dashboard-command.png',
        alt: 'Command Dashboard overview',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 21,
            yPercent: 20,
            title: 'Daily KPI Cards',
            description: 'See total practical slots, live attendance rate, and logged count at a glance.',
            shortcutPill: 'KPI Strip',
          },
          {
            number: 2,
            xPercent: 46,
            yPercent: 36,
            title: 'Live Session & Feed Tabs',
            description: 'Track ongoing classes now or switch Upcoming, Pending, and Logged queues.',
            shortcutPill: 'Live Status',
          },
          {
            number: 3,
            xPercent: 84,
            yPercent: 20,
            title: 'Quick Operations Launchers',
            description: 'Jump in one click to New Session Log, Print Report, or Daily Register.',
            shortcutPill: 'Quick Actions',
          },
          {
            number: 4,
            xPercent: 84,
            yPercent: 64,
            title: 'Facility Rooms & Breakages',
            description: 'Spot free vs active rooms right now and inspect flagged equipment faults.',
            shortcutPill: 'Book Lab Slot',
          },
        ],
      },
      {
        id: 'orientation-header',
        label: '2. Top Period Header',
        summary: 'Always-visible period clock, Nepali Bikram Sambat date, quick search, and your role pill.',
        src: '/manual/01-header-orientation.png',
        alt: 'Top header bar showing Active Period, B.S. Date, Global Search, and Teacher Role menu',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 38,
            yPercent: 50,
            title: 'Active Period Clock',
            description: 'Live pill displays which institutional period is currently running across campus.',
            shortcutPill: 'Auto-Synced',
          },
          {
            number: 2,
            xPercent: 54,
            yPercent: 50,
            title: 'Nepali B.S. & A.D. Date',
            description: 'Shows converted Bikram Sambat Miti alongside Gregorian date for all registers.',
            shortcutPill: 'Dual Date',
          },
          {
            number: 3,
            xPercent: 80,
            yPercent: 50,
            title: 'Global Command Search',
            description: 'Jump instantly to any route, PC terminal, or practical sheet.',
            shortcutPill: 'Ctrl K',
          },
          {
            number: 4,
            xPercent: 96,
            yPercent: 50,
            title: 'Profile, Role & Guide Menu',
            description: 'Verify your role badge, green live heartbeat, dark theme, and Manual shortcut.',
            shortcutPill: 'Role Menu',
          },
        ],
      },
      {
        id: 'orientation-mobile',
        label: '3. On Mobile (393px)',
        summary: 'Clean single-column home cards paired with 5-tab thumb navigation at the bottom.',
        src: '/manual/29-dashboard-mobile.png',
        alt: '393px mobile view of Command Dashboard showing KPIs and bottom dock',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 4,
            title: 'Mobile Header & Avatar',
            description: 'Shows live B.S. date, notification bell, and your role profile shortcut.',
            shortcutPill: 'Top Bar',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 21,
            title: 'Compact KPI Strip',
            description: 'Check today practical slots and attendance rate cleanly without horizontal scroll.',
            shortcutPill: '2-Row KPI',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 58,
            title: 'Tap-to-Open Live Cards',
            description: 'Open ongoing or pending sessions with large thumb buttons right from class.',
            shortcutPill: 'Thumb Card',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 96,
            title: '5-Tab Bottom Dock',
            description: 'Switch Home, Timetable, Cockpit, Logs, or More menu in one tap.',
            shortcutPill: 'PWA Dock',
          },
        ],
      },
      {
        id: 'orientation-login',
        label: '4. Quick Sign-In & OTP',
        summary: 'Light, fast entry: sign in with verified email or request access with a 6-digit code.',
        src: '/manual/12-login-quick.png',
        alt: 'LabSync Sign In page with email, password, and Request Access option',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 74,
            yPercent: 30,
            title: 'Verified Institutional Email',
            description: 'Type the school email registered by your Super Admin or your own signup.',
            shortcutPill: 'Email',
          },
          {
            number: 2,
            xPercent: 74,
            yPercent: 41,
            title: 'Password & Self-Reset',
            description: 'Enter password or click Forgot Password to reset securely via inbox OTP.',
            shortcutPill: 'Security',
          },
          {
            number: 3,
            xPercent: 74,
            yPercent: 53,
            title: 'Sign In or Request Access',
            description: 'New staff click Request Access and confirm a 6-digit email OTP before approval.',
            shortcutPill: 'Sign Up',
          },
          {
            number: 4,
            xPercent: 74,
            yPercent: 83,
            title: 'Dev Evaluation Switcher',
            description: 'Local demo mode includes 1-tap Teacher, Lab In-Charge, and Admin sign-in.',
            shortcutPill: 'Dev Only',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Sign in & confirm your role badge',
        detail: 'Check the top-right chip after login to verify your assigned role (Teacher, Lab In-Charge, HOD, or Admin).',
      },
      {
        step: 2,
        title: 'Scan the Live Session banner first',
        detail: 'Before walking into the lab, glance at the center dashboard banner and room availability tiles.',
      },
      {
        step: 3,
        title: 'Use Pending tab to clear missed logs',
        detail: 'Click Pending in the center feed to finish roll-call or submit notes for earlier classes.',
      },
    ],
    fieldInputs: [
      { field: 'Work Email', inputRule: 'Valid email verified via 6-digit OTP on signup', example: 'teacher@rrl.edu.np' },
      { field: 'Command Search', inputRule: 'Matches routes, PCs (PC-12), batches, or manual items', example: 'Ctrl K -> PC-12' },
    ],
    guardRules: [
      {
        condition: 'Account shows Pending Approval banner',
        reason: 'New self-registered faculty can read this Manual in read-only mode while Admin approves access.',
        howToUnblock: 'Ask Super Admin to approve your account in /admin -> Tab 01 Identity & Access.',
      },
      {
        condition: 'Today shows Weekend / Holiday notice',
        reason: 'Calendar policy automatically pauses practical attendance on Saturdays, Sunday Week-Offs, and holidays.',
        howToUnblock: 'Admin manages official campus holiday entries in /admin -> Operations -> Academic Calendar.',
      },
    ],
    companionActions: [
      {
        title: 'Global Quick Search',
        route: '/',
        actionLine: 'Press Ctrl K anywhere to jump straight to any lab, route, or student PC.',
        badge: 'Shortcut',
      },
      {
        title: 'Pending Sign-Up Approval',
        route: '/login',
        actionLine: 'Confirm your 6-digit OTP during Request Access before waiting for Admin.',
        badge: 'Auth',
      },
    ],
  },

  // =========================================================================
  // 2. MY PROFILE, ASSIGNED SCOPE & DUAL-OTP SECURITY
  // =========================================================================
  {
    id: 'visual-profile',
    order: 2,
    role: 'all',
    roleBadge: '02 · Personal Settings',
    title: 'My Profile, Teaching Scope & Dual-OTP Security',
    tagline: 'Check assigned classes and subjects, update your avatar photo, and rotate emails securely.',
    primaryRoute: { label: 'Open My Profile', href: '/profile' },
    shortcutPills: ['Role Badge', 'Curriculum Scope', 'Dual-OTP Handshake'],
    keywords: ['profile', 'password', 'email change', 'otp', 'handshake', 'photo', 'subjects', 'role', 'mobile profile'],
    mobileTip: 'All three tabs (Identity, Security, Preferences) wrap cleanly on 393px phones with full avatar upload support.',
    screenshot: {
      src: '/manual/13-profile-scope.png',
      alt: 'Academic Profile Identity tab with photo upload, honorific, name, and curriculum scope',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 25,
          yPercent: 19,
          title: 'Identity / Security / Prefs Tabs',
          description: 'Switch cleanly between personal details, password plus Dual-OTP security, and preferences.',
          shortcutPill: '3 Tabs',
        },
        {
          number: 2,
          xPercent: 31,
          yPercent: 44,
          title: 'Avatar Upload & Cropper',
          description: 'Upload a sharp staff portrait photo displayed across session logs and rosters.',
          shortcutPill: 'Avatar',
        },
        {
          number: 3,
          xPercent: 35,
          yPercent: 61,
          title: 'Academic Title & Legal Name',
          description: 'Select honorific and enter your official name printed on A4 signature lines.',
          shortcutPill: 'Print Sign-Off',
        },
        {
          number: 4,
          xPercent: 46,
          yPercent: 72,
          title: 'Scope & Change Email Shortcut',
          description: 'Inspect Admin-mapped subjects below or click Change Email to launch Dual-OTP.',
          shortcutPill: 'Scope Edge',
        },
      ],
    },
    stages: [
      {
        id: 'profile-identity',
        label: '1. Identity & Scope',
        summary: 'Confirm your official print name, avatar photo, and Admin-mapped practical subjects.',
        src: '/manual/13-profile-scope.png',
        alt: 'Academic Profile Identity tab',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 25,
            yPercent: 19,
            title: 'Identity / Security / Prefs Tabs',
            description: 'Switch cleanly between personal details, password plus Dual-OTP security, and preferences.',
            shortcutPill: '3 Tabs',
          },
          {
            number: 2,
            xPercent: 31,
            yPercent: 44,
            title: 'Avatar Upload & Cropper',
            description: 'Upload a sharp staff portrait photo displayed across session logs and rosters.',
            shortcutPill: 'Avatar',
          },
          {
            number: 3,
            xPercent: 35,
            yPercent: 61,
            title: 'Academic Title & Legal Name',
            description: 'Select honorific and enter your official name printed on A4 signature lines.',
            shortcutPill: 'Print Sign-Off',
          },
          {
            number: 4,
            xPercent: 46,
            yPercent: 72,
            title: 'Scope & Change Email Shortcut',
            description: 'Inspect Admin-mapped subjects below or click Change Email to launch Dual-OTP.',
            shortcutPill: 'Scope Edge',
          },
        ],
      },
      {
        id: 'profile-security',
        label: '2. Password & Dual-OTP',
        summary: 'Reset password directly or swap email using both current and new inbox OTP codes.',
        src: '/manual/14-profile-security-otp.png',
        alt: 'Profile Security tab with Password Update and Dual-Channel Email Change Handshake',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 19,
            title: 'Security Settings Tab',
            description: 'Switch here whenever rotating your institutional password or email address.',
            shortcutPill: 'Security',
          },
          {
            number: 2,
            xPercent: 30,
            yPercent: 50,
            title: 'Password Policy Fields',
            description: 'Enter current password plus matching new password (minimum 8 characters).',
            shortcutPill: '8+ Chars',
          },
          {
            number: 3,
            xPercent: 14,
            yPercent: 71,
            title: 'Commit Password Update',
            description: 'Updates your login immediately without losing active practical logs or timetable.',
            shortcutPill: 'Instant Save',
          },
          {
            number: 4,
            xPercent: 84,
            yPercent: 84,
            title: '3-Step Dual-Channel Handshake',
            description: 'Verify codes sent to BOTH old and new inboxes before address switches over.',
            shortcutPill: 'Dual OTP',
          },
        ],
      },
      {
        id: 'profile-mobile',
        label: '3. On Mobile (393px)',
        summary: 'Update your staff portrait, bio, and password security cleanly from your smartphone.',
        src: '/manual/30-profile-mobile.png',
        alt: '393px mobile view of Profile screen',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 14,
            title: 'Role Header Card',
            description: 'Displays verified role badge and approval status cleanly on phone.',
            shortcutPill: 'Verified',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 29,
            title: 'Mobile Tab Pills',
            description: 'Tap Identity, Security, or Preferences comfortably with thumb-friendly sizing.',
            shortcutPill: 'Tabs',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 54,
            title: 'Camera / Photo Picker',
            description: 'Upload or snap a portrait directly from mobile storage into the cropper.',
            shortcutPill: 'Photo Upload',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: 'Safe Bottom Dock Clearance',
            description: 'Save buttons stay cleanly reachable above the 5-tab bottom navigation bar.',
            shortcutPill: 'Thumb Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Verify how your name prints on A4 registers',
        detail: 'Open Identity tab and check Academic Honorific + Full Legal Name—those appear on official school printouts.',
      },
      {
        step: 2,
        title: 'Change email safely via Dual-OTP',
        detail: 'In Security, type new email, enter the 6-digit code sent to your old inbox, then confirm the code in your new inbox.',
      },
    ],
    fieldInputs: [
      { field: 'Honorific & Legal Name', inputRule: 'Used directly on /print/records signature blocks', example: 'Mr. Prakash Adhikari' },
      { field: 'Dual-OTP Confirmation', inputRule: 'Checks BOTH old and new mailboxes sequentially', example: 'OTP A -> OTP B' },
    ],
    guardRules: [
      {
        condition: 'Assigned Curriculum box is empty',
        reason: 'Curriculum scope is read-only here so teachers cannot accidentally alter department allocations.',
        howToUnblock: 'Ask Super Admin to map subjects and classes to you under /admin -> Tab 02 Curriculum.',
      },
    ],
  },

  // =========================================================================
  // 3. WEEKLY TIMETABLE & SESSION OPERATIONS MODAL
  // =========================================================================
  {
    id: 'visual-schedules',
    order: 3,
    role: 'teacher',
    roleBadge: '03 · Step 1 · Teacher',
    workflowStep: 1,
    title: 'Weekly Timetable, Booking & Session Operations',
    tagline: 'Filter Sun–Fri practical periods, click any card to Log, Skip, Extend double slots, or Substitute.',
    primaryRoute: { label: 'Open Timetable Grid', href: '/schedules' },
    shortcutPills: ['Sun–Fri Grid', 'Double Period Merge', 'Triple-Collision Check'],
    keywords: ['timetable', 'schedule', 'book lab', 'extend', 'double period', 'merge', 'unmerge', 'substitute', 'skip', 'collision', 'mobile schedule'],
    mobileTip: 'On 393px mobile, slide the horizontal Lab Filter bar and tap any card button to launch Session Operations.',
    screenshot: {
      src: '/manual/02-schedules-booking.png',
      alt: 'Weekly Sunday to Friday timetable grid with Book Lab Slot button and My Sessions filter',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 61,
          yPercent: 6,
          title: 'My Sessions Quick Filter',
          description: 'Toggle My Sessions to hide other grades and show only classes assigned to you.',
          shortcutPill: 'Teacher Filter',
        },
        {
          number: 2,
          xPercent: 34,
          yPercent: 6,
          title: 'Facility Room Switcher',
          description: 'Filter timetable to Computer, Chemistry, Physics, or view All Labs combined.',
          shortcutPill: 'Room Filter',
        },
        {
          number: 3,
          xPercent: 73,
          yPercent: 30,
          title: 'Interactive Period Card',
          description: 'Click any block to open Session Operations: Log, Skip, Extend, or Substitute.',
          shortcutPill: 'Tap Card',
        },
        {
          number: 4,
          xPercent: 59,
          yPercent: 92,
          title: 'Active Day Row & Slots',
          description: 'Today highlights in emerald with Book Slot & Extend tools for scheduled classes.',
          shortcutPill: 'Today Row',
        },
      ],
    },
    stages: [
      {
        id: 'schedules-grid',
        label: '1. Weekly Timetable Grid',
        summary: 'View Sun–Fri slots across labs, filter My Sessions, or book an open slot.',
        src: '/manual/02-schedules-booking.png',
        alt: 'Weekly Timetable Grid view',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 61,
            yPercent: 6,
            title: 'My Sessions Quick Filter',
            description: 'Toggle My Sessions to hide other grades and show only classes assigned to you.',
            shortcutPill: 'Teacher Filter',
          },
          {
            number: 2,
            xPercent: 34,
            yPercent: 6,
            title: 'Facility Room Switcher',
            description: 'Filter timetable to Computer, Chemistry, Physics, or view All Labs combined.',
            shortcutPill: 'Room Filter',
          },
          {
            number: 3,
            xPercent: 73,
            yPercent: 30,
            title: 'Interactive Period Card',
            description: 'Click any block to open Session Operations: Log, Skip, Extend, or Substitute.',
            shortcutPill: 'Tap Card',
          },
          {
            number: 4,
            xPercent: 59,
            yPercent: 92,
            title: 'Active Day Row & Slots',
            description: 'Today highlights in emerald with Book Slot & Extend tools for scheduled classes.',
            shortcutPill: 'Today Row',
          },
        ],
      },
      {
        id: 'schedules-modal',
        label: '2. Inside Session Modal',
        summary: 'Click any schedule block to open Log Attendance, Skip, Extend, Substitute, and Damage tabs.',
        src: '/manual/15-schedules-action-modal.png',
        alt: 'Practical Session Operations modal with Log, Skip, Extend, Substitute, Damage, Modify, and Delete tabs',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 28,
            yPercent: 17,
            title: 'Log Attendance Tab',
            description: 'Record experiment topic and student attendance straight from the timetable.',
            shortcutPill: 'Primary Action',
          },
          {
            number: 2,
            xPercent: 45,
            yPercent: 17,
            title: 'Extend Double & Substitute',
            description: 'Switch to Extend to merge/unmerge 2nd period, or Substitute to assign cover faculty.',
            shortcutPill: 'Merge / Sub',
          },
          {
            number: 3,
            xPercent: 41,
            yPercent: 35,
            title: 'Count vs Roll Grid Toggle',
            description: 'Either enter a quick present count or pick exact absent roll numbers in Grid mode.',
            shortcutPill: 'Roll Mode',
          },
          {
            number: 4,
            xPercent: 68,
            yPercent: 89,
            title: 'Confirm Practical Record',
            description: 'Saves the practical log directly into /records without re-typing batch or period.',
            shortcutPill: '1-Click Save',
          },
        ],
      },
      {
        id: 'schedules-mobile',
        label: '3. On Mobile (393px)',
        summary: 'Stacked single-column day cards with swipeable lab chips and thumb-sized Tap to Manage.',
        src: '/manual/16-schedules-mobile.png',
        alt: '393px mobile timetable showing horizontal lab pills, day selector, and stacked session card',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 65,
            yPercent: 12,
            title: 'Swipeable Lab Pills',
            description: 'Slide horizontally between All Rooms, Computer Lab, Physics, and Chemistry.',
            shortcutPill: 'Filter Strip',
          },
          {
            number: 2,
            xPercent: 42,
            yPercent: 21,
            title: 'Sun–Fri Day Switcher',
            description: 'Tap any day tab to inspect its chronological period list cleanly on phone.',
            shortcutPill: 'Day Tabs',
          },
          {
            number: 3,
            xPercent: 78,
            yPercent: 38,
            title: 'Tap to Manage Period',
            description: 'Open the full Session Operations sheet directly from your phone in class.',
            shortcutPill: '44px Touch',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: '5-Tab Mobile Dock',
            description: 'Jump fast between Home, Schedule, Logs, Faults, and More from any screen.',
            shortcutPill: 'Thumb Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Filter to your own sessions',
        detail: 'Click My Sessions above the timetable so only classes mapped to you appear cleanly.',
      },
      {
        step: 2,
        title: 'Extend into a double period or assign a substitute',
        detail: 'Click your block, pick the Extend tab to merge the next free period (or Unmerge later), or pick Substitute to name cover faculty.',
      },
      {
        step: 3,
        title: 'Book an extra make-up practical',
        detail: 'Click Book Slot, choose date, room, and period; the conflict engine checks availability before saving.',
      },
    ],
    fieldInputs: [
      { field: 'Subject & Batch', inputRule: 'Linked to Curriculum classes; tracks syllabus completion', example: 'ELEC-12 · Class 11 C' },
      { field: 'Extend Span', inputRule: 'Next adjacent period must be empty in Room, Teacher, and Cohort', example: 'Span = 2 periods' },
      { field: 'Skip Reason', inputRule: 'Required when cancelling a slot (e.g. Exam, Event)', example: 'Unit Test Examination' },
    ],
    guardRules: [
      {
        condition: 'Triple-Collision Defense blocks booking or extend',
        reason: 'Server refuses double-booking the SAME room, SAME teacher, or SAME student cohort in overlapping periods.',
        howToUnblock: 'Move to an open period row, pick a free room, or swap substitute teacher.',
      },
      {
        condition: 'Lab is Under Maintenance or Inactive',
        reason: 'Rooms not marked Operational in PostgreSQL cannot receive new timetable slots.',
        howToUnblock: 'Switch room back to Operational in /admin -> Tab 03 Facilities, or pick an active room.',
      },
    ],
    companionActions: [
      {
        title: 'Merge or Substitute Inside Modal',
        route: '/schedules',
        actionLine: 'Click any block and select Extend or Substitute tabs inside Session Operations.',
        badge: 'Interactive',
      },
      {
        title: 'Report Slot Damage Immediately',
        route: '/schedules',
        actionLine: 'Use the Damage tab inside a period modal to pre-fill lab and period details.',
        badge: 'Fast Link',
      },
    ],
  },

  // =========================================================================
  // 4. LIVE LAB COCKPIT, BASELINE SEATING, PROJECTOR & MOBILE AISLE
  // =========================================================================
  {
    id: 'visual-cockpit',
    order: 4,
    role: 'teacher',
    roleBadge: '04 · Step 2 · Live Lab',
    workflowStep: 2,
    title: 'Live Lab Cockpit, Seating Plans, Wall Projector & Mobile Aisle',
    tagline: 'Tap workstation screens to take instant roll-call, inspect fault drawers, project on walls, or swipe mobile aisles.',
    primaryRoute: { label: 'Open Live Lab Cockpit', href: '/computer-lab' },
    shortcutPills: ['Space Drag Pan', 'Jump to Roll', 'Wall Projector', '393px Aisle Deck'],
    keywords: ['cockpit', 'computer lab', 'floor plan', 'seating', 'roll call', 'present', 'absent', 'displaced', 'projector', 'mobile', 'aisle', 'drawer'],
    mobileTip: 'On 393px phones, switch Aisle Deck mode to mark attendance row-by-row with big one-handed buttons.',
    screenshot: {
      src: '/manual/03-live-lab-cockpit.png',
      alt: '2D CAD Workstation Cockpit showing cockpit bar, radar minimap, and clickable LCD seat nodes',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 40,
          yPercent: 18,
          title: 'Live Session Telemetry Bar',
          description: 'Shows active batch, Optimal/Low attendance pill, and Quick Batch/Jump controls.',
          shortcutPill: 'Session Header',
        },
        {
          number: 2,
          xPercent: 83,
          yPercent: 18,
          title: 'Bulk Mark & Jump-to-Roll',
          description: 'Search a roll number to auto-pan right to their seat, or Mark All Present.',
          shortcutPill: 'Speed Tools',
        },
        {
          number: 3,
          xPercent: 45,
          yPercent: 54,
          title: 'Clickable LCD Seat Nodes',
          description: 'Tap a seat to toggle Present/Absent or open quick fault/reassign actions.',
          shortcutPill: 'Tap Seat',
        },
        {
          number: 4,
          xPercent: 18,
          yPercent: 81,
          title: 'Zoom HUD & Radar Minimap',
          description: 'Pan large labs smoothly with Space + Drag or jump directly using the radar.',
          shortcutPill: 'Viewport HUD',
        },
      ],
    },
    stages: [
      {
        id: 'cockpit-desktop',
        label: '1. Live Session Cockpit',
        summary: 'Take visual 2D roll-call, pan/zoom the CAD room, and reassign broken seats live.',
        src: '/manual/03-live-lab-cockpit.png',
        alt: 'Live Session Cockpit floor map',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 40,
            yPercent: 18,
            title: 'Live Session Telemetry Bar',
            description: 'Shows active batch, Optimal/Low attendance pill, and Quick Batch/Jump controls.',
            shortcutPill: 'Session Header',
          },
          {
            number: 2,
            xPercent: 83,
            yPercent: 18,
            title: 'Bulk Mark & Jump-to-Roll',
            description: 'Search a roll number to auto-pan right to their seat, or Mark All Present.',
            shortcutPill: 'Speed Tools',
          },
          {
            number: 3,
            xPercent: 45,
            yPercent: 54,
            title: 'Clickable LCD Seat Nodes',
            description: 'Tap a seat to toggle Present/Absent or open quick fault/reassign actions.',
            shortcutPill: 'Tap Seat',
          },
          {
            number: 4,
            xPercent: 18,
            yPercent: 81,
            title: 'Zoom HUD & Radar Minimap',
            description: 'Pan large labs smoothly with Space + Drag or jump directly using the radar.',
            shortcutPill: 'Viewport HUD',
          },
        ],
      },
      {
        id: 'cockpit-baseline',
        label: '2. Seating & Fault Drawer',
        summary: 'Configure permanent batch seating, auto-assign rolls, or report/triage PC hardware faults.',
        src: '/manual/17-baseline-seating-drawer.png',
        alt: 'Baseline Seating view with open Workstation PC-30 modal showing Assign Student and Report Problem',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 83,
            yPercent: 14,
            title: 'Baseline Seating Mode Switch',
            description: 'Toggle between daily Live Roll-Call and permanent Baseline Seating assignments.',
            shortcutPill: '2 Modes',
          },
          {
            number: 2,
            xPercent: 75,
            yPercent: 34,
            title: 'Print Chart & Auto-Assign',
            description: 'Seat students automatically in roll order or print laminated A4 room seating maps.',
            shortcutPill: '1-Click Map',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 53,
            title: 'Assign Unassigned Student',
            description: 'Click any desk and pick an unseated roll number from the dropdown to bind them.',
            shortcutPill: 'Seat Bind',
          },
          {
            number: 4,
            xPercent: 40,
            yPercent: 62,
            title: 'Report Problem Ticket Drawer',
            description: 'Click Report Problem to log PC faults and automatically queue displaced students.',
            shortcutPill: 'Fault Triage',
          },
        ],
      },
      {
        id: 'cockpit-projector',
        label: '3. Wall Projector Kiosk',
        summary: 'Dedicated full-wall dark screen refreshing every 10 seconds so students find their PCs fast.',
        src: '/manual/18-projector-kiosk.png',
        alt: 'Edge-to-edge Wall Projector Mode displaying Rows A to F seating and amber flagged PC-30 indicator',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 25,
            yPercent: 24,
            title: 'Live 10-Second Auto-Refresh',
            description: 'Broadcasts current period seat allocations onto the classroom projector automatically.',
            shortcutPill: '10s Sync',
          },
          {
            number: 2,
            xPercent: 70,
            yPercent: 33,
            title: 'Highlighted Fault Warning',
            description: 'Broken or under-repair stations glow amber/red so incoming students avoid them.',
            shortcutPill: 'PC Alert',
          },
          {
            number: 3,
            xPercent: 91,
            yPercent: 8,
            title: 'Hover Top-Right for Controls',
            description: 'Move mouse near top-right corner to toggle browser Fullscreen or exit safely.',
            shortcutPill: 'Auto-Hide HUD',
          },
          {
            number: 4,
            xPercent: 75,
            yPercent: 75,
            title: 'Row-Grouped Spatial Layout',
            description: 'Mirrors physical lab aisles (Rows A–H) exactly matching student entry direction.',
            shortcutPill: 'Spatial Match',
          },
        ],
      },
      {
        id: 'cockpit-mobile',
        label: '4. Mobile Aisle Deck (393px)',
        summary: 'Designed for walking between lab rows on your phone with zero pinching or accidental zoom.',
        src: '/manual/04-mobile-aisle-deck.png',
        alt: '393px mobile view of Computer Lab showing Tactical Aisle Deck toggle and 5-tab bottom navigation',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 77,
            yPercent: 26,
            title: 'Aisle Deck / Floor Switch',
            description: 'Swap from miniature 2D map into big row-by-row thumb cards on narrow phones.',
            shortcutPill: 'Mobile View',
          },
          {
            number: 2,
            xPercent: 45,
            yPercent: 34,
            title: 'Tap Student Row Chips',
            description: 'Tap a roll card once to mark Present/Absent while walking down the aisle.',
            shortcutPill: 'Thumb Tap',
          },
          {
            number: 3,
            xPercent: 80,
            yPercent: 11,
            title: 'Quick Submit Action',
            description: 'Finalize live attendance into an official session record without opening desktop.',
            shortcutPill: 'Mobile Save',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 94,
            title: '5-Tab Bottom Navigation Dock',
            description: 'Thumb-friendly navigation pinned neatly along the bottom with safe clearance.',
            shortcutPill: 'Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Choose Live Cockpit (class) vs Baseline Seating (setup)',
        detail: 'Lab In-Charge uses Baseline Seating at term start to map students once; teachers use Live Cockpit daily for roll-call.',
      },
      {
        step: 2,
        title: 'Rescue displaced students when a PC breaks mid-session',
        detail: 'If a seated PC is flagged Open or In Progress, the Displaced Students drawer highlights them for 1-click reassignment onto any spare seat.',
      },
      {
        step: 3,
        title: 'Project the room onto the lab wall',
        detail: 'Open /computer-lab/projector on the front podium monitor and press F11/Fullscreen—hover top-right whenever you need controls.',
      },
    ],
    fieldInputs: [
      { field: 'Jump to Roll', inputRule: 'Numeric roll number or partial student name', example: '12 -> centers PC-12' },
      { field: 'Reassign Seat Notes', inputRule: 'Optional reason logged permanently in Audit Ledger', example: 'Moved from faulty PC-30' },
    ],
    guardRules: [
      {
        condition: 'Cockpit shows Institutional Recess Card instead of seats',
        reason: 'Server date policy detected Saturday weekend, Sunday Week-Off, or an official college holiday.',
        howToUnblock: 'Switch to Baseline Seating mode if you are prepping seating for next week.',
      },
      {
        condition: 'Next upcoming slot shows 10-Min Hold',
        reason: 'Live roll-call waits until 10 minutes before period start so future sessions do not accidentally log early.',
        howToUnblock: 'Wait until 10 minutes prior to the bell or tap Standby timer.',
      },
    ],
    companionActions: [
      {
        title: 'Wall Projector Mode',
        route: '/computer-lab/projector',
        actionLine: 'Broadcast full-screen live seat maps onto the classroom projector automatically.',
        badge: 'Projector',
      },
      {
        title: 'Displaced Students Queue',
        route: '/computer-lab',
        actionLine: 'Move students off newly broken PCs onto empty seats with 1 tap.',
        badge: '1-Tap Swap',
      },
    ],
  },

  // =========================================================================
  // 5. PRACTICAL LOGBOOK, NEW SESSION FORM & MOBILE LOGBOOK
  // =========================================================================
  {
    id: 'visual-logbook',
    order: 5,
    role: 'teacher',
    roleBadge: '05 · Step 3 · Logbook',
    workflowStep: 3,
    title: 'Practical Logbook & New Session Submission',
    tagline: 'Record experiments with Bikram Sambat dates, multi-lab splits, clickable Roll Grids, and exports.',
    primaryRoute: { label: 'Open Practical Logbook', href: '/records' },
    shortcutPills: ['BS Miti Picker', 'Roll Grid', 'Multi-Lab Split', 'Save & Submit'],
    keywords: ['records', 'logbook', 'new log', 'practical log', 'attendance', 'absent', 'roll grid', 'syllabus progress', 'multi-lab', 'csv', 'excel', 'mobile records'],
    mobileTip: 'Browse cards on /records mobile OR use the sticky Save & Submit bar pinned right above the mobile dock in /records/new.',
    screenshot: {
      src: '/manual/05-practical-logbook.png',
      alt: 'Practical Logbook showing KPI cards, syllabus quota bars, Excel/CSV export buttons, and log rows',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 40,
          yPercent: 20,
          title: 'Logbook Summary KPIs',
          description: 'Live totals for conducted practicals, average attendance, and teacher coverage.',
          shortcutPill: 'Audit Strip',
        },
        {
          number: 2,
          xPercent: 46,
          yPercent: 41,
          title: 'Syllabus Quota Bars',
          description: 'Track how close each subject is to hitting its annual practical target.',
          shortcutPill: 'Curriculum',
        },
        {
          number: 3,
          xPercent: 86,
          yPercent: 14,
          title: 'Excel, CSV & Print Actions',
          description: 'Download formatted Excel workbooks, raw CSVs, or open printable A4 log registers.',
          shortcutPill: 'Exports',
        },
        {
          number: 4,
          xPercent: 60,
          yPercent: 72,
          title: 'Dual Sign-Off Audit Table',
          description: 'Shows BS Miti date, experiment title, attendance tier pill, and Lab verification.',
          shortcutPill: 'Records',
        },
      ],
    },
    stages: [
      {
        id: 'logbook-list',
        label: '1. Logbook & Quotas',
        summary: 'Search historical records, verify syllabus completion quotas, and export Excel/PDF files.',
        src: '/manual/05-practical-logbook.png',
        alt: 'Practical Logbook overview',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 40,
            yPercent: 20,
            title: 'Logbook Summary KPIs',
            description: 'Live totals for conducted practicals, average attendance, and teacher coverage.',
            shortcutPill: 'Audit Strip',
          },
          {
            number: 2,
            xPercent: 46,
            yPercent: 41,
            title: 'Syllabus Quota Bars',
            description: 'Track how close each subject is to hitting its annual practical target.',
            shortcutPill: 'Curriculum',
          },
          {
            number: 3,
            xPercent: 86,
            yPercent: 14,
            title: 'Excel, CSV & Print Actions',
            description: 'Download formatted Excel workbooks, raw CSVs, or open printable A4 log registers.',
            shortcutPill: 'Exports',
          },
          {
            number: 4,
            xPercent: 60,
            yPercent: 72,
            title: 'Dual Sign-Off Audit Table',
            description: 'Shows BS Miti date, experiment title, attendance tier pill, and Lab verification.',
            shortcutPill: 'Records',
          },
        ],
      },
      {
        id: 'logbook-form',
        label: '2. Inside New Log Form',
        summary: 'Select lab, multi-lab split option, Nepali date, period chips, and tap absent rolls.',
        src: '/manual/19-records-new-form.png',
        alt: 'New Practical Log Entry form on desktop showing Multi-Lab toggle, Period chips, and Roll Grid',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 26,
            yPercent: 38,
            title: 'Lab, Teacher & Multi-Lab Mode',
            description: 'Tick Multi-Lab Facility Practical when a single class splits across two rooms.',
            shortcutPill: 'Multi-Lab',
          },
          {
            number: 2,
            xPercent: 28,
            yPercent: 56,
            title: 'Dual BS Date & Cohort Picker',
            description: 'Pick Nepali or English date; selecting Batch auto-loads all enrolled roll numbers.',
            shortcutPill: 'Dual Date',
          },
          {
            number: 3,
            xPercent: 21,
            yPercent: 77,
            title: 'Merge Consecutive Period Chips',
            description: 'Click P1 and P2 together to record a combined double-period session.',
            shortcutPill: 'Period Chips',
          },
          {
            number: 4,
            xPercent: 82,
            yPercent: 85,
            title: 'Roll Grid & Save Log',
            description: 'Tap only absent rolls—present total computes live—then click Save & Submit.',
            shortcutPill: 'Auto-Count',
          },
        ],
      },
      {
        id: 'logbook-mobile-list',
        label: '3. Mobile Logbook Feed (393px)',
        summary: 'Inspect conducted sessions, filter dates, and export reports smoothly on smartphone.',
        src: '/manual/31-records-mobile.png',
        alt: '393px mobile view of Practical Records logbook and summary cards',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 18,
            title: 'Record Practical Button',
            description: 'Open New Session Log immediately or inspect Incident Register from top actions.',
            shortcutPill: 'Top CTA',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 35,
            title: 'Summary KPI Tiles',
            description: 'Quick overview of total sessions, average attendance rate, and pending verification.',
            shortcutPill: 'KPIs',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 64,
            title: 'Swipeable Filter & Export Bar',
            description: 'Filter by room, Nepali Miti date preset, or download Excel/CSV right from mobile.',
            shortcutPill: 'Miti Filter',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: '5-Tab Mobile Dock',
            description: 'Clean safe-area spacing keeps logbook cards clear above bottom tabs.',
            shortcutPill: 'Dock',
          },
        ],
      },
      {
        id: 'logbook-mobile-form',
        label: '4. Mobile New Log Form (393px)',
        summary: 'Fast classroom entry on phone with sticky Submit Log bar right above the dock.',
        src: '/manual/20-records-new-mobile.png',
        alt: '393px mobile New Practical Log form with Period chips, Roll Grid, and sticky Submit Log bar',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 30,
            yPercent: 11,
            title: 'Thumb Period Chips',
            description: 'Tap one or two consecutive period badges without hunting dropdown lists.',
            shortcutPill: 'Periods',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 31,
            title: 'Topic & Optional Remarks',
            description: 'Type the experiment title taught and any batch notes for HOD review.',
            shortcutPill: 'Topic Field',
          },
          {
            number: 3,
            xPercent: 56,
            yPercent: 57,
            title: 'Switch Roll Grid / Quick Count',
            description: 'Flip between visual student tiles and a simple Present Count number pad.',
            shortcutPill: '2 Modes',
          },
          {
            number: 4,
            xPercent: 77,
            yPercent: 76,
            title: 'Sticky Submit Log Dock',
            description: 'Shows live present ratio beside Submit Log pinned safely above mobile navigation.',
            shortcutPill: 'Zero Scroll',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Choose New Practical Log from Dashboard or Records',
        detail: 'Click Record Practical (or /records/new) whenever logging outside a live timetable prompt.',
      },
      {
        step: 2,
        title: 'Only tap who was ABSENT',
        detail: 'All enrolled batch students start Marked Present by default—just tap absent roll badges and attendance updates automatically.',
      },
      {
        step: 3,
        title: 'Submit for Lab In-Charge Dual Sign-Off',
        detail: 'Once saved, Lab In-Charge reviews equipment checkout and stamps Verified onto the session row.',
      },
    ],
    fieldInputs: [
      { field: 'Session Date', inputRule: 'Supports both AD and Nepali BS Miti calendars; rejects holidays', example: '2083-08-15 B.S.' },
      { field: 'Periods Conducted', inputRule: 'Select 1 or adjacent chips (e.g. P1 & P2) for double blocks', example: 'P3, P4' },
      { field: 'Practical Title', inputRule: 'Clear experiment name shown in Attendance & Syllabus reports', example: 'Titration & pH Analysis' },
    ],
    guardRules: [
      {
        condition: 'Submit fails on chosen date',
        reason: 'Server blocks saving practical logs onto weekends or declared campus holidays.',
        howToUnblock: 'Switch Session Date to a working instructional day.',
      },
      {
        condition: 'Wi-Fi disconnected mid-submission',
        reason: 'Logs submitted offline enter the PWA IndexedDB Outbox cleanly without losing form data.',
        howToUnblock: 'Reconnect to campus Wi-Fi; idempotency keys auto-sync once without duplicates.',
      },
    ],
  },

  // =========================================================================
  // 6. EQUIPMENT BREAKAGE & ESCALATION TRIAGE
  // =========================================================================
  {
    id: 'visual-incidents',
    order: 6,
    role: 'teacher',
    roleBadge: '06 · Step 4 · Safety',
    workflowStep: 4,
    title: 'Equipment Breakage, Photo Upload & HOD Escalation',
    tagline: 'Report broken lab Equipment cleanly, snap mobile photo proof, and track HOD escalation.',
    primaryRoute: { label: 'Open Breakage Register', href: '/records/incidents' },
    shortcutPills: ['Photo Evidence', 'Severity Badges', 'HOD Escalate'],
    keywords: ['incidents', 'damage', 'breakage', 'broken', 'equipment', 'camera', 'photo', 'severity', 'escalate', 'hod', 'print incidents', 'mobile incidents'],
    mobileTip: 'Tap Report Damage on 393px phones to snap live camera photos and upload straight from the lab.',
    screenshot: {
      src: '/manual/06-incident-triage.png',
      alt: 'Equipment Breakage and Incidents register displaying severity filters and report trigger',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 40,
          yPercent: 20,
          title: 'Active Breakage KPIs',
          description: 'See open cases, moderate issues, and major hazards awaiting HOD decision.',
          shortcutPill: 'Hazard Triage',
        },
        {
          number: 2,
          xPercent: 26,
          yPercent: 45,
          title: 'Filter by Lab & Severity',
          description: 'Slice open incidents by Minor, Moderate, or Major Critical hazard.',
          shortcutPill: 'Triage Filter',
        },
        {
          number: 3,
          xPercent: 86,
          yPercent: 14,
          title: 'Report Breakage & Print',
          description: 'Open the evidence modal or generate the A4 Portrait Incident Register.',
          shortcutPill: 'File Report',
        },
        {
          number: 4,
          xPercent: 72,
          yPercent: 70,
          title: 'Status & HOD Escalation',
          description: 'Track tickets from Reported through Investigating to Resolved or Escalated.',
          shortcutPill: 'Lifecycle',
        },
      ],
    },
    stages: [
      {
        id: 'incidents-list',
        label: '1. Breakage Register',
        summary: 'Search all broken lab equipment, verify resolutions, or escalate urgent hazards.',
        src: '/manual/06-incident-triage.png',
        alt: 'Breakage Register overview',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 40,
            yPercent: 20,
            title: 'Active Breakage KPIs',
            description: 'See open cases, moderate issues, and major hazards awaiting HOD decision.',
            shortcutPill: 'Hazard Triage',
          },
          {
            number: 2,
            xPercent: 26,
            yPercent: 45,
            title: 'Filter by Lab & Severity',
            description: 'Slice open incidents by Minor, Moderate, or Major Critical hazard.',
            shortcutPill: 'Triage Filter',
          },
          {
            number: 3,
            xPercent: 86,
            yPercent: 14,
            title: 'Report Breakage & Print',
            description: 'Open the evidence modal or generate the A4 Portrait Incident Register.',
            shortcutPill: 'File Report',
          },
          {
            number: 4,
            xPercent: 72,
            yPercent: 70,
            title: 'Status & HOD Escalation',
            description: 'Track tickets from Reported through Investigating to Resolved or Escalated.',
            shortcutPill: 'Lifecycle',
          },
        ],
      },
      {
        id: 'incidents-modal',
        label: '2. Inside Report Modal',
        summary: 'Structured fault ticket capturing exact lab, period, category, equipment name, and photo.',
        src: '/manual/21-incident-report-modal.png',
        alt: 'Report Laboratory Incident and Equipment Damage modal with photo buttons and severity dropdowns',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 38,
            yPercent: 26,
            title: 'Affected Lab & Period Slot',
            description: 'Links the breakage directly to today’s laboratory room and session period.',
            shortcutPill: 'Lab + Period',
          },
          {
            number: 2,
            xPercent: 62,
            yPercent: 35,
            title: 'Category & Severity Level',
            description: 'Pick Hardware, Glassware, Electrical, or Safety with Minor–Major severity.',
            shortcutPill: 'Severity',
          },
          {
            number: 3,
            xPercent: 49,
            yPercent: 44,
            title: 'Equipment Name & Summary',
            description: 'Enter clear Equipment model name plus concise summary of what failed.',
            shortcutPill: 'Equipment',
          },
          {
            number: 4,
            xPercent: 49,
            yPercent: 68,
            title: 'Camera Photo & Submit Report',
            description: 'Attach camera/gallery evidence, optionally note roll numbers, and File Report.',
            shortcutPill: 'Photo Proof',
          },
        ],
      },
      {
        id: 'incidents-mobile',
        label: '3. On Mobile (393px)',
        summary: 'File breakages with phone camera right at the workbench and monitor open hazards.',
        src: '/manual/32-incidents-mobile.png',
        alt: '393px mobile view of Equipment Incidents register and filters',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 18,
            title: 'Mobile Report Damage',
            description: 'Tap Report Damage at the top to launch camera capture straight from lab bench.',
            shortcutPill: 'Camera Ready',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 37,
            title: 'Severity KPI Summary',
            description: 'Inspect Open, Moderate, and Escalated hazard counts cleanly stacked on mobile.',
            shortcutPill: 'Triage Counts',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 66,
            title: 'Mobile Filter & Cards',
            description: 'Narrow by severity or lab, then tap any breakage card to open details drawer.',
            shortcutPill: 'Detail Drawer',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: '5-Tab Bottom Dock',
            description: 'Consistent bottom dock clearance prevents content overlap on small screens.',
            shortcutPill: 'Thumb Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'File report immediately when damage occurs',
        detail: 'Open Report Laboratory Incident (from here or inside your Timetable slot card).',
      },
      {
        step: 2,
        title: 'Attach visual photo proof & severity',
        detail: 'Use Take Photo on mobile or Gallery on desktop; choose Major Critical if electrical/safety risk stops class use.',
      },
      {
        step: 3,
        title: 'HOD reviews escalated or unresolved breakage',
        detail: 'HOD closes cases with resolution notes or authorizes replacement procurement.',
      },
    ],
    fieldInputs: [
      { field: 'Equipment Name', inputRule: 'Exact equipment model, hardware part, or glassware name', example: 'Optical Microscope #04' },
      { field: 'Severity Tier', inputRule: 'Minor (use continues), Moderate (needs swap), Major (hazard)', example: 'Major Critical' },
    ],
    guardRules: [
      {
        condition: 'Cannot hard-delete a past incident category',
        reason: 'Categories referenced by past incidents soft-archive (is_active = false) so audit history stays intact.',
        howToUnblock: 'Admin can archive unused categories safely in /admin -> Facilities -> Categories.',
      },
    ],
    companionActions: [
      {
        title: 'Dedicated Incidents Workspace',
        route: '/incidents',
        actionLine: 'Full-width queue focused solely on unresolved lab breakages and escalations.',
        badge: 'Direct View',
      },
      {
        title: 'Print Breakage Register',
        route: '/print/incidents',
        actionLine: 'Generate A4 Portrait incident accountability sheets for HOD store audit.',
        badge: 'A4 Portrait',
      },
    ],
  },

  // =========================================================================
  // 7. HARDWARE MAINTENANCE HUB, FLEET ROUTINES & MOBILE WORKBENCH
  // =========================================================================
  {
    id: 'visual-maintenance',
    order: 7,
    role: 'lab_incharge',
    roleBadge: '07 · Lab In-Charge',
    workflowStep: 2,
    title: 'Hardware Maintenance Radar & Fleet Checklists',
    tagline: 'Track routine preventive upkeep (cleaning, BIOS, paste), check off PCs in batches, or snooze alerts.',
    primaryRoute: { label: 'Open Maintenance Workbench', href: '/maintenance' },
    shortcutPills: ['Fleet Radar', 'Batch Checklist', 'Snooze Reminder'],
    keywords: ['maintenance', 'fleet', 'cleaning', 'thermal paste', 'bios', 'snooze', 'checklist', 'certified log', 'workstations', 'mobile maintenance'],
    mobileTip: 'Walk rows with the 393px Mobile Maintenance view to check off routines or snooze due dates on the spot.',
    screenshot: {
      src: '/manual/07-maintenance-hub.png',
      alt: 'Maintenance Hub showing Plan Health Radar, overdue alerts, and Certified Service History tabs',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 40,
          yPercent: 20,
          title: '2-Tab Maintenance Workbench',
          description: 'Flip between Routine Tasks & Schedules and Certified Service History Logbook.',
          shortcutPill: '2 Tabs',
        },
        {
          number: 2,
          xPercent: 48,
          yPercent: 42,
          title: 'Fleet Health Radar Cards',
          description: 'Green Up-To-Date, Amber Due Soon, or Red Overdue badges per technical plan.',
          shortcutPill: 'Compliance',
        },
        {
          number: 3,
          xPercent: 84,
          yPercent: 14,
          title: 'Print & Filtered Excel Export',
          description: 'Download certified technical history (strictly zero pricing or budget clutter).',
          shortcutPill: 'Print / Excel',
        },
        {
          number: 4,
          xPercent: 72,
          yPercent: 69,
          title: 'Start Routine or Snooze Alert',
          description: 'Launch interactive Fleet Checklist or temporarily snooze due reminders.',
          shortcutPill: 'Checklist',
        },
      ],
    },
    stages: [
      {
        id: 'maintenance-radar',
        label: '1. Fleet Health & History',
        summary: 'Monitor overdue schedules, certified service logs, and launch maintenance runs.',
        src: '/manual/07-maintenance-hub.png',
        alt: 'Maintenance Hub radar overview',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 40,
            yPercent: 20,
            title: '2-Tab Maintenance Workbench',
            description: 'Flip between Routine Tasks & Schedules and Certified Service History Logbook.',
            shortcutPill: '2 Tabs',
          },
          {
            number: 2,
            xPercent: 48,
            yPercent: 42,
            title: 'Fleet Health Radar Cards',
            description: 'Green Up-To-Date, Amber Due Soon, or Red Overdue badges per technical plan.',
            shortcutPill: 'Compliance',
          },
          {
            number: 3,
            xPercent: 84,
            yPercent: 14,
            title: 'Print & Filtered Excel Export',
            description: 'Download certified technical history (strictly zero pricing or budget clutter).',
            shortcutPill: 'Print / Excel',
          },
          {
            number: 4,
            xPercent: 72,
            yPercent: 69,
            title: 'Start Routine or Snooze Alert',
            description: 'Launch interactive Fleet Checklist or temporarily snooze due reminders.',
            shortcutPill: 'Checklist',
          },
        ],
      },
      {
        id: 'maintenance-fleet',
        label: '2. Inside Fleet Batch Checklist',
        summary: 'Check off PC-01 to PC-48 by row or CAD floor, save progress overnight, then certify.',
        src: '/manual/22-maintenance-fleet-routines.png',
        alt: 'Fleet Execution Routine modal showing Grid vs CAD Floor toggle, Row filters, PC cards, and Archive button',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 26,
            yPercent: 32,
            title: 'Grid View vs CAD Floor View',
            description: 'Filter workstations by Row A–E or flip to spatial floor layout inside the modal.',
            shortcutPill: 'Row Filter',
          },
          {
            number: 2,
            xPercent: 32,
            yPercent: 37,
            title: 'Mark Visible Complete',
            description: 'Bulk check every workstation inside the filtered row after batch servicing.',
            shortcutPill: 'Bulk Check',
          },
          {
            number: 3,
            xPercent: 25,
            yPercent: 50,
            title: 'Individual PC Completion Cards',
            description: 'Tap specific PC tiles (PC-01..PC-48) to toggle done vs pending cleanly.',
            shortcutPill: 'Per-PC State',
          },
          {
            number: 4,
            xPercent: 77,
            yPercent: 94,
            title: 'Pause or Archive Certified Log',
            description: 'Keep In-Progress to resume tomorrow, or Archive as Certified Service Log.',
            shortcutPill: 'Certify',
          },
        ],
      },
      {
        id: 'maintenance-mobile',
        label: '3. On Mobile (393px)',
        summary: '2-column mobile action grid, workstation diagnostics summary, and quick service entry.',
        src: '/manual/33-maintenance-mobile.png',
        alt: '393px mobile view of Lab Diagnostics & Maintenance Workbench',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 22,
            title: '2-Column Mobile Actions',
            description: 'Quick buttons to Log General Service or Launch Routine directly from mobile.',
            shortcutPill: 'Thumb Actions',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 39,
            title: 'Workbench Tab Switcher',
            description: 'Tap between Hardware Diagnostics, Routine Plans, and Certified Logbook.',
            shortcutPill: '3 Views',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 62,
            title: 'Mobile Health Radar Cards',
            description: 'Spot amber or overdue plans cleanly stacked in readable portrait tiles.',
            shortcutPill: 'Alert State',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: '5-Tab Bottom Dock',
            description: 'Bottom bar clearance preserves full visibility when scrolling tall checklists.',
            shortcutPill: 'Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Launch Fleet Execution on any routine card',
        detail: 'Pick Grid or CAD Floor View, check off rows as you service PCs, and click Keep In-Progress if unfinished.',
      },
      {
        step: 2,
        title: 'Certify when 100% finished',
        detail: 'Click Archive as Certified Log to stamp today’s completion date and reset the next cadence cycle.',
      },
      {
        step: 3,
        title: 'Snooze temporarily during exams',
        detail: 'If exams block room access, click Snooze and pick a reason plus target wake-up date.',
      },
    ],
    fieldInputs: [
      { field: 'Work Performed', inputRule: 'Technical summary logged verbatim into Certified History', example: 'Thermal paste + CMOS battery check' },
      { field: 'Snooze Reason', inputRule: 'Explains why due alert is paused temporarily', example: 'Practical Exam Week' },
    ],
    guardRules: [
      {
        condition: 'No cost or invoice fields appear anywhere',
        reason: 'LabSync intentionally isolates Maintenance strictly for technical upkeep & academic safety without budget clutter.',
        howToUnblock: 'Log technical service details only; handle billing externally if needed.',
      },
    ],
    companionActions: [
      {
        title: 'Workstation Directory',
        route: '/maintenance/workstations',
        actionLine: 'Browse complete fleet health status across every configured room.',
        badge: 'Fleet Table',
      },
      {
        title: 'Print Compliance Sheet',
        route: '/print/maintenance',
        actionLine: 'Produce signed A4 Landscape proof of preventive servicing for audits.',
        badge: 'A4 Landscape',
      },
    ],
  },

  // =========================================================================
  // 8. STUDENT TERMINAL KIOSK & PAIR GATEWAY
  // =========================================================================
  {
    id: 'visual-terminal',
    order: 8,
    role: 'lab_incharge',
    roleBadge: '08 · Student Kiosk',
    workflowStep: 3,
    title: 'Student Terminal Kiosk, PC Pairing & Live Help Beacon',
    tagline: 'Locked fullscreen PC stations display live status and let students ping Lab In-Charge in one tap.',
    primaryRoute: { label: 'Open Terminal Directory', href: '/terminal' },
    shortcutPills: ['/terminal/[code]', '/terminal/pair', 'Distress Beacon'],
    keywords: ['terminal', 'kiosk', 'student', 'beacon', 'help', 'pair', 'lab agent', 'pc-01', '/terminal/[code]', 'distress'],
    mobileTip: 'Students report issues on desktop lab monitors, and your phone/Cockpit receives the beacon alert immediately.',
    screenshot: {
      src: '/manual/08-student-terminal.png',
      alt: 'Student Terminal Kiosk interface showing live PC code, quick problem chips, and Raise Help Beacon button',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 25,
          yPercent: 20,
          title: 'Paired PC Identity & Health',
          description: 'Displays locked station code (e.g. PC-01), room name, and current operational status.',
          shortcutPill: 'Terminal ID',
        },
        {
          number: 2,
          xPercent: 45,
          yPercent: 48,
          title: '1-Tap Symptom Issue Chips',
          description: 'Students tap Keyboard, Mouse, No Network, Blue Screen, or Audio in one click.',
          shortcutPill: 'Quick Triage',
        },
        {
          number: 3,
          xPercent: 48,
          yPercent: 70,
          title: 'Optional Student Note Box',
          description: 'Brief note describing software glitch or missing IDE without needing login.',
          shortcutPill: 'No Login Req',
        },
        {
          number: 4,
          xPercent: 52,
          yPercent: 85,
          title: 'Raise Live Help Beacon',
          description: 'Fires instant glowing alert onto teacher/in-charge Cockpit and Projector screens.',
          shortcutPill: 'Live Beacon',
        },
      ],
    },
    stages: [
      {
        id: 'terminal-kiosk',
        label: '1. Student Kiosk Screen',
        summary: 'Zero-login student fault reporter running right on each paired lab computer.',
        src: '/manual/08-student-terminal.png',
        alt: 'Student Terminal Kiosk view',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 25,
            yPercent: 20,
            title: 'Paired PC Identity & Health',
            description: 'Displays locked station code (e.g. PC-01), room name, and current operational status.',
            shortcutPill: 'Terminal ID',
          },
          {
            number: 2,
            xPercent: 45,
            yPercent: 48,
            title: '1-Tap Symptom Issue Chips',
            description: 'Students tap Keyboard, Mouse, No Network, Blue Screen, or Audio in one click.',
            shortcutPill: 'Quick Triage',
          },
          {
            number: 3,
            xPercent: 48,
            yPercent: 70,
            title: 'Optional Student Note Box',
            description: 'Brief note describing software glitch or missing IDE without needing login.',
            shortcutPill: 'No Login Req',
          },
          {
            number: 4,
            xPercent: 52,
            yPercent: 85,
            title: 'Raise Live Help Beacon',
            description: 'Fires instant glowing alert onto teacher/in-charge Cockpit and Projector screens.',
            shortcutPill: 'Live Beacon',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Pair a new computer using Admin gateway or Lab Agent',
        detail: 'Download the PowerShell Lab Agent in /admin -> Facilities -> CAD Architect or open /terminal/pair on the desk PC.',
      },
      {
        step: 2,
        title: 'Student clicks problem chip and hits Raise Help Beacon',
        detail: 'Students never need a password—their PC code automatically identifies exact row and seat.',
      },
      {
        step: 3,
        title: 'Acknowledge & resolve from Cockpit',
        detail: 'Walk over to the glowing amber node, fix the mouse/cable, and close the ticket from the Seat Drawer.',
      },
    ],
    fieldInputs: [
      { field: 'Terminal Code', inputRule: 'Matches CAD Workstation label paired to the physical PC', example: 'PC-01 through PC-48' },
      { field: 'Pairing Token', inputRule: 'Generated by Admin / Lab In-Charge when enrolling PCs', example: '12h signed cookie' },
    ],
    guardRules: [
      {
        condition: 'Student sees Unpaired Terminal screen',
        reason: 'Browser storage cleared or PC hardware changed since last pairing.',
        howToUnblock: 'Sign in briefly or visit /terminal/pair to rebind that monitor to its PC label.',
      },
    ],
    companionActions: [
      {
        title: 'Pairing Setup Gateway',
        route: '/terminal/pair',
        actionLine: 'Bind a desktop browser or kiosk monitor to its exact CAD label.',
        badge: 'Admin / Tech',
      },
      {
        title: 'View All Lab Kiosks',
        route: '/terminal',
        actionLine: 'Browse clickable preview links for every terminal node.',
        badge: 'Directory',
      },
    ],
  },

  // =========================================================================
  // 9. 75% ATTENDANCE TARGETS, SYLLABUS QUOTAS & WORKSTATION MTTR BIOGRAPHY
  // =========================================================================
  {
    id: 'visual-analytics',
    order: 9,
    role: 'hod',
    roleBadge: '09 · HOD & Reports',
    workflowStep: 1,
    title: '75% Attendance Target & Workstation MTTR Biography',
    tagline: 'Track 75% attendance target standing, syllabus quotas, and click View Bio on any PC for full history.',
    primaryRoute: { label: 'Open Analytics Hub', href: '/analytics' },
    shortcutPills: ['75% Target Indicator', 'Zero Shadow DB', 'Workstation Bio'],
    keywords: ['analytics', '75%', 'target', 'attendance', 'mttr', 'uptime', 'biography', 'drawer', 'syllabus', 'reports', 'mobile analytics'],
    mobileTip: 'Swipe horizontally across the 5 report tabs on 393px phone to inspect Attendance Standing and MTTR hotspots.',
    screenshot: {
      src: '/manual/09-analytics-targets.png',
      alt: 'Institutional Analytics hub showing Class 11/12 75% Attendance Target standing',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 42,
          yPercent: 18,
          title: '5 Canonical Report Tabs',
          description: 'Switch 75% Target, Syllabus Quotas, Faculty Ledger, Lab Occupancy, and MTTR.',
          shortcutPill: 'Live Queries',
        },
        {
          number: 2,
          xPercent: 30,
          yPercent: 31,
          title: 'Batch & Academic Year Filter',
          description: 'Slice any active Nepali academic cycle (e.g. 2083/84) and grade cohort.',
          shortcutPill: 'Cycle Scope',
        },
        {
          number: 3,
          xPercent: 62,
          yPercent: 53,
          title: '75% Target Indicator Cards',
          description: 'Internal school benchmark highlighting students below 75% for early support.',
          shortcutPill: '75% Target',
        },
        {
          number: 4,
          xPercent: 91,
          yPercent: 35,
          title: 'Export Target Workbook',
          description: 'Download formatted .xlsx attendance sheets computed directly from live logs.',
          shortcutPill: 'Excel Export',
        },
      ],
    },
    stages: [
      {
        id: 'analytics-target',
        label: '1. 75% Target Standing',
        summary: 'Monitor student 75% school attendance targets queried directly from live practical logs.',
        src: '/manual/09-analytics-targets.png',
        alt: '75% Attendance Target analytics screen',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 42,
            yPercent: 18,
            title: '5 Canonical Report Tabs',
            description: 'Switch 75% Target, Syllabus Quotas, Faculty Ledger, Lab Occupancy, and MTTR.',
            shortcutPill: 'Live Queries',
          },
          {
            number: 2,
            xPercent: 30,
            yPercent: 31,
            title: 'Batch & Academic Year Filter',
            description: 'Slice any active Nepali academic cycle (e.g. 2083/84) and grade cohort.',
            shortcutPill: 'Cycle Scope',
          },
          {
            number: 3,
            xPercent: 62,
            yPercent: 53,
            title: '75% Target Indicator Cards',
            description: 'Internal school benchmark highlighting students below 75% for early support.',
            shortcutPill: '75% Target',
          },
          {
            number: 4,
            xPercent: 91,
            yPercent: 35,
            title: 'Export Target Workbook',
            description: 'Download formatted .xlsx attendance sheets computed directly from live logs.',
            shortcutPill: 'Excel Export',
          },
        ],
      },
      {
        id: 'analytics-mttr',
        label: '2. Workstation MTTR & Bio',
        summary: 'Spot problem hotspots across PCs and open full Technical Biography timelines.',
        src: '/manual/23-analytics-mttr-syllabus.png',
        alt: 'Workstation MTTR tab showing uptime metrics, hotspot PCs, and View Bio button',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 66,
            yPercent: 18,
            title: 'Workstation MTTR Tab',
            description: 'Switch to inspect repair turnaround hours (MTTR) and fleet uptime health.',
            shortcutPill: 'Reliability',
          },
          {
            number: 2,
            xPercent: 56,
            yPercent: 30,
            title: 'Fleet Uptime & MTTR KPIs',
            description: 'Computes fleet availability percentage and average repair hours from live issues.',
            shortcutPill: 'Uptime KPI',
          },
          {
            number: 3,
            xPercent: 23,
            yPercent: 48,
            title: 'Problem PC Hotspots',
            description: 'Highlights recurring stations suffering frequent faults needing permanent swap.',
            shortcutPill: 'Hotspots',
          },
          {
            number: 4,
            xPercent: 93,
            yPercent: 85,
            title: 'View Bio Technical Drawer',
            description: 'Opens full lifetime timeline of faults, servicing logs, and past seated students.',
            shortcutPill: 'Biography',
          },
        ],
      },
      {
        id: 'analytics-mobile',
        label: '3. On Mobile (393px)',
        summary: 'Review attendance standing, cohort averages, and MTTR metrics cleanly on mobile.',
        src: '/manual/34-analytics-mobile.png',
        alt: '393px mobile view of Analytics 75% Attendance Target tab',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 20,
            title: 'Swipeable 5-Tab Bar',
            description: 'Slide horizontally across Attendance Target, Syllabus, Faculty, Rooms, and MTTR.',
            shortcutPill: 'Report Tabs',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 39,
            title: 'Target Standing KPIs',
            description: 'Quickly see On-Target vs Below-75% student counts stacked cleanly.',
            shortcutPill: 'Standing KPI',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 65,
            title: 'Cohort & Year Picker',
            description: 'Filter Grade 11/12 classes and export CSV/Excel cleanly on phone.',
            shortcutPill: 'Mobile Filter',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: '5-Tab Mobile Dock',
            description: 'Fast thumb switch back to Timetable, Records, or Home anytime.',
            shortcutPill: 'Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Run monthly 75% Attendance Target checkups',
        detail: 'Pick any class on the first tab—rose Below-75% rows identify students who may need catch-up lab sessions.',
      },
      {
        step: 2,
        title: 'Inspect recurring faulty hardware with View Bio',
        detail: 'Switch to Workstation MTTR, click View Bio on any hotspot PC to see every historical repair and seated roll.',
      },
    ],
    fieldInputs: [
      { field: 'School Attendance Tiers', inputRule: '>=85% Emerald Optimal | 75-84% Indigo Normal | <75% Rose Target Review', example: '75.0% school target' },
      { field: 'MTTR Formula', inputRule: 'Mean Time To Resolve between ticket creation and repair completion', example: 'Average turnaround hrs' },
    ],
    guardRules: [
      {
        condition: 'Numbers update immediately after submitting a log',
        reason: 'Analytics run Zero-Shadow live database queries—no delayed nightly syncs or stale cached copies.',
        howToUnblock: 'Submit a new log in /records/new and refresh /analytics to verify instant recalculation.',
      },
    ],
  },

  // =========================================================================
  // 10. ALL 5 OFFICIAL A4 PRINT SHEETS & EXCEL/CSV EXPORTS
  // =========================================================================
  {
    id: 'visual-print-exports',
    order: 10,
    role: 'hod',
    roleBadge: '10 · Official Exports',
    workflowStep: 2,
    title: 'All 5 A4 Print Registers & Excel/CSV Exports',
    tagline: 'Preview crisp Nepali/English letterhead registers, pick 2–4 signature tiers, and export A4 PDFs or .xlsx.',
    primaryRoute: { label: 'Open Print Register Preview', href: '/print/records' },
    shortcutPills: ['5 A4 Sheets', '2/3/4 Signatures', 'Styled .xlsx', 'Clean .csv'],
    keywords: ['print', 'pdf', 'export', 'excel', 'xlsx', 'csv', 'daily log', 'seating chart', 'signatures', 'letterhead', 'a4', 'mobile print'],
    mobileTip: 'On 393px phone, tap Print Register then Save as PDF to share clean A4 registers right from WhatsApp or Email.',
    screenshot: {
      src: '/manual/24-print-sheet-preview.png',
      alt: 'Print Practical Register preview showing orientation toggle, signature selector, Nepali letterhead, and table',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 36,
          yPercent: 10,
          title: 'Orientation & Density Controls',
          description: 'Switch Landscape/Portrait A4 and Detailed Audit vs Compact Ledger view.',
          shortcutPill: 'Layout Bar',
        },
        {
          number: 2,
          xPercent: 83,
          yPercent: 10,
          title: '2 / 3 / 4-Tier Signatures',
          description: 'Choose which school sign-off lines print cleanly at the page footer.',
          shortcutPill: 'Signatories',
        },
        {
          number: 3,
          xPercent: 50,
          yPercent: 36,
          title: 'Bilingual Institutional Letterhead',
          description: 'Renders college name cleanly in English and Devanagari with Bikram Sambat dates.',
          shortcutPill: 'Letterhead',
        },
        {
          number: 4,
          xPercent: 80,
          yPercent: 80,
          title: 'Clean Audit Table Rows',
          description: 'Displays roll attendance, DONE/SKIPPED pills, and verified remarks without chrome.',
          shortcutPill: 'Print Ready',
        },
      ],
    },
    stages: [
      {
        id: 'print-preview',
        label: '1. Official A4 Print Layout',
        summary: 'Shared print toolbar powering all 5 A4 sheets with customizable orientations & signatures.',
        src: '/manual/24-print-sheet-preview.png',
        alt: 'A4 Print Register toolbar and institutional sheet preview',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 36,
            yPercent: 10,
            title: 'Orientation & Density Controls',
            description: 'Switch Landscape/Portrait A4 and Detailed Audit vs Compact Ledger view.',
            shortcutPill: 'Layout Bar',
          },
          {
            number: 2,
            xPercent: 83,
            yPercent: 10,
            title: '2 / 3 / 4-Tier Signatures',
            description: 'Choose which school sign-off lines print cleanly at the page footer.',
            shortcutPill: 'Signatories',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 36,
            title: 'Bilingual Institutional Letterhead',
            description: 'Renders college name cleanly in English and Devanagari with Bikram Sambat dates.',
            shortcutPill: 'Letterhead',
          },
          {
            number: 4,
            xPercent: 80,
            yPercent: 80,
            title: 'Clean Audit Table Rows',
            description: 'Displays roll attendance, DONE/SKIPPED pills, and verified remarks without chrome.',
            shortcutPill: 'Print Ready',
          },
        ],
      },
      {
        id: 'print-mobile',
        label: '2. On Mobile (393px)',
        summary: 'Inspect letterhead register preview and generate A4 PDF directly from smartphone.',
        src: '/manual/39-print-mobile.png',
        alt: '393px mobile view of Print Records toolbar and letterhead',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 25,
            title: 'Orientation & Signature Pills',
            description: 'Switch Landscape/Portrait or open Signatory chooser cleanly on phone.',
            shortcutPill: 'Toolbar',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 41,
            title: '1-Tap Print / Save PDF',
            description: 'Opens OS print spooler to export A4 PDF straight to device downloads.',
            shortcutPill: 'Save PDF',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 62,
            title: 'Letterhead Preview',
            description: 'Verifies college header and Bikram Sambat dates before printing paper.',
            shortcutPill: 'A4 Sheet',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 89,
            title: 'Scrollable Preview Table',
            description: 'Horizontal preview scrolls smoothly on phone without cropping paper columns.',
            shortcutPill: 'Preview',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Pick the matching A4 route for your binder',
        detail: 'Use /print/daily-log for daily summary, /print/records for monthly logs, /print/incidents for damage, /print/maintenance for service proof, or /print/seating-chart for walls.',
      },
      {
        step: 2,
        title: 'Enable Background graphics when saving PDF',
        detail: 'In Chrome/Edge Print dialog, tick Background graphics and choose Save as PDF for crisp badges and letterheads.',
      },
    ],
    fieldInputs: [
      { field: 'Signatures Popover', inputRule: '2 (In-Charge/Teacher), 3 (HOD), or 4 (Principal) lines', example: '3-Tier School Standard' },
      { field: 'Styled Excel Export', inputRule: 'Generates formatted .xlsx workbook with school signature footer', example: 'Export on /records or /analytics' },
    ],
    guardRules: [
      {
        condition: 'Top navigation bar does not appear on paper',
        reason: 'Print shields (print:hidden) strip toolbars, sidebars, and mobile docks so paper looks like a native register.',
        howToUnblock: 'Normal behavior—press Print Register anytime to verify Print Preview.',
      },
    ],
    companionActions: [
      {
        title: 'Daily Lab Summary',
        route: '/print/daily-log',
        actionLine: 'Single-sheet A4 landscape overview of today’s completed practicals.',
        badge: 'Sheet 1',
      },
      {
        title: 'Wall Seating Chart',
        route: '/print/seating-chart',
        actionLine: 'Print Rows A–H desk assignments ready to laminate beside the lab door.',
        badge: 'Sheet 5',
      },
    ],
  },

  // =========================================================================
  // 11. ADMIN CONTROL: IDENTITY, PRECAUTION LOCK, EXCEL & BATCH PHOTOS
  // =========================================================================
  {
    id: 'visual-admin-curriculum',
    order: 11,
    role: 'super_admin',
    roleBadge: '11 · Super Admin · Tabs 01–02',
    workflowStep: 1,
    title: 'Admin Console: Precaution Guard, Excel Rosters & Batch Photos',
    tagline: 'Approve staff safely, import spreadsheets, match student photos by roll number, and promote cohorts.',
    primaryRoute: { label: 'Open Admin Console', href: '/admin' },
    shortcutPills: ['Precaution Active', 'Import Excel', 'Batch Photos', 'Promotion'],
    keywords: ['admin', 'precaution', 'import', 'excel', 'csv', 'roster', 'batch photo', 'promotion', 'approve', 'roles', 'permissions', 'mobile admin'],
    mobileTip: 'Even on 393px phones, the Precaution Active toggle sits pinned at the top before Admin tabs.',
    screenshot: {
      src: '/manual/10-admin-hub.png',
      alt: 'Admin Hub Tab 01 Identity and Access showing Precaution Active guard and user approval roles',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 86,
          yPercent: 9,
          title: 'Precaution Active Safety Lock',
          description: 'Locks destructive edits, role changes, and roster writes until clicked to unlock.',
          shortcutPill: 'Safety Guard',
        },
        {
          number: 2,
          xPercent: 50,
          yPercent: 20,
          title: '4 Admin Control Pillars',
          description: 'Navigate Identity, Academic Curriculum, Facilities & Safety, and Operations.',
          shortcutPill: 'Tabs 01–04',
        },
        {
          number: 3,
          xPercent: 48,
          yPercent: 46,
          title: 'Pending Staff Approval Queue',
          description: 'Review newly OTP-verified teachers and grant or reject institutional access.',
          shortcutPill: 'Approvals',
        },
        {
          number: 4,
          xPercent: 70,
          yPercent: 68,
          title: 'Role & Granular Permissions',
          description: 'Set Teacher, Lab In-Charge, HOD, or Admin badges (zero outdated department strings).',
          shortcutPill: 'RBAC',
        },
      ],
    },
    stages: [
      {
        id: 'admin-identity',
        label: '1. Identity & Precaution',
        summary: 'Approve new users, switch role badges, and manage the Precaution Active safety lock.',
        src: '/manual/10-admin-hub.png',
        alt: 'Admin Identity & Access tab',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 86,
            yPercent: 9,
            title: 'Precaution Active Safety Lock',
            description: 'Locks destructive edits, role changes, and roster writes until clicked to unlock.',
            shortcutPill: 'Safety Guard',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 20,
            title: '4 Admin Control Pillars',
            description: 'Navigate Identity, Academic Curriculum, Facilities & Safety, and Operations.',
            shortcutPill: 'Tabs 01–04',
          },
          {
            number: 3,
            xPercent: 48,
            yPercent: 46,
            title: 'Pending Staff Approval Queue',
            description: 'Review newly OTP-verified teachers and grant or reject institutional access.',
            shortcutPill: 'Approvals',
          },
          {
            number: 4,
            xPercent: 70,
            yPercent: 68,
            title: 'Role & Granular Permissions',
            description: 'Set Teacher, Lab In-Charge, HOD, or Admin badges (zero outdated department strings).',
            shortcutPill: 'RBAC',
          },
        ],
      },
      {
        id: 'admin-rosters',
        label: '2. Rosters, Photos & Promotion',
        summary: 'Manage student lists, run Batch Photo filename matching, and promote classes annually.',
        src: '/manual/25-admin-curriculum-rosters.png',
        alt: 'Academic Curriculum Student Rosters with Unlocked Edit Mode, Import Excel, Batch Photos, and Cohort Promotion',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 89,
            yPercent: 9,
            title: 'Edit Mode Unlocked State',
            description: 'Click Precaution Active first so Edit Mode unlocks Import, Add Student, and Sort.',
            shortcutPill: 'Unlocked',
          },
          {
            number: 2,
            xPercent: 78,
            yPercent: 21,
            title: '7 Curriculum Sub-Tabs',
            description: 'Configure Years, Subjects, Periods, Classes, Timetable, Rosters, and Promotion.',
            shortcutPill: 'Sub-Tabs',
          },
          {
            number: 3,
            xPercent: 91,
            yPercent: 43,
            title: 'Import Excel & Batch Photos',
            description: 'Bulk upload rosters or drop photo files (101.jpg matches Roll 101 automatically).',
            shortcutPill: 'Bulk Tools',
          },
          {
            number: 4,
            xPercent: 88,
            yPercent: 34,
            title: 'Cohort Promotion & Trash',
            description: 'Promote whole classes to next academic cycle or open Recycle Bin recovery.',
            shortcutPill: 'Lifecycle',
          },
        ],
      },
      {
        id: 'admin-import',
        label: '3. Inside Excel Roster Importer',
        summary: 'Preview and validate spreadsheets with school columns before writing a single database row.',
        src: '/manual/26-admin-import-modal.png',
        alt: 'Import Class Roster modal showing target class, file dropzone, expected column names, and clean template button',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 31,
            yPercent: 26,
            title: 'Verified Target Cohort',
            description: 'Always confirm exact Academic Year and Class badge before dropping spreadsheets.',
            shortcutPill: 'Target Class',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 40,
            title: 'Spreadsheet Dropzone',
            description: 'Drop .xlsx, .xls, or .csv files to inspect matched and duplicate rows.',
            shortcutPill: 'Excel / CSV',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 52,
            title: 'Supported Column Headers',
            description: 'Recognizes Roll, Name, RFID No., Gender, and Contact columns cleanly.',
            shortcutPill: 'Auto-Map',
          },
          {
            number: 4,
            xPercent: 71,
            yPercent: 64,
            title: 'Download Clean Template',
            description: 'Grab a pre-formatted blank starter sheet if building rosters from scratch.',
            shortcutPill: 'Starter File',
          },
        ],
      },
      {
        id: 'admin-mobile',
        label: '4. On Mobile (393px)',
        summary: 'Approve new teachers and manage Super Admin settings safely from your phone.',
        src: '/manual/38-admin-mobile.png',
        alt: '393px mobile view of Super Admin Command Center and Precaution toggle',
        variant: 'mobile',
        pins: [
          {
            number: 1,
            xPercent: 50,
            yPercent: 18,
            title: 'Precaution Active Toggle',
            description: 'Unlock Edit Mode deliberately on mobile before changing roles or rosters.',
            shortcutPill: 'Guard Pill',
          },
          {
            number: 2,
            xPercent: 50,
            yPercent: 33,
            title: '4 Admin Section Pills',
            description: 'Switch Identity, Curriculum, Facilities, and Operations smoothly on phone.',
            shortcutPill: '4 Pillars',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 62,
            title: 'Staff Approval & Role Cards',
            description: 'Approve OTP-verified signups right from mobile without waiting for desktop.',
            shortcutPill: 'Quick Approve',
          },
          {
            number: 4,
            xPercent: 50,
            yPercent: 95,
            title: '5-Tab Bottom Dock',
            description: 'Clean dock spacing keeps long user lists scrollable.',
            shortcutPill: 'Dock',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Toggle Precaution Active off ONLY while making admin edits',
        detail: 'Keep Precaution Active turned ON during routine inspection so accidental clicks never alter permissions or rosters.',
      },
      {
        step: 2,
        title: 'Match student portraits in 10 seconds with Batch Photos',
        detail: 'Name photos by roll number (e.g. 1.jpg or 104.png), click Batch Photos inside Student Rosters, verify live preview matches, and upload.',
      },
      {
        step: 3,
        title: 'Run annual Cohort Promotion carefully',
        detail: 'Select current academic year -> target next year, flag repeaters as active and departed students as transferred/archived.',
      },
    ],
    fieldInputs: [
      { field: 'Photo Filenames', inputRule: 'Numeric basename matching enrollment Roll Number', example: '12.jpg -> Roll 12' },
      { field: 'Enrollment Statuses', inputRule: 'Strict check: active, transferred, graduated, archived, completed', example: 'active (repeaters)' },
    ],
    guardRules: [
      {
        condition: 'Import Excel, Batch Photos & Edit buttons are hidden',
        reason: 'Precaution Active safety lock protects production rosters from accidental edits.',
        howToUnblock: 'Click Precaution Active pill in the top-right header of /admin to unlock Edit Mode.',
      },
    ],
  },

  // =========================================================================
  // 12. ADMIN INFRASTRUCTURE: CAD ARCHITECT, AUDIT DIFFS, EMAIL & TRASH
  // =========================================================================
  {
    id: 'visual-admin-infra',
    order: 12,
    role: 'super_admin',
    roleBadge: '12 · Super Admin · Tabs 03–04',
    workflowStep: 4,
    title: 'CAD Floor Architect, Email Alerts, Audit Diffs & Recycle Bin',
    tagline: 'Design digital lab blueprints, deploy PC agents, configure holiday/email rules, inspect JSONB diffs, or restore trash.',
    primaryRoute: { label: 'Open Admin Operations', href: '/admin?tab=operations' },
    shortcutPills: ['CAD Floor', 'Lab Agent', 'Inspect Diff', 'Trash Restore'],
    keywords: ['cad', 'floor architect', 'lab agent', 'operations', 'audit', 'diff', 'jsonb', 'email', 'notification', 'holiday', 'recycle bin', 'archive', 'backup', 'restore'],
    mobileTip: 'Audit Diff inspection works cleanly in slide-out drawers on mobile when checking urgent changes.',
    screenshot: {
      src: '/manual/27-admin-facilities-cad.png',
      alt: 'Admin Tab 03 CAD Floor Architect showing Add PC, Download Lab Agent, Precaution guard, and workstation map',
      variant: 'desktop',
      pins: [
        {
          number: 1,
          xPercent: 21,
          yPercent: 20,
          title: 'Facilities & CAD Sub-Tabs',
          description: 'Manage Labs, CAD Floor Architect, Maintenance Routines, Faults, and Categories.',
          shortcutPill: '5 Tools',
        },
        {
          number: 2,
          xPercent: 51,
          yPercent: 31,
          title: 'Lab Agent Installer & Presets',
          description: 'Download PowerShell PC agent scripts or apply ready row/cluster floor templates.',
          shortcutPill: 'Agent Script',
        },
        {
          number: 3,
          xPercent: 50,
          yPercent: 45,
          title: 'CAD Safety Guard Banner',
          description: 'Prevents accidental PC coordinate drags unless Precaution Active is explicitly unlocked.',
          shortcutPill: 'Guard',
        },
        {
          number: 4,
          xPercent: 70,
          yPercent: 91,
          title: 'Spatial Floor Nodes & Inspector',
          description: 'Drag PCs, doors, boards, or walls onto X/Y grid matching physical lab layout.',
          shortcutPill: 'CAD Grid',
        },
      ],
    },
    stages: [
      {
        id: 'admin-cad',
        label: '1. CAD Architect & Agent',
        summary: 'Lay out 2D room blueprints, place architectural doors/benches, and download kiosk installers.',
        src: '/manual/27-admin-facilities-cad.png',
        alt: 'CAD Floor Architect workspace',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 21,
            yPercent: 20,
            title: 'Facilities & CAD Sub-Tabs',
            description: 'Manage Labs, CAD Floor Architect, Maintenance Routines, Faults, and Categories.',
            shortcutPill: '5 Tools',
          },
          {
            number: 2,
            xPercent: 51,
            yPercent: 31,
            title: 'Lab Agent Installer & Presets',
            description: 'Download PowerShell PC agent scripts or apply ready row/cluster floor templates.',
            shortcutPill: 'Agent Script',
          },
          {
            number: 3,
            xPercent: 50,
            yPercent: 45,
            title: 'CAD Safety Guard Banner',
            description: 'Prevents accidental PC coordinate drags unless Precaution Active is explicitly unlocked.',
            shortcutPill: 'Guard',
          },
          {
            number: 4,
            xPercent: 70,
            yPercent: 91,
            title: 'Spatial Floor Nodes & Inspector',
            description: 'Drag PCs, doors, boards, or walls onto X/Y grid matching physical lab layout.',
            shortcutPill: 'CAD Grid',
          },
        ],
      },
      {
        id: 'admin-operations',
        label: '2. Audit Diffs, Emails & Trash',
        summary: 'Configure holidays & email digests, inspect JSONB before/after diffs, and recover soft-deleted records.',
        src: '/manual/28-admin-operations-audit.png',
        alt: 'Admin Operations tab showing Academic Calendar, Email Engine, Audit Trail rows, Snapshots, and Recycle Bin',
        variant: 'desktop',
        pins: [
          {
            number: 1,
            xPercent: 31,
            yPercent: 20,
            title: 'Holidays & Email Dispatch Logs',
            description: 'Set Dashain/Tihar campus holidays and inspect sent SMTP digests or queue retries.',
            shortcutPill: 'Policy + Email',
          },
          {
            number: 2,
            xPercent: 79,
            yPercent: 20,
            title: 'Snapshots & Recycle Bin',
            description: 'Export full database backups or restore soft-deleted practicals, schedules, and students.',
            shortcutPill: 'Trash Restore',
          },
          {
            number: 3,
            xPercent: 58,
            yPercent: 56,
            title: 'Immutable Audit Trail Rows',
            description: 'Every sensitive edit logs actor, timestamp (AD & BS), and operation category.',
            shortcutPill: 'Append-Only',
          },
          {
            number: 4,
            xPercent: 91,
            yPercent: 56,
            title: 'Inspect Diff Comparison',
            description: 'Click to view side-by-side Before vs After JSONB changes for full accountability.',
            shortcutPill: 'Before/After',
          },
        ],
      },
    ],
    procedureSteps: [
      {
        step: 1,
        title: 'Declare upcoming holidays in Academic Calendar first',
        detail: 'Add festival breaks once in Tab 04 so Live Cockpit and Timetable automatically pause attendance everywhere.',
      },
      {
        step: 2,
        title: 'Verify automated email dispatches in Email Notification Engine',
        detail: 'Inspect sent digests, delivery failures, and SMTP status directly without checking server terminals.',
      },
      {
        step: 3,
        title: 'Recover deleted records safely from Recycle Bin',
        detail: 'Deleted practical logs, schedules, or students wait safely in Recycle Bin & Archives—click Restore before purging forever.',
      },
    ],
    fieldInputs: [
      { field: 'CAD Coordinates', inputRule: 'Drag nodes after unlocking Precaution Active; zero separate status field', example: 'pos_x: 320, pos_y: 180' },
      { field: 'Audit Diff Drawer', inputRule: 'Read-only JSONB comparison of before_state vs after_state', example: 'Roll 14: absent -> present' },
    ],
    guardRules: [
      {
        condition: 'Audit Trail rows cannot be edited or deleted',
        reason: 'audit_ledger is strictly immutable so institutional accountability can never be forged.',
        howToUnblock: 'Use Inspect Diff for verification only; restore deleted operational items via Recycle Bin.',
      },
    ],
    companionActions: [
      {
        title: 'CAD Floor Architect',
        route: '/admin?tab=facilities',
        actionLine: 'Arrange physical PC rows, doors, and benches and grab the Lab Agent installer.',
        badge: 'Tab 03',
      },
      {
        title: 'Recycle Bin & Email Engine',
        route: '/admin?tab=operations',
        actionLine: 'Restore soft-deleted logs or verify daily email dispatch history.',
        badge: 'Tab 04',
      },
    ],
  },
]

export const MANUAL_BADGE_CHEATSHEET: ManualBadgePillItem[] = [
  {
    id: 'badge-optimal',
    pillText: 'Optimal (>= 85%)',
    meaning: 'Healthy attendance rate — green badge means everything is on track.',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-500',
  },
  {
    id: 'badge-normal',
    pillText: 'Normal (75% - 84%)',
    meaning: 'Meets school 75% attendance target cleanly with neutral indigo badge.',
    badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'badge-low',
    pillText: 'Below 75% Target',
    meaning: 'Below 75% school attendance goal — rose flag encourages follow-up.',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-500',
  },
  {
    id: 'badge-pending',
    pillText: 'Awaiting / Action Needed',
    meaning: 'Amber marks unlogged past sessions or seats needing immediate action.',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'badge-precaution',
    pillText: 'Precaution Active',
    meaning: 'Admin safety guard locking edits until toggled open deliberately.',
    badgeClass: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30',
    dotClass: 'bg-zinc-500',
  },
]

export const MANUAL_SHORTCUTS: ManualShortcut[] = [
  { keys: 'Ctrl K / Cmd K', action: 'Open Global Command Search', scope: 'Everywhere' },
  { keys: 'Ctrl B / Cmd B', action: 'Collapse or Expand Left Sidebar', scope: 'Desktop' },
  { keys: 'Ctrl 1 .. 7', action: 'Switch Sidebar Destinations Instantly', scope: 'Desktop' },
  { keys: 'Space + Drag', action: 'Pan & Zoom CAD Lab Floor Map', scope: 'Floor Plan' },
  { keys: 'Esc', action: 'Close Active Search or Modal', scope: 'Everywhere' },
]

export const MANUAL_FAQS: ManualFaqItem[] = [
  {
    id: 'faq-subjects',
    question: 'Why are my assigned subjects missing or uneditable in /profile?',
    answer:
      'Assigned subjects are mapped by Super Admin under Academic Curriculum so schedules stay accurate.',
    roles: ['teacher', 'lab_incharge', 'all'],
    relatedHref: '/profile',
  },
  {
    id: 'faq-holiday',
    question: 'Why does Computer Lab show Institutional Recess instead of seats?',
    answer:
      'Saturdays, Sunday Week-Offs, and declared campus holidays automatically pause daily roll-call logging.',
    roles: ['teacher', 'lab_incharge', 'hod', 'all'],
    relatedHref: '/computer-lab',
  },
  {
    id: 'faq-double',
    question: 'How do I extend or merge a double-period lab session?',
    answer:
      'Open the /schedules period card and pick Extend, or click adjacent chips in /records/new.',
    roles: ['teacher', 'lab_incharge', 'super_admin', 'all'],
    relatedHref: '/schedules',
  },
  {
    id: 'faq-import-locked',
    question: 'Why cannot I see Import Excel or Add Student inside /admin?',
    answer:
      'Click Precaution Active at the top-right of /admin first to unlock Edit Mode.',
    roles: ['super_admin', 'all'],
    relatedHref: '/admin?tab=curriculum',
  },
  {
    id: 'faq-pdf',
    question: 'How do I print the 1-page podium reference card or full handbook?',
    answer:
      'Click Download Visual PDF, pick a role edition or Desk Cheat Sheet, enable Background graphics, and Save PDF.',
    roles: ['all', 'teacher', 'lab_incharge', 'hod', 'super_admin'],
    relatedHref: '/print/manual?edition=desk-card',
  },
]

export function getCardsForRole(role: ManualRoleFilter): ManualVisualCard[] {
  const roleDashboard = ROLE_AUTHENTIC_DASHBOARD_SHOT[role] || ROLE_AUTHENTIC_DASHBOARD_SHOT.all
  const roleVideo = ROLE_AUTHENTIC_VIDEO_TRACKS[role] || ROLE_AUTHENTIC_VIDEO_TRACKS.all

  const baseCards =
    role === 'all'
      ? MANUAL_VISUAL_CARDS
      : MANUAL_VISUAL_CARDS.filter((card) => {
        if (card.role === 'all' || card.role === role) return true
        if (
          role === 'lab_incharge' &&
          (card.id === 'visual-cockpit' ||
            card.id === 'visual-logbook' ||
            card.id === 'visual-incidents' ||
            card.id === 'visual-print-exports')
        ) {
          return true
        }
        if (
          role === 'hod' &&
          (card.id === 'visual-incidents' || card.id === 'visual-logbook')
        ) {
          return true
        }
        return false
      })

  // Inject role-authentic Command Dashboard screenshot/video and MP4 tracks dynamically
  return baseCards.map((card) => {
    const chapterVideo =
      card.id === 'visual-orientation' ? roleVideo : MANUAL_CHAPTER_VIDEO_TRACKS[card.id]

    if (card.id !== 'visual-orientation') {
      return {
        ...card,
        video: chapterVideo,
      }
    }
    const updatedStages = card.stages.map((st) =>
      st.id === 'orientation-dashboard'
        ? {
          ...st,
          src: roleDashboard.src,
          alt: roleDashboard.alt,
          summary: roleDashboard.greetingNote,
        }
        : st
    )
    return {
      ...card,
      screenshot: {
        ...card.screenshot,
        src: roleDashboard.src,
        alt: roleDashboard.alt,
      },
      video: chapterVideo,
      stages: updatedStages,
    }
  })
}

export function filterManualCards(role: ManualRoleFilter, query: string): ManualVisualCard[] {
  const roleScoped = getCardsForRole(role)
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) return roleScoped

  return roleScoped.filter((card) => {
    const stageText = card.stages.flatMap((stage) => [
      stage.label,
      stage.summary,
      ...stage.pins.flatMap((p) => [p.title, p.description, p.shortcutPill || '']),
    ])
    const procedureText = card.procedureSteps.flatMap((s) => [s.title, s.detail])
    const fieldText = card.fieldInputs.flatMap((f) => [f.field, f.inputRule, f.example])
    const guardText = card.guardRules.flatMap((g) => [g.condition, g.reason, g.howToUnblock])
    const haystack = [
      card.id,
      card.title,
      card.tagline,
      card.roleBadge,
      card.mobileTip,
      card.primaryRoute.label,
      card.primaryRoute.href,
      ...card.keywords,
      ...stageText,
      ...procedureText,
      ...fieldText,
      ...guardText,
      ...(card.companionActions?.flatMap((a) => [a.title, a.actionLine, a.route, a.badge || '']) || []),
    ]
      .join(' ')
      .toLowerCase()

    return haystack.includes(trimmed)
  })
}

export function normalizeManualEdition(raw?: string | string[] | null): ManualRoleFilter {
  const candidate = Array.isArray(raw) ? raw[0] : raw
  if (
    candidate === 'teacher' ||
    candidate === 'lab_incharge' ||
    candidate === 'hod' ||
    candidate === 'super_admin' ||
    candidate === 'all'
  ) {
    return candidate
  }
  return 'all'
}

export function normalizePrintableEdition(raw?: string | string[] | null): ManualPrintEdition {
  const candidate = Array.isArray(raw) ? raw[0] : raw
  if (candidate === 'desk-card') return 'desk-card'
  return normalizeManualEdition(candidate)
}
