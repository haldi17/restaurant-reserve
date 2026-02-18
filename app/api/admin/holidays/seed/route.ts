import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"

// Iranian holidays and important days
// Dates are in Gregorian format (YYYY-MM-DD)
// Source: https://www.timeanddate.com/holidays/iran/

// Helper function to determine if a day is an actual holiday (day off) or just an important day
function isDayOffHoliday(name: string): boolean {
  const dayOffKeywords = [
    "عید نوروز",
    "عید فطر",
    "عید قربان",
    "عید غدیر",
    "تاسوعا",
    "عاشورا",
    "اربعین",
    "روز پیروزی انقلاب اسلامی",
    "روز ملی شدن صنعت نفت",
    "روز جمهوری اسلامی",
    "رحلت امام خمینی",
    "قیام 15 خرداد",
  ]
  
  // Important days (not holidays) are commemorations like birthdays, deaths, ascension
  const importantDayKeywords = [
    "ولادت",
    "شهادت",
    "معراج",
    "شب یلدا",
  ]
  
  // Check if it's explicitly an important day
  if (importantDayKeywords.some(keyword => name.includes(keyword))) {
    return false
  }
  
  // Check if it's explicitly a holiday
  if (dayOffKeywords.some(keyword => name.includes(keyword))) {
    return true
  }
  
  // Default to true for backward compatibility
  return true
}

const iranianHolidaysRaw = [
  // ===== 2024 HOLIDAYS =====
  
  // Fixed Solar Hijri holidays
  { date: "2024-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
  { date: "2024-03-19", name: "روز ملی شدن صنعت نفت", type: "national" },
  { date: "2024-03-20", name: "عید نوروز", type: "national" },
  { date: "2024-03-21", name: "عید نوروز", type: "national" },
  { date: "2024-03-22", name: "عید نوروز", type: "national" },
  { date: "2024-03-23", name: "عید نوروز", type: "national" },
  { date: "2024-03-31", name: "روز جمهوری اسلامی", type: "national" },
  { date: "2024-06-03", name: "رحلت امام خمینی", type: "religious" },
  { date: "2024-06-04", name: "قیام 15 خرداد", type: "national" },
  
  // Islamic calendar holidays
  { date: "2024-01-24", name: "ولادت امام علی", type: "religious" },
  { date: "2024-02-08", name: "معراج پیامبر", type: "religious" },
  { date: "2024-02-25", name: "ولادت امام زمان", type: "religious" },
  { date: "2024-03-31", name: "شهادت امام علی", type: "religious" },
  { date: "2024-04-10", name: "عید فطر", type: "religious" },
  { date: "2024-04-11", name: "عید فطر", type: "religious" },
  { date: "2024-05-04", name: "شهادت امام جعفر صادق", type: "religious" },
  { date: "2024-06-17", name: "عید قربان", type: "religious" },
  { date: "2024-06-25", name: "عید غدیر", type: "religious" },
  { date: "2024-07-15", name: "تاسوعا", type: "religious" },
  { date: "2024-07-16", name: "عاشورا", type: "religious" },
  { date: "2024-08-25", name: "اربعین", type: "religious" },
  { date: "2024-09-03", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
  { date: "2024-09-04", name: "شهادت امام رضا", type: "religious" },
  { date: "2024-09-12", name: "شهادت امام حسن عسکری", type: "religious" },
  { date: "2024-09-21", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
  { date: "2024-12-05", name: "شهادت حضرت فاطمه", type: "religious" },
  
  // Cultural holidays
  { date: "2024-12-21", name: "شب یلدا", type: "cultural" },
  
  // ===== 2025 HOLIDAYS =====
  
  // Fixed Solar Hijri holidays
  { date: "2025-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
  { date: "2025-03-19", name: "روز ملی شدن صنعت نفت", type: "national" },
  { date: "2025-03-20", name: "عید نوروز", type: "national" },
  { date: "2025-03-21", name: "عید نوروز", type: "national" },
  { date: "2025-03-22", name: "عید نوروز", type: "national" },
  { date: "2025-03-23", name: "عید نوروز", type: "national" },
  { date: "2025-04-01", name: "روز جمهوری اسلامی", type: "national" },
  { date: "2025-06-04", name: "رحلت امام خمینی", type: "religious" },
  { date: "2025-06-05", name: "قیام 15 خرداد", type: "national" },
  
  // Islamic calendar holidays
  { date: "2025-01-13", name: "ولادت امام علی", type: "religious" },
  { date: "2025-01-28", name: "معراج پیامبر", type: "religious" },
  { date: "2025-02-14", name: "ولادت امام زمان", type: "religious" },
  { date: "2025-03-21", name: "شهادت امام علی", type: "religious" },
  { date: "2025-03-31", name: "عید فطر", type: "religious" },
  { date: "2025-04-01", name: "عید فطر", type: "religious" },
  { date: "2025-04-24", name: "شهادت امام جعفر صادق", type: "religious" },
  { date: "2025-06-06", name: "عید قربان", type: "religious" },
  { date: "2025-06-14", name: "عید غدیر", type: "religious" },
  { date: "2025-07-05", name: "تاسوعا", type: "religious" },
  { date: "2025-07-06", name: "عاشورا", type: "religious" },
  { date: "2025-08-14", name: "اربعین", type: "religious" },
  { date: "2025-08-23", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
  { date: "2025-08-24", name: "شهادت امام رضا", type: "religious" },
  { date: "2025-09-01", name: "شهادت امام حسن عسکری", type: "religious" },
  { date: "2025-09-10", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
  { date: "2025-11-24", name: "شهادت حضرت فاطمه", type: "religious" },
  
  // Cultural holidays
  { date: "2025-12-21", name: "شب یلدا", type: "cultural" },
  
  // ===== 2026 HOLIDAYS =====
  
  // Fixed Solar Hijri holidays
  { date: "2026-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
  { date: "2026-03-19", name: "روز ملی شدن صنعت نفت", type: "national" },
  { date: "2026-03-20", name: "عید نوروز", type: "national" },
  { date: "2026-03-21", name: "عید نوروز", type: "national" },
  { date: "2026-03-22", name: "عید نوروز", type: "national" },
  { date: "2026-03-23", name: "عید نوروز", type: "national" },
  { date: "2026-04-01", name: "روز جمهوری اسلامی", type: "national" },
  { date: "2026-06-04", name: "رحلت امام خمینی", type: "religious" },
  { date: "2026-06-05", name: "قیام 15 خرداد", type: "national" },
  
  // Islamic calendar holidays
  { date: "2026-01-02", name: "ولادت امام علی", type: "religious" },
  { date: "2026-01-17", name: "معراج پیامبر", type: "religious" },
  { date: "2026-02-03", name: "ولادت امام زمان", type: "religious" }, // Imam Mahdi's birthday - timeanddate.com
  { date: "2026-03-11", name: "شهادت امام علی", type: "religious" },
  { date: "2026-03-20", name: "عید فطر", type: "religious" },
  { date: "2026-03-21", name: "عید فطر", type: "religious" },
  { date: "2026-04-13", name: "شهادت امام جعفر صادق", type: "religious" },
  { date: "2026-05-27", name: "عید قربان", type: "religious" },
  { date: "2026-06-04", name: "عید غدیر", type: "religious" },
  { date: "2026-06-24", name: "تاسوعا", type: "religious" },
  { date: "2026-06-25", name: "عاشورا", type: "religious" },
  { date: "2026-08-04", name: "اربعین", type: "religious" },
  { date: "2026-08-12", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
  { date: "2026-08-14", name: "شهادت امام رضا", type: "religious" },
  { date: "2026-08-21", name: "شهادت امام حسن عسکری", type: "religious" },
  { date: "2026-08-30", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
  { date: "2026-11-13", name: "شهادت حضرت فاطمه", type: "religious" },
  { date: "2026-12-23", name: "ولادت امام علی", type: "religious" },
  
  // Cultural holidays
  { date: "2026-12-21", name: "شب یلدا", type: "cultural" },
  
  // ===== 2027 HOLIDAYS =====
  
  // Fixed Solar Hijri holidays
  { date: "2027-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
  { date: "2027-03-20", name: "روز ملی شدن صنعت نفت", type: "national" },
  { date: "2027-03-20", name: "عید نوروز", type: "national" },
  { date: "2027-03-21", name: "عید نوروز", type: "national" },
  { date: "2027-03-22", name: "عید نوروز", type: "national" },
  { date: "2027-03-23", name: "عید نوروز", type: "national" },
  { date: "2027-04-01", name: "روز جمهوری اسلامی", type: "national" },
  { date: "2027-06-04", name: "رحلت امام خمینی", type: "religious" },
  { date: "2027-06-05", name: "قیام 15 خرداد", type: "national" },
  
  // Islamic calendar holidays
  { date: "2027-01-06", name: "معراج پیامبر", type: "religious" },
  { date: "2027-01-24", name: "ولادت امام زمان", type: "religious" },
  { date: "2027-02-28", name: "شهادت امام علی", type: "religious" },
  { date: "2027-03-10", name: "عید فطر", type: "religious" },
  { date: "2027-03-11", name: "عید فطر", type: "religious" },
  { date: "2027-04-03", name: "شهادت امام جعفر صادق", type: "religious" },
  { date: "2027-05-17", name: "عید قربان", type: "religious" },
  { date: "2027-05-25", name: "عید غدیر", type: "religious" },
  { date: "2027-06-14", name: "تاسوعا", type: "religious" },
  { date: "2027-06-15", name: "عاشورا", type: "religious" },
  { date: "2027-07-25", name: "اربعین", type: "religious" },
  { date: "2027-08-02", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
  { date: "2027-08-03", name: "شهادت امام رضا", type: "religious" },
  { date: "2027-08-11", name: "شهادت امام حسن عسکری", type: "religious" },
  { date: "2027-08-20", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
  { date: "2027-11-03", name: "شهادت حضرت فاطمه", type: "religious" },
  { date: "2027-12-12", name: "ولادت امام علی", type: "religious" },
  { date: "2027-12-26", name: "معراج پیامبر", type: "religious" },
  
  // Cultural holidays
  { date: "2027-12-21", name: "شب یلدا", type: "cultural" },
]

// Add isDayOff flag to all holidays
const iranianHolidays = iranianHolidaysRaw.map(holiday => ({
  ...holiday,
  isDayOff: isDayOffHoliday(holiday.name),
}))

// POST /api/admin/holidays/seed
// Admin endpoint to seed Iranian holidays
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

    // Upsert holidays setting
    await prisma.appSettings.upsert({
      where: { key: "holidays" },
      update: {
        value: iranianHolidays,
        description: "Iranian holidays and important days (2024-2027) - Source: timeanddate.com",
      },
      create: {
        key: "holidays",
        value: iranianHolidays,
        description: "Iranian holidays and important days (2024-2027) - Source: timeanddate.com",
      },
    })

    return NextResponse.json({
      success: true,
      message: `Successfully seeded ${iranianHolidays.length} holidays`,
      count: iranianHolidays.length,
    })
  } catch (error: any) {
    console.error("Seed holidays error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
