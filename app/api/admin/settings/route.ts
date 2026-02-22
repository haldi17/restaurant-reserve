import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { getIO } from "@/lib/websocket/server"
import { emitAdminSettingsInvalidations } from "@/lib/websocket/invalidation"

export async function GET(request: NextRequest) {
  try {
    const settings = await prisma.appSettings.findMany({
      orderBy: { key: "asc" },
    })

    // Convert to key-value object for easier access
    const settingsMap: Record<string, any> = {}
    settings.forEach((setting) => {
      settingsMap[setting.key] = setting.value
    })

    return NextResponse.json({ settings: settingsMap })
  } catch (error: any) {
    console.error("Get settings error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { settings } = body // Expecting { settings: { key: value, ... } }

    if (!settings || typeof settings !== "object") {
      return NextResponse.json(
        { error: "فرمت تنظیمات نامعتبر است" },
        { status: 400 }
      )
    }

    // Update or create each setting
    const updatedSettings: Record<string, any> = {}
    for (const [key, value] of Object.entries(settings)) {
      const setting = await prisma.appSettings.upsert({
        where: { key },
        update: { value },
        create: {
          key,
          value,
        },
      })
      updatedSettings[key] = setting.value
    }

    emitAdminSettingsInvalidations(getIO())
    return NextResponse.json({ settings: updatedSettings })
  } catch (error: any) {
    console.error("Update settings error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در به‌روزرسانی تنظیمات" },
      { status: 500 }
    )
  }
}
