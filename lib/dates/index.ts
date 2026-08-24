import {
  CalendarDate,
  GregorianCalendar,
  PersianCalendar,
  parseDate,
  toCalendar,
  toZoned,
  getLocalTimeZone,
  today,
} from "@internationalized/date"

export const DEFAULT_VENUE_TIME_ZONE = "Asia/Tehran"
export const DEFAULT_VENUE_CALENDAR = "persian" as const

export type VenueCalendarId = "persian" | "gregory"

export interface VenueTemporalConfig {
  timeZone: string
  calendar: VenueCalendarId
}

export function getVenueTemporalConfig(location?: {
  timeZone?: string | null
  calendar?: string | null
} | null): VenueTemporalConfig {
  const calendar =
    location?.calendar === "gregory" ? "gregory" : DEFAULT_VENUE_CALENDAR
  return {
    timeZone: location?.timeZone || DEFAULT_VENUE_TIME_ZONE,
    calendar,
  }
}

/** Parse ISO date-only YYYY-MM-DD (Gregorian, calendar-neutral). */
export function parseCivilDate(isoDate: string): CalendarDate {
  return parseDate(isoDate)
}

export function formatCivilDate(date: CalendarDate): string {
  return date.toString()
}

/**
 * UTC half-open day range [gte, lt) for a civil ISO date in an IANA zone.
 * Independent of process TZ.
 */
export function civilDayRangeUtc(
  isoDate: string,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): { gte: Date; lt: Date } {
  const civil = parseCivilDate(isoDate)
  const startZoned = toZoned(civil, timeZone)
  const next = civil.add({ days: 1 })
  const endZoned = toZoned(next, timeZone)
  return {
    gte: startZoned.toDate(),
    lt: endZoned.toDate(),
  }
}

/** Inclusive end-of-day Date for Prisma `lte` queries (1ms before next day). */
export function civilDayBoundsForPrisma(
  isoDate: string,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): { startOfDay: Date; endOfDay: Date } {
  const { gte, lt } = civilDayRangeUtc(isoDate, timeZone)
  return {
    startOfDay: gte,
    endOfDay: new Date(lt.getTime() - 1),
  }
}

/** Weekday 0=Sunday … 6=Saturday in the venue zone for that civil day. */
export function weekdayInZone(
  isoDate: string,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): number {
  const civil = parseCivilDate(isoDate)
  const zoned = toZoned(civil, timeZone).set({
    hour: 12,
    minute: 0,
    second: 0,
    millisecond: 0,
  })
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).formatToParts(zoned.toDate())
  const wd = parts.find((p) => p.type === "weekday")?.value
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  return map[wd || "Sun"] ?? 0
}

export function toDisplayCalendar(
  isoDate: string,
  calendar: VenueCalendarId = "persian"
): CalendarDate {
  const civil = parseCivilDate(isoDate)
  if (calendar === "persian") {
    return toCalendar(civil, new PersianCalendar())
  }
  return civil
}

export function persianToIso(year: number, month: number, day: number): string {
  const persian = new CalendarDate(new PersianCalendar(), year, month, day)
  const gregorian = toCalendar(persian, new GregorianCalendar())
  return formatCivilDate(gregorian)
}

export function fromDisplayCalendar(
  year: number,
  month: number,
  day: number,
  calendar: VenueCalendarId = "persian"
): string {
  if (calendar === "persian") {
    return persianToIso(year, month, day)
  }
  return formatCivilDate(new CalendarDate(year, month, day))
}

export function nowUtc(): Date {
  return new Date()
}

export function todayIsoInZone(
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): string {
  return today(timeZone).toString()
}

/**
 * Normalize any Date / ISO datetime / ISO date into civil YYYY-MM-DD in zone.
 */
export function toCivilDateInZone(
  input: Date | string,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): string {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input
  }
  const date = typeof input === "string" ? new Date(input) : input
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const y = parts.find((p) => p.type === "year")?.value
  const m = parts.find((p) => p.type === "month")?.value
  const d = parts.find((p) => p.type === "day")?.value
  return `${y}-${m}-${d}`
}

/** Store business day as a stable UTC noon instant for that civil ISO date.
 *  Using noon (not venue midnight) keeps DATE(timestamptz) == civil day in SQL,
 *  which enables a simple partial unique index without non-IMMUTABLE AT TIME ZONE.
 */
export function civilDateToUtcMidnight(
  isoDate: string,
  _timeZone: string = DEFAULT_VENUE_TIME_ZONE
): Date {
  return new Date(`${isoDate}T12:00:00.000Z`)
}

export function getHostTimeZone(): string {
  try {
    return getLocalTimeZone()
  } catch {
    return "UTC"
  }
}

/**
 * Combine civil date + HH:mm wall clock in venue zone → absolute Date (UTC instant).
 */
export function zonedDateTimeToUtc(
  isoDate: string,
  timeHHmm: string,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): Date {
  const [hour, minute] = timeHHmm.split(":").map(Number)
  const civil = parseCivilDate(isoDate)
  return toZoned(civil, timeZone)
    .set({
      hour: hour || 0,
      minute: minute || 0,
      second: 0,
      millisecond: 0,
    })
    .toDate()
}
