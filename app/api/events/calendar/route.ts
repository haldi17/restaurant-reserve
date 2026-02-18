import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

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

    // Parse dates - if already in YYYY-MM-DD format, use directly
    // Otherwise parse as Date object
    let startDate: Date
    let endDate: Date
    
    if (startDateParam.match(/^\d{4}-\d{2}-\d{2}$/)) {
      // YYYY-MM-DD format - create date at midnight local time
      const [year, month, day] = startDateParam.split("-").map(Number)
      startDate = new Date(year, month - 1, day, 0, 0, 0, 0)
    } else {
      startDate = new Date(startDateParam)
    }
    
    if (endDateParam.match(/^\d{4}-\d{2}-\d{2}$/)) {
      // YYYY-MM-DD format - create date at end of day local time
      const [year, month, day] = endDateParam.split("-").map(Number)
      endDate = new Date(year, month - 1, day, 23, 59, 59, 999)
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

    // Format events by date (YYYY-MM-DD key)
    // Use local date components to avoid timezone conversion issues
    const eventsByDate: Record<string, any[]> = {}
    events.forEach((event) => {
      const date = new Date(event.date)
      // Use local date components instead of toISOString() to avoid timezone shift
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, "0")
      const day = String(date.getDate()).padStart(2, "0")
      const dateKey = `${year}-${month}-${day}`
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
