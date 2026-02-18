import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"

// GET /api/admin/holidays
// Get all holidays
export async function GET(request: NextRequest) {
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

    // Get holidays from AppSettings
    const holidaysSetting = await prisma.appSettings.findUnique({
      where: { key: "holidays" },
    })

    const holidays = holidaysSetting?.value 
      ? (Array.isArray(holidaysSetting.value) ? holidaysSetting.value : [])
      : []

    return NextResponse.json({ holidays })
  } catch (error: any) {
    console.error("Get holidays error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

// POST /api/admin/holidays
// Add a new holiday
export async function POST(request: NextRequest) {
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

    // Get current holidays
    const holidaysSetting = await prisma.appSettings.findUnique({
      where: { key: "holidays" },
    })

    const holidays = holidaysSetting?.value 
      ? (Array.isArray(holidaysSetting.value) ? holidaysSetting.value : [])
      : []

    // Check if holiday already exists for this date
    const existingHoliday = holidays.find((h: any) => h.date === date && h.name === name)
    if (existingHoliday) {
      return NextResponse.json(
        { error: "این تعطیل برای این تاریخ قبلاً ثبت شده است" },
        { status: 400 }
      )
    }

    // Add new holiday
    const newHoliday = {
      date: String(date).trim(),
      name: String(name).trim(),
      type: String(type).trim(),
      isDayOff: Boolean(isDayOff ?? true), // Default to true for backward compatibility
    }

    const updatedHolidays = [...holidays, newHoliday]

    // Sort by date
    updatedHolidays.sort((a: any, b: any) => a.date.localeCompare(b.date))

    // Update AppSettings
    await prisma.appSettings.upsert({
      where: { key: "holidays" },
      update: {
        value: updatedHolidays,
        description: "Iranian holidays and important days - Managed via admin panel",
      },
      create: {
        key: "holidays",
        value: updatedHolidays,
        description: "Iranian holidays and important days - Managed via admin panel",
      },
    })

    return NextResponse.json({
      success: true,
      holiday: newHoliday,
      message: "تعطیل با موفقیت اضافه شد",
    })
  } catch (error: any) {
    console.error("Add holiday error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
