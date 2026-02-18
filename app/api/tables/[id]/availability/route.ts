import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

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

    const date = new Date(dateParam)

    const table = await prisma.table.findUnique({
      where: { id },
      include: {
        section: true,
      },
    })

    if (!table) {
      return NextResponse.json(
        { error: "میز یافت نشد" },
        { status: 404 }
      )
    }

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
          gte: new Date(date.setHours(0, 0, 0, 0)),
          lt: new Date(date.setHours(23, 59, 59, 999)),
        },
        sans,
        status: {
          in: ["pending", "confirmed"],
        },
      },
    })

    if (existingReservation) {
      return NextResponse.json({
        available: false,
        reason: "میز در این زمان رزرو شده است",
        reservation: existingReservation,
      })
    }

    // Check section closures
    const sectionClosure = await prisma.sectionClosure.findFirst({
      where: {
        sectionId: table.sectionId,
        date: {
          gte: new Date(date.setHours(0, 0, 0, 0)),
          lt: new Date(date.setHours(23, 59, 59, 999)),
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
