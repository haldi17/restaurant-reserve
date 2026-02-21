import { NextRequest, NextResponse } from "next/server"
import { requireAuth, getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { checkSectionCapacity, checkTotalHallCapacity, findAvailableTableForGuests } from "@/lib/capacity/calculator"
import { calculatePrice } from "@/lib/pricing/engine"
import { isTimeSlotAvailable } from "@/lib/time-slots/resolver"
import { getIO } from "@/lib/websocket/server"
import { emitReservationInvalidations } from "@/lib/websocket/invalidation"
import { sendReservationConfirmation } from "@/lib/sms/dgtech24"
import { z } from "zod"

const createReservationSchema = z.object({
  date: z.string().datetime(),
  sans: z.string(),
  guestCount: z.number().int().min(1),
  locationId: z.string(),
  sectionId: z.string(),
  tableId: z.string().optional().nullable(),
  name: z.string().min(1).optional(), // Optional for regular users, required for staff
  phone: z.string().optional(), // For staff to link to existing user or create walk-in
  eventId: z.string().optional().nullable(),
  guestNotes: z.string().optional().nullable(), // Special requests: birthday, window table, dietary, etc.
  promoCode: z.string().optional().nullable(), // Discount code (e.g. from admin promos)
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

    const { date, sans, guestCount, locationId, sectionId, tableId: requestedTableId, name, phone, eventId, guestNotes, promoCode: promoCodeInput } = validationResult.data

    const reservationDate = new Date(date)

    // When no table is selected, try to auto-assign one that fits the guest count (so staff/client can see the assigned table)
    let tableId: string | null = requestedTableId ?? null
    if (!tableId) {
      const autoTableId = await findAvailableTableForGuests(
        sectionId,
        reservationDate,
        sans,
        guestCount
      )
      if (autoTableId) tableId = autoTableId
    }
    
    // Debug logging
    console.log("Reservation request:", {
      sans,
      date: reservationDate.toISOString(),
      sectionId,
      locationId,
    })

    // Staff validation: check section access and require name and phone
    if (payload.role === "staff") {
      if (!name || name.trim() === "") {
        return NextResponse.json(
          { error: "نام مهمان الزامی است" },
          { status: 400 }
        )
      }

      if (!phone || phone.trim() === "") {
        return NextResponse.json(
          { error: "شماره تماس مهمان الزامی است" },
          { status: 400 }
        )
      }

      // Validate phone format
      const phoneRegex = /^09\d{9}$/
      if (!phoneRegex.test(phone.trim())) {
        return NextResponse.json(
          { error: "شماره موبایل باید 11 رقم و با 09 شروع شود" },
          { status: 400 }
        )
      }

      // Check if staff has access to this section
      const assignment = await prisma.staffSectionAssignment.findUnique({
        where: {
          staffId_sectionId: {
            staffId: payload.userId,
            sectionId,
          },
        },
      })

      if (!assignment) {
        return NextResponse.json(
          { error: "شما دسترسی به این بخش ندارید" },
          { status: 403 }
        )
      }
    }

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
      sectionId,
      locationId
    )

    console.log("Time slot availability check:", {
      sans,
      available: timeSlotAvailable,
      date: reservationDate.toISOString(),
      sectionId,
      locationId,
    })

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

    // Check total hall capacity only if no specific table is selected
    // When a table is selected, section capacity check is sufficient
    if (!tableId) {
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
    }

    // Calculate price using new pricing engine (with sans)
    const price = await calculatePrice(
      reservationDate,
      guestCount,
      sectionId,
      sans,
      eventId || null
    )

    // Optional promo code: validate and compute discount
    let discountAmount = 0
    let promoCodeId: string | null = null
    if (promoCodeInput && promoCodeInput.trim()) {
      const code = promoCodeInput.trim()
      const promo = await prisma.promoCode.findFirst({
        where: { code: { equals: code, mode: "insensitive" }, isActive: true },
      })
      if (!promo) {
        return NextResponse.json(
          { error: "کد تخفیف معتبر نیست یا منقضی شده است" },
          { status: 400 }
        )
      }
      const now = new Date()
      if (promo.validFrom && now < promo.validFrom) {
        return NextResponse.json(
          { error: "کد تخفیف هنوز فعال نشده است" },
          { status: 400 }
        )
      }
      if (promo.validTo && now > promo.validTo) {
        return NextResponse.json(
          { error: "کد تخفیف منقضی شده است" },
          { status: 400 }
        )
      }
      if (promo.usageLimit != null && promo.usedCount >= promo.usageLimit) {
        return NextResponse.json(
          { error: "ظرفیت استفاده از این کد تخفیف به پایان رسیده است" },
          { status: 400 }
        )
      }
      if (promo.sectionId && promo.sectionId !== sectionId) {
        return NextResponse.json(
          { error: "این کد تخفیف برای این سکشن قابل استفاده نیست" },
          { status: 400 }
        )
      }
      if (promo.eventId && eventId !== promo.eventId) {
        return NextResponse.json(
          { error: "این کد تخفیف برای این رویداد قابل استفاده نیست" },
          { status: 400 }
        )
      }
      if (promo.sans && promo.sans !== sans) {
        return NextResponse.json(
          { error: "این کد تخفیف برای این سانس قابل استفاده نیست" },
          { status: 400 }
        )
      }
      if (promo.minOrderAmount != null && price.finalAmount < promo.minOrderAmount) {
        return NextResponse.json(
          { error: `حداقل مبلغ سفارش برای استفاده از این کد ${promo.minOrderAmount.toLocaleString()} تومان است` },
          { status: 400 }
        )
      }
      const userIdForFirstBooking = payload.role === "staff" ? null : payload.userId
      if (promo.firstBookingOnly && userIdForFirstBooking) {
        const previousCount = await prisma.reservation.count({
          where: { userId: userIdForFirstBooking },
        })
        if (previousCount > 0) {
          return NextResponse.json(
            { error: "این کد تخفیف فقط برای اولین رزرو قابل استفاده است" },
            { status: 400 }
          )
        }
      }
      if (promo.type === "percent") {
        discountAmount = Math.round((price.finalAmount * promo.value) / 100)
      } else {
        discountAmount = Math.min(promo.value, price.finalAmount)
      }
      discountAmount = Math.min(discountAmount, price.finalAmount)
      promoCodeId = promo.id
    }

    // Handle userId for staff vs regular users
    let finalUserId: string | null = payload.userId

    if (payload.role === "staff") {
      // Staff can create reservations for other users or walk-ins
      if (phone && phone.trim() !== "") {
        // Try to find existing user by phone
        const existingUser = await prisma.user.findUnique({
          where: { phone: phone.trim() },
        })

        if (existingUser) {
          finalUserId = existingUser.id
          // Always update user name if provided (even if empty, to ensure it's saved)
          if (name !== undefined) {
            await prisma.user.update({
              where: { id: existingUser.id },
              data: { name: name?.trim() || null },
            })
          }
        } else {
          // Create new user for walk-in reservation
          // Name is required for staff-created reservations
          const newUser = await prisma.user.create({
            data: {
              phone: phone.trim(),
              name: name?.trim() || null,
              role: "client",
            },
          })
          finalUserId = newUser.id
        }
      } else {
        // Walk-in without phone - userId is null
        finalUserId = null
      }
    } else {
      // Regular user - update name if provided
      if (name !== undefined) {
        await prisma.user.update({
          where: { id: payload.userId },
          data: { name: name?.trim() || null },
        })
      }
    }

    // Determine reservation status
    // Staff-created reservations are always confirmed
    // If auto_confirm_reservations setting is enabled, all reservations go directly to confirmed
    let reservationStatus: "pending" | "confirmed" = "pending"
    
    if (payload.role === "staff") {
      // Staff-created reservations are always confirmed
      reservationStatus = "confirmed"
    } else {
      // Check if auto-confirm setting is enabled
      const autoConfirmSetting = await prisma.appSettings.findUnique({
        where: { key: "auto_confirm_reservations" },
      })
      
      if (autoConfirmSetting && typeof autoConfirmSetting.value === "boolean" && autoConfirmSetting.value === true) {
        reservationStatus = "confirmed"
      }
    }

    // Create reservation
    const reservation = await prisma.reservation.create({
      data: {
        userId: finalUserId,
        locationId,
        date: reservationDate,
        sans,
        guestCount,
        sectionId,
        tableId: tableId || null,
        guestNotes: guestNotes?.trim() || null,
        promoCodeId: promoCodeId || null,
        status: reservationStatus,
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

    // Create payment record
    const finalAmount = price.finalAmount - discountAmount
    const payment = await prisma.payment.create({
      data: {
        reservationId: reservation.id,
        amount: finalAmount,
        discountAmount,
        coverCharge: price.minReservePerPerson * guestCount, // Legacy field compatibility
        minSpend: price.totalBase, // Legacy field compatibility
        status: "unpaid",
      },
    })

    if (promoCodeId) {
      await prisma.promoCode.update({
        where: { id: promoCodeId },
        data: { usedCount: { increment: 1 } },
      })
    }

    // Emit WebSocket event for query invalidation
    const io = getIO()
    emitReservationInvalidations(io, sectionId)

    // Staff-created reservation: send SMS to customer with reservation details
    if (payload.role === "staff" && reservation.user?.phone) {
      try {
        await sendReservationConfirmation(reservation.user.phone, {
          date: new Date(reservation.date).toLocaleDateString("fa-IR"),
          sans: reservation.sans,
          section: reservation.section?.name ?? "",
          guestCount: reservation.guestCount,
        })
      } catch (smsError) {
        console.error("Staff reservation SMS error:", smsError)
        // Do not fail the reservation if SMS fails
      }
    }

    return NextResponse.json({
      reservation: {
        ...reservation,
        payment,
        price,
      },
    });
  } catch (error) {
    console.error("Create reservation error:", error)
    const message = error instanceof Error ? error.message : "خطای سرور"
    return NextResponse.json(
      { error: message },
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
    const userIdParam = searchParams.get("userId")
    const userId = userIdParam || payload.userId
    const staffSections = searchParams.get("staffSections") === "true"
    const sectionId = searchParams.get("sectionId")
    const dateParam = searchParams.get("date")
    const sans = searchParams.get("sans")
    const statusFilter = searchParams.get("status") // "active", "all", or specific status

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

      const assignedSectionIds = assignments.map((a) => a.sectionId)
      
      // If specific sectionId is requested, verify staff has access
      if (sectionId) {
        if (!assignedSectionIds.includes(sectionId)) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 })
        }
        whereClause.sectionId = sectionId
      } else {
        whereClause.sectionId = { in: assignedSectionIds }
      }
    } else if (payload.role !== "admin") {
      // Regular users see only their own reservations
      whereClause.userId = userId
    } else {
      // Admin: apply userId filter when ?userId= is in query (e.g. from clients page "رزروهای این مشتری")
      if (userIdParam) {
        whereClause.userId = userIdParam
      }
      if (sectionId) {
        whereClause.sectionId = sectionId
      }
    }

    // Filter by date if provided
    if (dateParam) {
      const filterDate = new Date(dateParam)
      const startOfDay = new Date(filterDate)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(filterDate)
      endOfDay.setHours(23, 59, 59, 999)
      
      whereClause.date = {
        gte: startOfDay,
        lte: endOfDay,
      }
    }

    // Filter by time slot (sans) if provided
    if (sans) {
      whereClause.sans = sans
    }

    // Filter by status if provided
    if (statusFilter) {
      if (statusFilter === "active") {
        // Active means not cancelled and not no_show
        whereClause.status = { notIn: ["cancelled", "no_show"] }
      } else if (statusFilter !== "all") {
        // Specific status filter
        whereClause.status = statusFilter
      }
      // If "all", don't filter by status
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

    return NextResponse.json({ reservations });
  } catch (error) {
    console.error("Get reservations error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
