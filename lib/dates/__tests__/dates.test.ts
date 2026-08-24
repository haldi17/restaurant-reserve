import { describe, expect, it } from "vitest"
import {
  civilDateToUtcMidnight,
  civilDayBoundsForPrisma,
  civilDayRangeUtc,
  formatCivilDate,
  fromDisplayCalendar,
  getVenueTemporalConfig,
  parseCivilDate,
  persianToIso,
  toCivilDateInZone,
  toDisplayCalendar,
  weekdayInZone,
  zonedDateTimeToUtc,
} from "@/lib/dates"
import * as dates from "@/lib/dates"

describe("Phase 1 — lib/dates helpers", () => {
  it("ISO round-trip is stable", () => {
    const d = parseCivilDate("2025-02-11")
    expect(formatCivilDate(d)).toBe("2025-02-11")
  })

  it("civilDayRangeUtc Tehran Feb 11 2025 is pinned", () => {
    const a = civilDayRangeUtc("2025-02-11", "Asia/Tehran")
    expect(a.gte.toISOString()).toBe("2025-02-10T20:30:00.000Z")
    expect(a.lt.toISOString()).toBe("2025-02-11T20:30:00.000Z")
  })

  it("civilDayBoundsForPrisma end is lt - 1ms", () => {
    const range = civilDayRangeUtc("2025-02-11", "Asia/Tehran")
    const bounds = civilDayBoundsForPrisma("2025-02-11", "Asia/Tehran")
    expect(bounds.startOfDay.toISOString()).toBe(range.gte.toISOString())
    expect(bounds.endOfDay.getTime()).toBe(range.lt.getTime() - 1)
  })

  it("civilDateToUtcMidnight stores UTC noon of civil day", () => {
    const midnight = civilDateToUtcMidnight("2025-02-11", "Asia/Tehran")
    expect(midnight.toISOString()).toBe("2025-02-11T12:00:00.000Z")
  })

  it("Persian 1403/11/22 maps near 2025-02-10/11", () => {
    const iso = persianToIso(1403, 11, 22)
    expect(iso).toMatch(/^2025-02-1[01]$/)
    const display = toDisplayCalendar(iso, "persian")
    expect(display.calendar.identifier).toBe("persian")
    expect(display.year).toBe(1403)
    expect(display.month).toBe(11)
  })

  it("fromDisplayCalendar gregory returns ISO", () => {
    expect(fromDisplayCalendar(2025, 2, 11, "gregory")).toBe("2025-02-11")
  })

  it("London day range differs from Tehran", () => {
    const tehran = civilDayRangeUtc("2025-06-15", "Asia/Tehran")
    const london = civilDayRangeUtc("2025-06-15", "Europe/London")
    expect(tehran.gte.toISOString()).not.toBe(london.gte.toISOString())
    expect(london.gte.toISOString()).toBe("2025-06-14T23:00:00.000Z")
  })

  it("weekdayInZone for 2025-06-18 is 3", () => {
    expect(weekdayInZone("2025-06-18", "Asia/Tehran")).toBe(3)
  })

  it("toCivilDateInZone near Tehran midnight differs by zone", () => {
    const instant = new Date("2025-02-10T20:30:00.000Z")
    expect(toCivilDateInZone(instant, "Asia/Tehran")).toBe("2025-02-11")
    expect(toCivilDateInZone(instant, "UTC")).toBe("2025-02-10")
    expect(toCivilDateInZone("2025-02-11", "Asia/Tehran")).toBe("2025-02-11")
  })

  it("zonedDateTimeToUtc 21:00 Tehran", () => {
    expect(
      zonedDateTimeToUtc("2025-06-18", "21:00", "Asia/Tehran").toISOString()
    ).toBe("2025-06-18T17:30:00.000Z")
  })

  it("getVenueTemporalConfig defaults and gregory override", () => {
    expect(getVenueTemporalConfig(null)).toEqual({
      timeZone: "Asia/Tehran",
      calendar: "persian",
    })
    expect(
      getVenueTemporalConfig({ timeZone: "UTC", calendar: "gregory" })
    ).toEqual({ timeZone: "UTC", calendar: "gregory" })
  })
})

describe("Phase 1 — dates exports wiring", () => {
  const expected = [
    "DEFAULT_VENUE_TIME_ZONE",
    "DEFAULT_VENUE_CALENDAR",
    "getVenueTemporalConfig",
    "parseCivilDate",
    "formatCivilDate",
    "civilDayRangeUtc",
    "civilDayBoundsForPrisma",
    "weekdayInZone",
    "toDisplayCalendar",
    "persianToIso",
    "fromDisplayCalendar",
    "nowUtc",
    "todayIsoInZone",
    "toCivilDateInZone",
    "civilDateToUtcMidnight",
    "getHostTimeZone",
    "zonedDateTimeToUtc",
  ]

  it("exports all required public symbols", () => {
    for (const name of expected) {
      expect(dates).toHaveProperty(name)
      expect((dates as Record<string, unknown>)[name]).toBeDefined()
    }
  })
})
