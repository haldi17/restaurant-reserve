import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import {
  dayBounds,
  OCCUPYING_RESERVATION_STATUSES,
} from "@/lib/reservations/occupancy"
import { DEFAULT_VENUE_TIME_ZONE } from "@/lib/dates"

// GET /api/tables/[id]/availability?date=xxx&sans=xxx
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const dateParam = searchParams.get("date")
    const sans = searchParams.get("sans")

    if (!dateParam || !sans) {
      return NextResponse.json(
        { error: "date and sans are required" },
        { status: 400 }
      )
    }

    const table = await prisma.table.findUnique({
      where: { id },
      include: {
        section: {
          include: {
            location: { select: { timeZone: true } },
          },
        },
      },
    })

    if (!table) {
      return NextResponse.json(
        { error: "میز یافت نشد" },
        { status: 404 }
      )
    }

    const timeZone =
      table.section?.location?.timeZone || DEFAULT_VENUE_TIME_ZONE
    const { startOfDay, endOfDay } = dayBounds(dateParam, timeZone)

    // Check if table is active
    if (!table.isActive) {
      return NextResponse.json({
        available: false,
        reason: "میز غیرفعال است",
      })
    }

    // Check for existing reservations at the same date/time
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        tableId: id,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
        sans,
        status: {
          in: OCCUPYING_RESERVATION_STATUSES,
        },
      },
      include: {
        user: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    })

    if (existingReservation) {
      return NextResponse.json({
        available: false,
        reason: "میز در این زمان رزرو شده است",
        reservation: {
          id: existingReservation.id,
          guestCount: existingReservation.guestCount,
          user: existingReservation.user,
        },
      })
    }

    // Check section closures
    const sectionClosure = await prisma.sectionClosure.findFirst({
      where: {
        sectionId: table.sectionId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
        OR: [
          { sans: null }, // Entire day closed
          { sans },
        ],
      },
    })

    if (sectionClosure) {
      return NextResponse.json({
        available: false,
        reason: "بخش در این زمان بسته است",
      })
    }

    return NextResponse.json({
      available: true,
      table: {
        id: table.id,
        name: table.name,
        capacity: table.capacity,
      },
    })
  } catch (error: any) {
    console.error("Check table availability error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
