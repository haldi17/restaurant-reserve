import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  createReservationAtomic,
  ReservationCreateError,
} from "@/lib/reservations/create"
import { checkSectionCapacity } from "@/lib/capacity/calculator"
import { civilDateToUtcMidnight } from "@/lib/dates"
import {
  createTestUser,
  createVenueFixture,
  disconnectTestPrisma,
  ensureUniqueIndex,
  getTestPrisma,
  resetDatabase,
} from "./helpers"

describe("Phase 4 — double-booking safety", () => {
  beforeEach(async () => {
    await resetDatabase()
    await ensureUniqueIndex()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("allows only one of two concurrent same-table creates", async () => {
    const venue = await createVenueFixture({ tableCount: 1, tableCapacity: 4 })
    const userA = await createTestUser({ phone: "09100000001" })
    const userB = await createTestUser({ phone: "09100000002" })
    const dateIso = new Date().toISOString()
    const tableId = venue.tables[0].id

    const input = {
      date: dateIso,
      sans: venue.sans,
      guestCount: 2,
      locationId: venue.location.id,
      sectionId: venue.section.id,
      tableId,
    }

    const results = await Promise.allSettled([
      createReservationAtomic(input, { userId: userA.id, role: "client" }),
      createReservationAtomic(input, { userId: userB.id, role: "client" }),
    ])

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1)

    const count = await getTestPrisma().reservation.count({
      where: { tableId, sans: venue.sans },
    })
    expect(count).toBe(1)
  })

  it("auto-assign race on 1 table yields one winner", async () => {
    const venue = await createVenueFixture({ tableCount: 1, tableCapacity: 4 })
    const userA = await createTestUser({ phone: "09100000003" })
    const userB = await createTestUser({ phone: "09100000004" })
    const input = {
      date: new Date().toISOString(),
      sans: venue.sans,
      guestCount: 2,
      locationId: venue.location.id,
      sectionId: venue.section.id,
      tableId: null as string | null,
    }

    const results = await Promise.allSettled([
      createReservationAtomic(input, { userId: userA.id, role: "client" }),
      createReservationAtomic(input, { userId: userB.id, role: "client" }),
    ])

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
    const rows = await getTestPrisma().reservation.findMany({
      where: { sectionId: venue.section.id, sans: venue.sans },
    })
    expect(rows).toHaveLength(1)
    expect(rows[0].tableId).toBe(venue.tables[0].id)
  })

  it("auto-assign on 2 tables allows both concurrent bookings", async () => {
    const venue = await createVenueFixture({ tableCount: 2, tableCapacity: 4 })
    const userA = await createTestUser({ phone: "09100000013" })
    const userB = await createTestUser({ phone: "09100000014" })
    const input = {
      date: new Date().toISOString(),
      sans: venue.sans,
      guestCount: 2,
      locationId: venue.location.id,
      sectionId: venue.section.id,
      tableId: null as string | null,
    }

    const results = await Promise.allSettled([
      createReservationAtomic(input, { userId: userA.id, role: "client" }),
      createReservationAtomic(input, { userId: userB.id, role: "client" }),
    ])

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2)
  })

  it("promo usageLimit=1 allows only one concurrent use", async () => {
    const venue = await createVenueFixture({ tableCount: 2, tableCapacity: 4 })
    const prisma = getTestPrisma()
    const promo = await prisma.promoCode.create({
      data: {
        code: "ONCE",
        type: "fixed",
        value: 10000,
        usageLimit: 1,
        usedCount: 0,
        isActive: true,
      },
    })
    const userA = await createTestUser({ phone: "09100000005" })
    const userB = await createTestUser({ phone: "09100000006" })
    const base = {
      date: new Date().toISOString(),
      sans: venue.sans,
      guestCount: 2,
      locationId: venue.location.id,
      sectionId: venue.section.id,
      promoCode: "ONCE",
    }

    const results = await Promise.allSettled([
      createReservationAtomic(
        { ...base, tableId: venue.tables[0].id },
        { userId: userA.id, role: "client" }
      ),
      createReservationAtomic(
        { ...base, tableId: venue.tables[1].id },
        { userId: userB.id, role: "client" }
      ),
    ])

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
    const updated = await prisma.promoCode.findUnique({ where: { id: promo.id } })
    expect(updated?.usedCount).toBe(1)
  })

  it("partial unique index rejects conflicting active row", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09100000007" })
    const prisma = getTestPrisma()
    const storedDate = civilDateToUtcMidnight("2025-06-18", "Asia/Tehran")

    await createReservationAtomic(
      {
        date: "2025-06-18",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: user.id, role: "client" }
    )

    await expect(
      prisma.reservation.create({
        data: {
          userId: user.id,
          locationId: venue.location.id,
          date: storedDate,
          sans: venue.sans,
          guestCount: 2,
          sectionId: venue.section.id,
          tableId: venue.tables[0].id,
          status: "confirmed",
          paymentStatus: "unpaid",
        },
      })
    ).rejects.toThrow()
  })

  it("payment_completed and seated occupy; cancelled/no_show do not", async () => {
    const prisma = getTestPrisma()
    const date = civilDateToUtcMidnight("2025-07-01", "Asia/Tehran")

    for (const status of ["payment_completed", "seated"] as const) {
      await resetDatabase()
      await ensureUniqueIndex()
      const v = await createVenueFixture({ tableCount: 1 })
      const u = await createTestUser({
        phone: `0910000${status === "seated" ? "801" : "802"}`,
      })
      await prisma.reservation.create({
        data: {
          userId: u.id,
          locationId: v.location.id,
          date,
          sans: v.sans,
          guestCount: 2,
          sectionId: v.section.id,
          tableId: v.tables[0].id,
          status,
          paymentStatus: status === "payment_completed" ? "paid" : "unpaid",
        },
      })
      expect(
        (
          await checkSectionCapacity(
            v.section.id,
            date,
            v.sans,
            2,
            v.tables[0].id
          )
        ).available
      ).toBe(false)
    }

    await resetDatabase()
    await ensureUniqueIndex()
    const v2 = await createVenueFixture({ tableCount: 1 })
    const u2 = await createTestUser({ phone: "09100000099" })
    const u3 = await createTestUser({ phone: "09100000098" })
    await prisma.reservation.create({
      data: {
        userId: u2.id,
        locationId: v2.location.id,
        date,
        sans: v2.sans,
        guestCount: 2,
        sectionId: v2.section.id,
        tableId: v2.tables[0].id,
        status: "cancelled",
        paymentStatus: "unpaid",
      },
    })
    expect(
      (
        await checkSectionCapacity(
          v2.section.id,
          date,
          v2.sans,
          2,
          v2.tables[0].id
        )
      ).available
    ).toBe(true)

    await createReservationAtomic(
      {
        date: "2025-07-01",
        sans: v2.sans,
        guestCount: 2,
        locationId: v2.location.id,
        sectionId: v2.section.id,
        tableId: v2.tables[0].id,
      },
      { userId: u3.id, role: "client" }
    )
  })
})
