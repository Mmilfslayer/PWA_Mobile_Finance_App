import { formatInTimeZone, toZonedTime, fromZonedTime } from 'date-fns-tz'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  startOfDay,
  endOfDay,
  subDays,
} from 'date-fns'

// Every date calculation in this app — "today", month boundaries, day grouping —
// must use Africa/Cairo, never the browser's local timezone. This matters for
// daily summaries and "new day" detection regardless of where the device thinks it is.
export const APP_TIMEZONE = 'Africa/Cairo'

/** Current moment, expressed as a Date whose wall-clock fields are Cairo-local. */
export function nowInCairo() {
  return toZonedTime(new Date(), APP_TIMEZONE)
}

/** ISO date string (yyyy-MM-dd) for "today" in Cairo. Used for default form dates & day grouping. */
export function todayCairoISO() {
  return formatInTimeZone(new Date(), APP_TIMEZONE, 'yyyy-MM-dd')
}

/** Format any stored ISO timestamp into a Cairo-local display string. */
export function formatCairo(isoString, fmt = 'd MMM yyyy') {
  return formatInTimeZone(new Date(isoString), APP_TIMEZONE, fmt)
}

export function formatCairoTime(isoString) {
  return formatInTimeZone(new Date(isoString), APP_TIMEZONE, 'h:mm a')
}

/** Convert a Cairo wall-clock Date (e.g. from a date picker) to a true UTC instant for storage. */
export function cairoToUTC(zonedDate) {
  return fromZonedTime(zonedDate, APP_TIMEZONE)
}

/** Cairo-local day key (yyyy-MM-dd) for any stored ISO timestamp — used to group "Recent Activity" by day. */
export function dayKeyCairo(isoString) {
  return formatInTimeZone(new Date(isoString), APP_TIMEZONE, 'yyyy-MM-dd')
}

/** Month key (yyyy-MM) in Cairo time — used for "this month" rollups. */
export function monthKeyCairo(isoString) {
  return formatInTimeZone(new Date(isoString), APP_TIMEZONE, 'yyyy-MM')
}

/** Start/end of "this month" in Cairo, returned as UTC instants safe for range comparisons. */
export function currentMonthRangeCairo() {
  const nowCairo = nowInCairo()
  const start = startOfMonth(nowCairo)
  const end = endOfMonth(nowCairo)
  return { start: fromZonedTime(start, APP_TIMEZONE), end: fromZonedTime(end, APP_TIMEZONE) }
}

export function currentWeekRangeCairo() {
  const nowCairo = nowInCairo()
  const start = startOfWeek(nowCairo, { weekStartsOn: 6 }) // Saturday — Egypt week start
  const end = endOfWeek(nowCairo, { weekStartsOn: 6 })
  return { start: fromZonedTime(start, APP_TIMEZONE), end: fromZonedTime(end, APP_TIMEZONE) }
}

export function lastNDaysRangeCairo(n) {
  const nowCairo = nowInCairo()
  const start = startOfDay(subDays(nowCairo, n - 1))
  const end = endOfDay(nowCairo)
  return { start: fromZonedTime(start, APP_TIMEZONE), end: fromZonedTime(end, APP_TIMEZONE) }
}

/** Inclusive range check: is the given ISO timestamp within [start, end]? */
export function isWithinRange(isoString, start, end) {
  const t = new Date(isoString).getTime()
  return t >= start.getTime() && t <= end.getTime()
}

/** Number of whole days between two yyyy-MM-dd date strings, inclusive of both ends. */
export function daysInclusive(startDateStr, endDateStr) {
  const start = new Date(startDateStr + 'T00:00:00')
  const end = new Date(endDateStr + 'T00:00:00')
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000)
  return Math.max(1, diff + 1)
}
