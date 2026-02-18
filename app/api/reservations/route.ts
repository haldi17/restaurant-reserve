import { NextRequest, NextResponse } from "next/server"
import { requireAuth, getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { checkSectionCapacity, checkTotalHallCapacity } from "@/lib/capacity/calculator"
import { calculatePrice } from "@/lib/pricing/engine"
import { isTimeSlotAvailable } from "@/lib/time-slots/resolver"
import { z } from "zod"

const createReservationSchema = z.object({
  date: z.string().datetime(),
  sans: z.string(),
  guestCount: z.number().int().min(1),
  locationId: z.string(),
  sectionId: z.string(),
  tableId: z.string().optional().nullable(),
  name: z.string().min(1),
  eventId: z.string().optional().nullable(),
})

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const body = await request.json()
    const validationResult = createReservationSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { date, sans, guestCount, locationId, sectionId, tableId, name, eventId } = validationResult.data

    const reservationDate = new Date(date)

    // Verify section belongs to location
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
      include: { location: true },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    if (section.locationId !== locationId) {
      return NextResponse.json(
        { error: "بخش متعلق به این مکان نیست" },
        { status: 400 }
      )
    }

    // Check time slot availability
    const timeSlotAvailable = await isTimeSlotAvailable(
      sans,
      reservationDate,
      sectionId
    )

    if (!timeSlotAvailable) {
      return NextResponse.json(
        { error: "این سانس در دسترس نیست یا بخش در این زمان بسته است" },
        { status: 400 }
      )
    }

    // Check section closure
    const startOfDay = new Date(reservationDate)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(reservationDate)
    endOfDay.setHours(23, 59, 59, 999)

    const sectionClosure = await prisma.sectionClosure.findFirst({
      where: {
        sectionId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
        OR: [
          { sans: null }, // Entire day closed
          { sans }, // Specific time slot closed
        ],
      },
    })

    if (sectionClosure) {
      return NextResponse.json(
        { error: sectionClosure.reason || "بخش در این زمان بسته است" },
        { status: 400 }
      )
    }

    // Verify table if provided
    if (tableId) {
      const table = await prisma.table.findUnique({
        where: { id: tableId },
      })

      if (!table) {
        return NextResponse.json(
          { error: "میز یافت نشد" },
          { status: 404 }
        )
      }

      if (table.sectionId !== sectionId) {
        return NextResponse.json(
          { error: "میز متعلق به این بخش نیست" },
          { status: 400 }
        )
      }

      // Check against maxCapacity if available, otherwise capacity
      const tableMaxCapacity = table.maxCapacity || table.capacity
      if (tableMaxCapacity < guestCount) {
        return NextResponse.json(
          { error: "ظرفیت میز کافی نیست" },
          { status: 400 }
        )
      }

      // Check if table is already reserved
      const startOfDay = new Date(reservationDate)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(reservationDate)
      endOfDay.setHours(23, 59, 59, 999)
      
      const existingReservation = await prisma.reservation.findFirst({
        where: {
          tableId,
          date: {
            gte: startOfDay,
            lt: endOfDay,
          },
          sans,
          status: {
            in: ["pending", "confirmed"],
          },
        },
      })

      if (existingReservation) {
        return NextResponse.json(
          { error: "این میز در این زمان رزرو شده است" },
          { status: 400 }
        )
      }
    }

    // Check capacity (with tableId if provided)
    const capacityCheck = await checkSectionCapacity(
      sectionId,
      reservationDate,
      sans,
      guestCount,
      tableId || undefined
    )

    if (!capacityCheck.available) {
      return NextResponse.json(
        { error: "ظرفیت کافی نیست" },
        { status: 400 }
      )
    }

    // Check total hall capacity
    const hallCapacity = await checkTotalHallCapacity(
      reservationDate,
      sans,
      guestCount
    )

    if (!hallCapacity.available) {
      return NextResponse.json(
        { error: "ظرفیت کل سالن کافی نیست" },
        { status: 400 }
      )
    }

    // Calculate price using new pricing engine (with sans)
    const price = await calculatePrice(
      reservationDate,
      guestCount,
      sectionId,
      sans,
      eventId || null
    )

    // Create reservation
    const reservation = await prisma.reservation.create({
      data: {
        userId: payload.userId,
        locationId,
        date: reservationDate,
        sans,
        guestCount,
        sectionId,
        tableId: tableId || null,
        status: "pending",
        paymentStatus: "unpaid",
        pricingRuleId: price.pricingRuleId,
      },
      include: {
        location: true,
        section: true,
        table: true,
        user: true,
      },
    })

    // Update user name if provided
    if (name) {
      await prisma.user.update({
        where: { id: payload.userId },
        data: { name },
      })
    }

    // Create payment record
    const payment = await prisma.payment.create({
      data: {
        reservationId: reservation.id,
        amount: price.finalAmount,
        coverCharge: price.minReservePerPerson * guestCount, // Legacy field compatibility
        minSpend: price.totalBase, // Legacy field compatibility
        status: "unpaid",
      },
    })

    return NextResponse.json({
      reservation: {
        ...reservation,
        payment,
        price,
      },
    })
  } catch (error: any) {
    console.error("Create reservation error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get("userId") || payload.userId
    const staffSections = searchParams.get("staffSections") === "true"

    // Only admins can view other users' reservations
    if (userId !== payload.userId && payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Build where clause
    let whereClause: any = {}

    // Staff can only see reservations for their assigned sections
    if (payload.role === "staff" && staffSections) {
      const assignments = await prisma.staffSectionAssignment.findMany({
        where: { staffId: payload.userId },
        select: { sectionId: true },
      })

      const sectionIds = assignments.map((a) => a.sectionId)
      whereClause.sectionId = { in: sectionIds }
    } else if (payload.role !== "admin") {
      // Regular users see only their own reservations
      whereClause.userId = userId
    }

    const reservations = await prisma.reservation.findMany({
      where: whereClause,
      include: {
        location: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        section: true,
        table: true,
        payment: true,
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
      orderBy: {
        date: "desc",
      },
    })

    return NextResponse.json({ reservations })
  } catch (error: any) {
    console.error("Get reservations error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
