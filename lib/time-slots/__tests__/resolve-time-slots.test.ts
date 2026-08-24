import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  resolveTimeSlots,
  resolveTimeSlotsWithAvailability,
} from "@/lib/time-slots/resolver"
import { getOpeningHoursForDate } from "@/lib/time-slots/generator"
import { weekdayInZone } from "@/lib/dates"
import {
  createVenueFixture,
  disconnectTestPrisma,
  getTestPrisma,
  resetDatabase,
} from "@/tests/helpers"

describe("Phase 3 — resolveTimeSlots regression", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("resolveTimeSlots with date does not throw and does not mutate Date", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const date = new Date("2025-06-18T12:00:00.000Z")
    const before = date.getTime()
    const slots = await resolveTimeSlots({
      date,
      sectionId: venue.section.id,
      locationId: venue.location.id,
    })
    expect(Array.isArray(slots)).toBe(true)
    expect(date.getTime()).toBe(before)
    expect(slots).toContain(venue.sans)
  })

  it("WithAvailability marks closed sans unavailable", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const prisma = getTestPrisma()
    const date = new Date("2025-06-18T12:00:00.000Z")
    await prisma.sectionClosure.create({
      data: {
        sectionId: venue.section.id,
        date: date,
        sans: venue.sans,
        reason: "closed for test",
      },
    })

    const infos = await resolveTimeSlotsWithAvailability({
      date,
      sectionId: venue.section.id,
      locationId: venue.location.id,
    })
    const target = infos.find((i) => i.sans === venue.sans)
    expect(target?.isClosed).toBe(true)
    expect(target?.isAvailable).toBe(false)
  })

  it("generator weekday matches Tehran civil weekday near midnight UTC", () => {
    // Instant that is still June 17 in US but June 18 in Tehran
    const instant = new Date("2025-06-17T21:00:00.000Z")
    const hours = getOpeningHoursForDate(
      {
        default: [{ open: "20:00", close: "02:00" }],
        days: {
          3: [{ open: "21:00", close: "01:00" }],
        },
      },
      instant,
      "Asia/Tehran"
    )
    expect(weekdayInZone("2025-06-18", "Asia/Tehran")).toBe(3)
    expect(hours).toEqual([{ open: "21:00", close: "01:00" }])
  })
})
