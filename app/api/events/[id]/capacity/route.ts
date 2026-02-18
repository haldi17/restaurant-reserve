import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

// GET /api/events/[id]/capacity
// Returns available tables count for the event date
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const sans = searchParams.get("sans") // Optional: specific time slot

    // Get event
    const event = await prisma.event.findUnique({
      where: { id },
    })

    if (!event) {
      return NextResponse.json(
        { error: "رویداد یافت نشد" },
        { status: 404 }
      )
    }

    const eventDate = new Date(event.date)
    const startOfDay = new Date(eventDate)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(eventDate)
    endOfDay.setHours(23, 59, 59, 999)

    // Get sections with stage view or full view (event capacity is based on these)
    // Both "دید کامل" and "دید به سن (شمارش در ظرفیت رویداد)" count toward event capacity
    const sections = await prisma.section.findMany({
      where: {
        isActive: true,
        viewType: {
          in: [
            "دید کامل",
            "دید به سن (شمارش در ظرفیت رویداد)"
          ],
        },
      },
      include: {
        tables: {
          where: { isActive: true },
        },
      },
    })

    // Get all reservations for the event date
    const reservationsWhere: any = {
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      status: {
        in: ["pending", "confirmed"],
      },
    }

    // If sans is provided, filter by it
    if (sans) {
      reservationsWhere.sans = sans
    }

    const reservations = await prisma.reservation.findMany({
      where: reservationsWhere,
      select: {
        tableId: true,
      },
    })

    // Get booked table IDs
    const bookedTableIds = new Set(
      reservations.filter((r) => r.tableId).map((r) => r.tableId!)
    )

    // Count total tables and available tables
    let totalTables = 0
    let availableTables = 0

    sections.forEach((section) => {
      section.tables.forEach((table) => {
        totalTables++
        if (!bookedTableIds.has(table.id)) {
          availableTables++
        }
      })
    })

    return NextResponse.json({
      eventId: id,
      eventDate: event.date,
      totalTables,
      availableTables,
      bookedTables: totalTables - availableTables,
    })
  } catch (error: any) {
    console.error("Get event capacity error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
