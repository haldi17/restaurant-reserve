import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import {
  createReservationAtomic,
  ReservationCreateError,
} from "@/lib/reservations/create"
import { dayBounds } from "@/lib/reservations/occupancy"
import { DEFAULT_VENUE_TIME_ZONE } from "@/lib/dates"

const createReservationSchema = z.object({
  date: z
    .string()
    .refine(
      (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isNaN(Date.parse(s)),
      "invalid date"
    ),
  sans: z.string(),
  guestCount: z.number().int().min(1),
  locationId: z.string(),
  sectionId: z.string(),
  tableId: z.string().optional().nullable(),
  name: z.string().min(1).optional(),
  phone: z.string().optional(),
  eventId: z.string().optional().nullable(),
  guestNotes: z.string().optional().nullable(),
  promoCode: z.string().optional().nullable(),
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
      return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    }

    const result = await createReservationAtomic(validationResult.data, {
      userId: payload.userId,
      role: payload.role,
    })

    return NextResponse.json({
      reservation: {
        ...result.reservation,
        payment: result.payment,
        price: result.price,
      },
    })
  } catch (error) {
    if (error instanceof ReservationCreateError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      )
    }
    console.error("Create reservation error:", error)
    const message = error instanceof Error ? error.message : "خطای سرور"
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "این میز در این زمان رزرو شده است" },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: message }, { status: 500 })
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
    const requestedUserId = searchParams.get("userId")
    const userId = requestedUserId || payload.userId
    const staffSections = searchParams.get("staffSections") === "true"
    const sectionId = searchParams.get("sectionId")
    const dateParam = searchParams.get("date")
    const sans = searchParams.get("sans")
    const statusFilter = searchParams.get("status")

    if (userId !== payload.userId && payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const whereClause: Record<string, unknown> = {}

    if (payload.role === "staff" && staffSections) {
      const assignments = await prisma.staffSectionAssignment.findMany({
        where: { staffId: payload.userId },
        select: { sectionId: true },
      })

      const assignedSectionIds = assignments.map((a) => a.sectionId)

      if (sectionId) {
        if (!assignedSectionIds.includes(sectionId)) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 })
        }
        whereClause.sectionId = sectionId
      } else {
        whereClause.sectionId = { in: assignedSectionIds }
      }
    } else if (payload.role === "admin") {
      if (requestedUserId) {
        whereClause.userId = requestedUserId
      }
      if (sectionId) {
        whereClause.sectionId = sectionId
      }
    } else {
      whereClause.userId = userId
    }

    if (dateParam) {
      const { startOfDay, endOfDay } = dayBounds(
        dateParam,
        DEFAULT_VENUE_TIME_ZONE
      )

      whereClause.date = {
        gte: startOfDay,
        lte: endOfDay,
      }
    }

    if (sans) {
      whereClause.sans = sans
    }

    if (statusFilter) {
      if (statusFilter === "active") {
        whereClause.status = { notIn: ["cancelled", "no_show"] }
      } else if (statusFilter !== "all") {
        whereClause.status = statusFilter
      }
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
  } catch (error) {
    console.error("Get reservations error:", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
