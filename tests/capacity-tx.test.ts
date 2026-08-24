import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { checkSectionCapacity } from "@/lib/capacity/calculator"
import { civilDateToUtcMidnight } from "@/lib/dates"
import {
  createTestUser,
  createVenueFixture,
  disconnectTestPrisma,
  getTestPrisma,
  resetDatabase,
} from "@/tests/helpers"

describe("Phase 3 — capacity tx visibility", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("checkSectionCapacity with tx sees uncommitted insert", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09160000001" })
    const prisma = getTestPrisma()
    const date = civilDateToUtcMidnight("2025-11-01", "Asia/Tehran")

    await prisma.$transaction(async (tx) => {
      await tx.reservation.create({
        data: {
          userId: user.id,
          locationId: venue.location.id,
          date,
          sans: venue.sans,
          guestCount: 2,
          sectionId: venue.section.id,
          tableId: venue.tables[0].id,
          status: "confirmed",
          paymentStatus: "unpaid",
        },
      })

      const inside = await checkSectionCapacity(
        venue.section.id,
        date,
        venue.sans,
        2,
        venue.tables[0].id,
        tx
      )
      expect(inside.available).toBe(false)
    })
  })
})
