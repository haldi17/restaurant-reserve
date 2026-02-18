import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"

// PATCH /api/admin/holidays/[id]
// Update a holiday (id is date-name combination)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // TEMPORARY: Handle static token "123456" - REMOVE IN PRODUCTION
    const isStaticToken = token === "123456"
    let payload = null
    
    if (!isStaticToken) {
      payload = verifyToken(token)
      if (!payload || payload.role !== "admin") {
        return NextResponse.json(
          { error: "Unauthorized - Admin access required" },
          { status: 403 }
        )
      }
    }

    const body = await request.json()
    const { date, name, type, isDayOff } = body

    if (!date || !name || !type) {
      return NextResponse.json(
        { error: "تاریخ، نام و نوع تعطیل الزامی است" },
        { status: 400 }
      )
    }

    // Validate date format (YYYY-MM-DD)
    if (!date.match(/^\d{4}-\d{2}-\d{2}$/)) {
      return NextResponse.json(
        { error: "فرمت تاریخ باید YYYY-MM-DD باشد" },
        { status: 400 }
      )
    }

    // Handle params as Promise (Next.js 15+) or object (older versions)
    const resolvedParams = params instanceof Promise ? await params : params
    
    // Decode the id (format: date|name)
    const [oldDate, oldName] = decodeURIComponent(resolvedParams.id).split("|")

    // Get current holidays
    const holidaysSetting = await prisma.appSettings.findUnique({
      where: { key: "holidays" },
    })

    const holidays = holidaysSetting?.value 
      ? (Array.isArray(holidaysSetting.value) ? holidaysSetting.value : [])
      : []

    // Find and update the holiday
    const holidayIndex = holidays.findIndex(
      (h: any) => h.date === oldDate && h.name === oldName
    )

    if (holidayIndex === -1) {
      return NextResponse.json(
        { error: "تعطیل یافت نشد" },
        { status: 404 }
      )
    }

    // Check if new date/name combination already exists (and it's not the same holiday)
    const existingHoliday = holidays.find(
      (h: any, index: number) => 
        index !== holidayIndex && 
        h.date === date && 
        h.name === name
    )
    if (existingHoliday) {
      return NextResponse.json(
        { error: "این تعطیل برای این تاریخ قبلاً ثبت شده است" },
        { status: 400 }
      )
    }

    // Update the holiday
    holidays[holidayIndex] = {
      date: String(date).trim(),
      name: String(name).trim(),
      type: String(type).trim(),
      isDayOff: Boolean(isDayOff ?? holidays[holidayIndex]?.isDayOff ?? true), // Preserve existing value or default to true
    }

    // Sort by date
    holidays.sort((a: any, b: any) => a.date.localeCompare(b.date))

    // Update AppSettings
    await prisma.appSettings.upsert({
      where: { key: "holidays" },
      update: {
        value: holidays,
        description: "Iranian holidays and important days - Managed via admin panel",
      },
      create: {
        key: "holidays",
        value: holidays,
        description: "Iranian holidays and important days - Managed via admin panel",
      },
    })

    return NextResponse.json({
      success: true,
      holiday: holidays[holidayIndex],
      message: "تعطیل با موفقیت به‌روزرسانی شد",
    })
  } catch (error: any) {
    console.error("Update holiday error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/holidays/[id]
// Delete a holiday (id is date-name combination)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // TEMPORARY: Handle static token "123456" - REMOVE IN PRODUCTION
    const isStaticToken = token === "123456"
    let payload = null
    
    if (!isStaticToken) {
      payload = verifyToken(token)
      if (!payload || payload.role !== "admin") {
        return NextResponse.json(
          { error: "Unauthorized - Admin access required" },
          { status: 403 }
        )
      }
    }

    // Handle params as Promise (Next.js 15+) or object (older versions)
    const resolvedParams = params instanceof Promise ? await params : params

    // Decode the id (format: date|name)
    const [date, name] = decodeURIComponent(resolvedParams.id).split("|")

    // Get current holidays
    const holidaysSetting = await prisma.appSettings.findUnique({
      where: { key: "holidays" },
    })

    const holidays = holidaysSetting?.value 
      ? (Array.isArray(holidaysSetting.value) ? holidaysSetting.value : [])
      : []

    // Find and remove the holiday
    const filteredHolidays = holidays.filter(
      (h: any) => !(h.date === date && h.name === name)
    )

    if (filteredHolidays.length === holidays.length) {
      return NextResponse.json(
        { error: "تعطیل یافت نشد" },
        { status: 404 }
      )
    }

    // Update AppSettings
    await prisma.appSettings.upsert({
      where: { key: "holidays" },
      update: {
        value: filteredHolidays,
        description: "Iranian holidays and important days - Managed via admin panel",
      },
      create: {
        key: "holidays",
        value: filteredHolidays,
        description: "Iranian holidays and important days - Managed via admin panel",
      },
    })

    return NextResponse.json({
      success: true,
      message: "تعطیل با موفقیت حذف شد",
    })
  } catch (error: any) {
    console.error("Delete holiday error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
