import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { format } from "date-fns-jalali"
import { dayBounds, OCCUPYING_RESERVATION_STATUSES } from "@/lib/reservations/occupancy"
import { calculatePrice } from "@/lib/pricing/engine"
import {
  civilDayRangeUtc,
  toCivilDateInZone,
  weekdayInZone,
  zonedDateTimeToUtc,
} from "@/lib/dates"
import { checkSectionCapacity } from "@/lib/capacity/calculator"
import {
  createTestUser,
  createVenueFixture,
  getTestPrisma,
  resetDatabase,
  disconnectTestPrisma,
} from "@/tests/helpers"

describe("Phase 3 — date characterization", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("OCCUPYING includes seated and payment_completed", () => {
    expect(OCCUPYING_RESERVATION_STATUSES).toEqual(
      expect.arrayContaining([
        "pending",
        "confirmed",
        "seated",
        "payment_completed",
      ])
    )
  })

  it("dayBounds matches civilDayRangeUtc", () => {
    const { startOfDay, endOfDay, civilDate } = dayBounds(
      "2025-02-11",
      "Asia/Tehran"
    )
    expect(civilDate).toBe("2025-02-11")
    const range = civilDayRangeUtc("2025-02-11", "Asia/Tehran")
    expect(startOfDay.toISOString()).toBe(range.gte.toISOString())
    expect(endOfDay.getTime()).toBe(range.lt.getTime() - 1)
  })

  it("capacity uses venue civil day", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09130000001" })
    const prisma = getTestPrisma()
    const stored = civilDayRangeUtc("2025-06-15", "Asia/Tehran").gte

    await prisma.reservation.create({
      data: {
        userId: user.id,
        locationId: venue.location.id,
        date: stored,
        sans: venue.sans,
        guestCount: 2,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
        status: "confirmed",
        paymentStatus: "unpaid",
      },
    })

    const check = await checkSectionCapacity(
      venue.section.id,
      new Date("2025-06-15T12:00:00.000Z"),
      venue.sans,
      2,
      venue.tables[0].id
    )
    expect(check.available).toBe(false)
  })

  it("seated occupies; cancelled does not", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09130000002" })
    const prisma = getTestPrisma()
    const date = civilDayRangeUtc("2025-06-16", "Asia/Tehran").gte

    await prisma.reservation.create({
      data: {
        userId: user.id,
        locationId: venue.location.id,
        date,
        sans: venue.sans,
        guestCount: 2,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
        status: "seated",
        paymentStatus: "unpaid",
      },
    })

    expect(
      (
        await checkSectionCapacity(
          venue.section.id,
          date,
          venue.sans,
          2,
          venue.tables[0].id
        )
      ).available
    ).toBe(false)

    await prisma.reservation.updateMany({
      where: { tableId: venue.tables[0].id },
      data: { status: "cancelled" },
    })

    expect(
      (
        await checkSectionCapacity(
          venue.section.id,
          date,
          venue.sans,
          2,
          venue.tables[0].id
        )
      ).available
    ).toBe(true)
  })

  it("pricing weekday uses venue zone", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const prisma = getTestPrisma()
    expect(weekdayInZone("2025-06-18", "Asia/Tehran")).toBe(3)

    await prisma.pricingRule.create({
      data: {
        sectionId: venue.section.id,
        dayOfWeek: [3],
        specificDate: null,
        sans: null,
        minReservePerPerson: 500000,
        minOrderPerPerson: 0,
        isActive: true,
      },
    })

    const price = await calculatePrice(
      "2025-06-18",
      2,
      venue.section.id,
      venue.sans,
      null,
      "Asia/Tehran"
    )
    expect(price.minReservePerPerson).toBe(500000)
    expect(price.finalAmount).toBe(1000000)
  })

  it("cancel helper zoned wall clock", () => {
    expect(
      zonedDateTimeToUtc("2025-06-18", "21:00", "Asia/Tehran").toISOString()
    ).toBe("2025-06-18T17:30:00.000Z")
  })

  it("Jalali display sanity", () => {
    const noonUtc = new Date("2025-02-11T09:00:00.000Z")
    expect(toCivilDateInZone(noonUtc, "Asia/Tehran")).toBe("2025-02-11")
    expect(format(noonUtc, "yyyy/MM/dd")).toMatch(/^1403\/11\//)
  })
})
