/**
 * Institutional Calendar & Operational Recess Policy
 * Single authoritative rule engine for holiday suspensions, Saturday Statutory Off,
 * and Sunday Week Off Policy.
 */

import { type HolidayItem, isDateWithinHoliday } from '@/lib/master-data'
import { getCalendarSettingsAction } from '@/app/actions/settings'
import { getAcademicHolidays } from '@/app/actions/holidays'
import type { CalendarSettings } from '@/lib/calendar-settings'

export type { CalendarSettings } from '@/lib/calendar-settings'

export interface DateSuspensionStatus {
  isSuspended: boolean
  type?: 'holiday' | 'recess'
  title?: string
  badge?: string
  description?: string
  holiday?: HolidayItem
}

/**
 * Synchronous client & server evaluator for date operational status.
 */
export function evaluateDateSuspension(
  dateStrInput: string | Date,
  customHolidays?: HolidayItem[],
  settings?: Partial<CalendarSettings>
): DateSuspensionStatus {
  const dateStr = typeof dateStrInput === 'string'
    ? dateStrInput.split('T')[0].trim()
    : dateStrInput.toISOString().split('T')[0]

  const holidaysList = customHolidays ?? []

  // 1. Check Official Institutional & Cultural Holidays
  const matchingHoliday = holidaysList.find((h) => isDateWithinHoliday(dateStr, h))
  if (matchingHoliday) {
    const title = matchingHoliday.title || matchingHoliday.name || 'Institutional Holiday'
    return {
      isSuspended: true,
      type: 'holiday',
      title,
      badge: 'Gazetted Public Holiday',
      description: `All laboratory practicals, student attendance tallies, and instructor session logs are suspended for ${title}. Routine timetable resumes on the next scheduled academic day.`,
      holiday: matchingHoliday,
    }
  }

  // 2. Check Weekly Off & Recess Policies
  // Parse day of week in Nepal context
  const [year, month, day] = dateStr.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  const dayIndex = d.getUTCDay() // 0 = Sunday, 6 = Saturday

  const sundayWeekend = Boolean(settings?.sundayWeekend) // default: false (Nepal standard work day unless toggled ON)

  if (dayIndex === 6) {
    return {
      isSuspended: true,
      type: 'recess',
      title: 'Saturday Statutory Weekend',
      badge: 'Official Weekly Off',
      description: 'Saturday is the official statutory weekly holiday in Nepal. Laboratory practical sessions are suspended.',
    }
  }

  if (dayIndex === 0 && sundayWeekend) {
    return {
      isSuspended: true,
      type: 'recess',
      title: 'Sunday Institutional Week Off',
      badge: 'Week Off Active',
      description: 'Sunday is declared as an institutional week off under institutional policy. Practical sessions and timetables are suspended on Sundays.',
    }
  }

  return {
    isSuspended: false,
  }
}

/**
 * Server-Side Authoritative Date Suspension Check
 * Queries PostgreSQL single source of truth for calendar_settings and holidays.
 */
export async function checkServerDateSuspension(
  dateStrInput: string | Date
): Promise<DateSuspensionStatus> {
  try {
    const [calendarSettingsResult, dynamicHolidays] = await Promise.all([
      getCalendarSettingsAction(),
      getAcademicHolidays(),
    ])

    if (!calendarSettingsResult.success) {
      throw new Error(calendarSettingsResult.error)
    }

    return evaluateDateSuspension(dateStrInput, dynamicHolidays, calendarSettingsResult.data)
  } catch (err) {
    console.error('[LMR] Unable to verify calendar suspension policy:', err)
    return {
      isSuspended: true,
      type: 'recess',
      title: 'Calendar Policy Verification Required',
      badge: 'Verification Required',
      description: 'Practical logging is paused because institutional calendar settings could not be verified.',
    }
  }
}
