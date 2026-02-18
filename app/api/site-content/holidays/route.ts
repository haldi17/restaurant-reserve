import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

// GET /api/site-content/holidays
// Public endpoint to fetch holidays for calendar display
export async function GET(request: NextRequest) {
  try {
    // Get holidays from AppSettings
    const holidaysSetting = await prisma.appSettings.findUnique({
      where: { key: "holidays" },
    })

    const holidays = holidaysSetting?.value 
      ? (Array.isArray(holidaysSetting.value) ? holidaysSetting.value : [])
      : []

    // Format holidays by date (YYYY-MM-DD key)
    // Use local date components to avoid timezone conversion issues
    const holidaysByDate: Record<string, any[]> = {}
    holidays.forEach((holiday: any) => {
      if (holiday?.date) {
        // Parse the date string directly (YYYY-MM-DD format)
        // This avoids timezone conversion issues with Date objects
        const dateStr = String(holiday.date).trim()
        if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
          // Already in YYYY-MM-DD format, use directly
          const dateKey = dateStr
          if (!holidaysByDate[dateKey]) {
            holidaysByDate[dateKey] = []
          }
          holidaysByDate[dateKey].push({
            name: holiday.name || holiday.title || "تعطیل",
            type: holiday.type || "holiday",
            isDayOff: holiday.isDayOff !== undefined ? Boolean(holiday.isDayOff) : true, // Default to true for backward compatibility
          })
        } else {
          // Fallback: parse as Date and use local components
          const date = new Date(holiday.date)
          const year = date.getFullYear()
          const month = String(date.getMonth() + 1).padStart(2, "0")
          const day = String(date.getDate()).padStart(2, "0")
          const dateKey = `${year}-${month}-${day}`
          if (!holidaysByDate[dateKey]) {
            holidaysByDate[dateKey] = []
          }
          holidaysByDate[dateKey].push({
            name: holiday.name || holiday.title || "تعطیل",
            type: holiday.type || "holiday",
            isDayOff: holiday.isDayOff !== undefined ? Boolean(holiday.isDayOff) : true, // Default to true for backward compatibility
          })
        }
      }
    })

    return NextResponse.json({ holidaysByDate })
  } catch (error: any) {
    console.error("Get holidays error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
