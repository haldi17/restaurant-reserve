import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import {
  createReservationAtomic,
  ReservationCreateError,
} from "@/lib/reservations/create"
import {
  assertPaymentGatewayShape,
  authHeaderFor,
  createTestUser,
  createVenueFixture,
  disconnectTestPrisma,
  ensureUniqueIndex,
  getTestPrisma,
  resetDatabase,
} from "./helpers"

vi.mock("@/lib/sms/dgtech24", async () => {
  const actual = await vi.importActual<typeof import("@/lib/sms/dgtech24")>(
    "@/lib/sms/dgtech24"
  )
  return {
    ...actual,
    sendReservationConfirmation: vi.fn().mockResolvedValue(true),
  }
})

import { sendReservationConfirmation } from "@/lib/sms/dgtech24"

describe("Phase 4 — createReservationAtomic behavior", () => {
  beforeEach(async () => {
    await resetDatabase()
    await ensureUniqueIndex()
    vi.mocked(sendReservationConfirmation).mockClear()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("client without auto_confirm gets pending", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09120000001" })
    const result = await createReservationAtomic(
      {
        date: "2025-08-01",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: user.id, role: "client" }
    )
    expect(result.reservation.status).toBe("pending")
    assertPaymentGatewayShape(result.payment as unknown as Record<string, unknown>)
    expect(sendReservationConfirmation).not.toHaveBeenCalled()
  })

  it("client with auto_confirm gets confirmed", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09120000002" })
    await getTestPrisma().appSettings.create({
      data: { key: "auto_confirm_reservations", value: true },
    })
    const result = await createReservationAtomic(
      {
        date: "2025-08-02",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: user.id, role: "client" }
    )
    expect(result.reservation.status).toBe("confirmed")
  })

  it("staff creates confirmed guest and sends SMS", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const staff = await createTestUser({
      phone: "09120000003",
      role: "staff",
      name: "Staff",
    })
    await getTestPrisma().staffSectionAssignment.create({
      data: { staffId: staff.id, sectionId: venue.section.id },
    })

    const result = await createReservationAtomic(
      {
        date: "2025-08-03",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
        name: "Guest",
        phone: "09121112233",
      },
      { userId: staff.id, role: "staff" }
    )

    expect(result.reservation.status).toBe("confirmed")
    expect(result.reservation.user?.phone).toBe("09121112233")
    expect(sendReservationConfirmation).toHaveBeenCalledTimes(1)
  })

  it("staff without section assignment gets 403", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const staff = await createTestUser({ phone: "09120000004", role: "staff" })
    await expect(
      createReservationAtomic(
        {
          date: "2025-08-04",
          sans: venue.sans,
          guestCount: 2,
          locationId: venue.location.id,
          sectionId: venue.section.id,
          tableId: venue.tables[0].id,
          name: "Guest",
          phone: "09121112234",
        },
        { userId: staff.id, role: "staff" }
      )
    ).rejects.toMatchObject({ status: 403 })
  })

  it("promo discount applied to payment amount", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09120000005" })
    await getTestPrisma().promoCode.create({
      data: {
        code: "SAVE10",
        type: "fixed",
        value: 10000,
        usageLimit: 10,
        usedCount: 0,
        isActive: true,
      },
    })
    const result = await createReservationAtomic(
      {
        date: "2025-08-05",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
        promoCode: "SAVE10",
      },
      { userId: user.id, role: "client" }
    )
    expect(result.payment.discountAmount).toBe(10000)
    expect(result.payment.amount).toBe(result.price.finalAmount - 10000)
  })

  it("second same-table create throws ReservationCreateError", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const userA = await createTestUser({ phone: "09120000006" })
    const userB = await createTestUser({ phone: "09120000007" })
    const input = {
      date: "2025-08-06",
      sans: venue.sans,
      guestCount: 2,
      locationId: venue.location.id,
      sectionId: venue.section.id,
      tableId: venue.tables[0].id,
    }
    await createReservationAtomic(input, { userId: userA.id, role: "client" })
    await expect(
      createReservationAtomic(input, { userId: userB.id, role: "client" })
    ).rejects.toBeInstanceOf(ReservationCreateError)
  })
})

describe("Phase 4 — POST route wiring", () => {
  beforeEach(async () => {
    await resetDatabase()
    await ensureUniqueIndex()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("POST handler calls createReservationAtomic and returns shape", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09120000008" })
    const { POST } = await import("@/app/api/reservations/route")

    const req = new Request("http://localhost/api/reservations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaderFor(user),
      },
      body: JSON.stringify({
        date: "2025-08-07",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      }),
    })

    const res = await POST(req as any)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.reservation).toBeDefined()
    expect(json.reservation.payment).toBeDefined()
    expect(json.reservation.price).toBeDefined()
    assertPaymentGatewayShape(json.reservation.payment)
  })

  it("route source imports createReservationAtomic and has no inline reservation.create", async () => {
    const fs = await import("fs")
    const path = await import("path")
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/reservations/route.ts"),
      "utf8"
    )
    expect(src).toContain('from "@/lib/reservations/create"')
    expect(src).toContain("createReservationAtomic")
    expect(src).not.toMatch(/prisma\.reservation\.create/)
  })
})
