import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

const ALLOWED_ROLES = ["kitchen", "admin"]

const DEFAULT_KDS_SETTINGS = {
  alertMinutes: 15,
  defaultPrepMinutes: 10,
  busynessFactor: 1.0,
}

/** Returns KDS-related settings for the kitchen display (alert threshold, prep time, busyness factor). */
export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || !ALLOWED_ROLES.includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const row = await prisma.appSettings.findUnique({
      where: { key: "kds_settings" },
    })

    const raw = row?.value
    const kds_settings =
      raw && typeof raw === "object" && "alertMinutes" in (raw as object)
        ? {
            alertMinutes: Number((raw as any).alertMinutes) || DEFAULT_KDS_SETTINGS.alertMinutes,
            defaultPrepMinutes: Number((raw as any).defaultPrepMinutes) || DEFAULT_KDS_SETTINGS.defaultPrepMinutes,
            busynessFactor: Math.max(0.5, Math.min(2, Number((raw as any).busynessFactor) || DEFAULT_KDS_SETTINGS.busynessFactor)),
          }
        : DEFAULT_KDS_SETTINGS

    return NextResponse.json({ kds_settings })
  } catch (error: any) {
    console.error("[GET /api/kitchen/settings]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
