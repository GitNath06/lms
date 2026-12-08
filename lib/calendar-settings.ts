export interface CalendarSettings {
  startDay: 'sun' | 'mon'
  sundayWeekend: boolean
  saturdayWeekend: boolean
}

export const DEFAULT_CALENDAR_SETTINGS: CalendarSettings = {
  startDay: 'sun',
  sundayWeekend: false,
  saturdayWeekend: true,
}

export function normalizeCalendarSettings(value: unknown): CalendarSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Calendar settings must be a JSON object.')
  }

  const settings = value as Record<string, unknown>
  const startDay = settings.startDay === undefined
    ? DEFAULT_CALENDAR_SETTINGS.startDay
    : settings.startDay
  const sundayWeekend = settings.sundayWeekend === undefined
    ? DEFAULT_CALENDAR_SETTINGS.sundayWeekend
    : settings.sundayWeekend
  const saturdayWeekend = settings.saturdayWeekend === undefined
    ? DEFAULT_CALENDAR_SETTINGS.saturdayWeekend
    : settings.saturdayWeekend

  if (startDay !== 'sun' && startDay !== 'mon') {
    throw new Error('Calendar settings contain an invalid startDay.')
  }
  if (typeof sundayWeekend !== 'boolean' || typeof saturdayWeekend !== 'boolean') {
    throw new Error('Calendar weekend settings must be boolean values.')
  }

  return { startDay, sundayWeekend, saturdayWeekend: true }
}
