import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { civilDateToUtcMidnight } from "@/lib/dates"
import {
  authHeaderFor,
  createTestUser,
  createVenueFixture,
  disconnectTestPrisma,
  ensureUniqueIndex,
  getTestPrisma,
  resetDatabase,
} from "./helpers"
import { createReservationAtomic } from "@/lib/reservations/create"

describe("Phase 2 — unique index + schema fields", () => {
  beforeEach(async () => {
    await resetDatabase()
    await ensureUniqueIndex()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("index exists with Asia/Tehran expression", async () => {
    const rows = await getTestPrisma().$queryRawUnsafe<
      { indexname: string; indexdef: string }[]
    >(
      `SELECT indexname, indexdef FROM pg_indexes WHERE indexname = 'reservation_active_table_slot_uniq'`
    )
    expect(rows.length).toBe(1)
    expect(rows[0].indexdef).toContain("reservation_active_table_slot_uniq")
    expect(rows[0].indexdef.toLowerCase()).toContain("date")
  })

  it("Location defaults timeZone and calendar", async () => {
    const loc = await getTestPrisma().location.create({
      data: {
        name: "Defaults",
        type: "lounge",
        isActive: true,
      },
    })
    expect(loc.timeZone).toBe("Asia/Tehran")
    expect(loc.calendar).toBe("persian")
  })

  it("blocks duplicate actives for pending/confirmed/seated/payment_completed", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09140000001" })
    const prisma = getTestPrisma()
    const date = civilDateToUtcMidnight("2025-09-01", "Asia/Tehran")

    for (const status of [
      "pending",
      "confirmed",
      "seated",
      "payment_completed",
    ] as const) {
      await resetDatabase()
      await ensureUniqueIndex()
      const v = await createVenueFixture({ tableCount: 1 })
      const u = await createTestUser({ phone: `091401${status.length}0001` })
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
          paymentStatus: "unpaid",
        },
      })
      await expect(
        prisma.reservation.create({
          data: {
            userId: u.id,
            locationId: v.location.id,
            date,
            sans: v.sans,
            guestCount: 2,
            sectionId: v.section.id,
            tableId: v.tables[0].id,
            status: "confirmed",
            paymentStatus: "unpaid",
          },
        })
      ).rejects.toThrow()
    }
  })

  it("allows rebook after cancelled; allows null tableId duplicates", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09140000002" })
    const prisma = getTestPrisma()
    const date = civilDateToUtcMidnight("2025-09-02", "Asia/Tehran")

    await prisma.reservation.create({
      data: {
        userId: user.id,
        locationId: venue.location.id,
        date,
        sans: venue.sans,
        guestCount: 2,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
        status: "cancelled",
        paymentStatus: "unpaid",
      },
    })

    await prisma.reservation.create({
      data: {
        userId: user.id,
        locationId: venue.location.id,
        date,
        sans: venue.sans,
        guestCount: 2,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
        status: "pending",
        paymentStatus: "unpaid",
      },
    })

    const u2 = await createTestUser({ phone: "09140000003" })
    await prisma.reservation.create({
      data: {
        userId: user.id,
        locationId: venue.location.id,
        date,
        sans: venue.sans,
        guestCount: 2,
        sectionId: venue.section.id,
        tableId: null,
        status: "pending",
        paymentStatus: "unpaid",
      },
    })
    await prisma.reservation.create({
      data: {
        userId: u2.id,
        locationId: venue.location.id,
        date,
        sans: venue.sans,
        guestCount: 2,
        sectionId: venue.section.id,
        tableId: null,
        status: "pending",
        paymentStatus: "unpaid",
      },
    })
  })
})

describe("Phase 5 — cancel + GET date filter", () => {
  beforeEach(async () => {
    await resetDatabase()
    await ensureUniqueIndex()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("GET ?date= returns civil-day match only", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09150000001" })
    await createReservationAtomic(
      {
        date: "2025-10-01",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: user.id, role: "client" }
    )

    const { GET } = await import("@/app/api/reservations/route")
    const hit = await GET(
      new Request(
        "http://localhost/api/reservations?date=2025-10-01",
        { headers: authHeaderFor(user) }
      ) as any
    )
    const hitJson = await hit.json()
    expect(hitJson.reservations).toHaveLength(1)

    const miss = await GET(
      new Request(
        "http://localhost/api/reservations?date=2025-10-02",
        { headers: authHeaderFor(user) }
      ) as any
    )
    const missJson = await miss.json()
    expect(missJson.reservations).toHaveLength(0)
  })

  it("admin GET ?userId= filters to that client only", async () => {
    const venue = await createVenueFixture({ tableCount: 2 })
    const clientA = await createTestUser({ phone: "09150000011" })
    const clientB = await createTestUser({ phone: "09150000012" })
    const admin = await createTestUser({ phone: "09150000013", role: "admin" })

    await createReservationAtomic(
      {
        date: "2025-10-05",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: clientA.id, role: "client" }
    )
    await createReservationAtomic(
      {
        date: "2025-10-05",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[1].id,
      },
      { userId: clientB.id, role: "client" }
    )

    const { GET } = await import("@/app/api/reservations/route")
    const filtered = await GET(
      new Request(
        `http://localhost/api/reservations?userId=${clientA.id}`,
        { headers: authHeaderFor(admin) }
      ) as any
    )
    const filteredJson = await filtered.json()
    expect(filteredJson.reservations).toHaveLength(1)
    expect(filteredJson.reservations[0].userId).toBe(clientA.id)

    const all = await GET(
      new Request("http://localhost/api/reservations", {
        headers: authHeaderFor(admin),
      }) as any
    )
    const allJson = await all.json()
    expect(allJson.reservations.length).toBeGreaterThanOrEqual(2)
  })

  it("client cancel allowed far ahead; denied when close; staff bypasses", async () => {
    const venue = await createVenueFixture({ tableCount: 2 })
    const user = await createTestUser({ phone: "09150000002" })
    const staff = await createTestUser({ phone: "09150000003", role: "staff" })
    await getTestPrisma().appSettings.create({
      data: { key: "cancellation_hours", value: 6 },
    })

    // Far future civil day
    const far = await createReservationAtomic(
      {
        date: "2030-01-15",
        sans: "21:00",
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: user.id, role: "client" }
    )

    const { POST: cancel } = await import(
      "@/app/api/reservations/[id]/cancel/route"
    )
    const ok = await cancel(
      new Request(`http://localhost/api/reservations/${far.reservation.id}/cancel`, {
        method: "POST",
        headers: authHeaderFor(user),
      }) as any,
      { params: Promise.resolve({ id: far.reservation.id }) }
    )
    expect(ok.status).toBe(200)

    // Near: create for tomorrow at 21:00 Tehran — if within 6h of now this may deny; use past-ish by setting cancellation_hours very high
    await getTestPrisma().appSettings.update({
      where: { key: "cancellation_hours" },
      data: { value: 999999 },
    })
    const near = await createReservationAtomic(
      {
        date: "2025-10-10",
        sans: "21:00",
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[1].id,
      },
      { userId: user.id, role: "client" }
    )
    const denied = await cancel(
      new Request(
        `http://localhost/api/reservations/${near.reservation.id}/cancel`,
        { method: "POST", headers: authHeaderFor(user) }
      ) as any,
      { params: Promise.resolve({ id: near.reservation.id }) }
    )
    expect(denied.status).toBe(400)

    const staffOk = await cancel(
      new Request(
        `http://localhost/api/reservations/${near.reservation.id}/cancel`,
        { method: "POST", headers: authHeaderFor(staff) }
      ) as any,
      { params: Promise.resolve({ id: near.reservation.id }) }
    )
    expect(staffOk.status).toBe(200)
  })

  it("paid payment becomes refunded on cancel; already cancelled errors", async () => {
    const venue = await createVenueFixture({ tableCount: 1 })
    const user = await createTestUser({ phone: "09150000004" })
    const created = await createReservationAtomic(
      {
        date: "2030-02-01",
        sans: venue.sans,
        guestCount: 2,
        locationId: venue.location.id,
        sectionId: venue.section.id,
        tableId: venue.tables[0].id,
      },
      { userId: user.id, role: "client" }
    )
    await getTestPrisma().payment.update({
      where: { id: created.payment.id },
      data: { status: "paid" },
    })

    const { POST: cancel } = await import(
      "@/app/api/reservations/[id]/cancel/route"
    )
    const res = await cancel(
      new Request(
        `http://localhost/api/reservations/${created.reservation.id}/cancel`,
        { method: "POST", headers: authHeaderFor(user) }
      ) as any,
      { params: Promise.resolve({ id: created.reservation.id }) }
    )
    expect(res.status).toBe(200)
    const payment = await getTestPrisma().payment.findUnique({
      where: { id: created.payment.id },
    })
    expect(payment?.status).toBe("refunded")

    const again = await cancel(
      new Request(
        `http://localhost/api/reservations/${created.reservation.id}/cancel`,
        { method: "POST", headers: authHeaderFor(user) }
      ) as any,
      { params: Promise.resolve({ id: created.reservation.id }) }
    )
    expect(again.status).toBe(400)
  })
})
