import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import {
  civilDayBoundsForPrisma,
  DEFAULT_VENUE_TIME_ZONE,
  toCivilDateInZone,
} from "@/lib/dates"

// GET /api/events/calendar?startDate=...&endDate=...
// Returns events for a date range (for calendar display)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDateParam = searchParams.get("startDate")
    const endDateParam = searchParams.get("endDate")

    if (!startDateParam || !endDateParam) {
      return NextResponse.json(
        { error: "startDate and endDate are required" },
        { status: 400 }
      )
    }

    // Parse dates using venue civil-day bounds (not process-local midnight)
    let startDate: Date
    let endDate: Date

    if (startDateParam.match(/^\d{4}-\d{2}-\d{2}$/)) {
      startDate = civilDayBoundsForPrisma(
        startDateParam,
        DEFAULT_VENUE_TIME_ZONE
      ).startOfDay
    } else {
      startDate = new Date(startDateParam)
    }

    if (endDateParam.match(/^\d{4}-\d{2}-\d{2}$/)) {
      endDate = civilDayBoundsForPrisma(
        endDateParam,
        DEFAULT_VENUE_TIME_ZONE
      ).endOfDay
    } else {
      endDate = new Date(endDateParam)
    }

    // Get events in the date range
    const events = await prisma.event.findMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        date: true,
        heroTitle: true,
        imageUrl: true,
      },
      orderBy: {
        date: "asc",
      },
    })

    // Format events by date (YYYY-MM-DD key) in venue timezone
    const eventsByDate: Record<string, any[]> = {}
    events.forEach((event) => {
      const dateKey = toCivilDateInZone(event.date, DEFAULT_VENUE_TIME_ZONE)
      if (!eventsByDate[dateKey]) {
        eventsByDate[dateKey] = []
      }
      eventsByDate[dateKey].push({
        id: event.id,
        name: event.name,
        heroTitle: event.heroTitle,
        imageUrl: event.imageUrl,
      })
    })

    return NextResponse.json({ eventsByDate })
  } catch (error: any) {
    console.error("Get calendar events error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
