import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

/** Returns kitchen stations for KDS filter (kitchen + admin). */
export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || !["kitchen", "admin"].includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const stations = await prisma.kitchenStation.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    })
    return NextResponse.json({ stations })
  } catch (error: unknown) {
    console.error("[GET /api/kitchen/stations]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
