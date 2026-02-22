import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminKitchenStationsInvalidations } from "@/lib/websocket/invalidation"

const createSchema = z.object({
  name: z.string().min(1, "نام الزامی است"),
  sortOrder: z.number().int().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const kitchenStations = await prisma.kitchenStation.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    })
    return NextResponse.json({ kitchenStations })
  } catch (error: unknown) {
    console.error("[GET /api/admin/kitchen-stations]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }
    const name = parsed.data.name.trim()
    const existing = await prisma.kitchenStation.findUnique({ where: { name } })
    if (existing) return NextResponse.json({ error: "این ایستگاه قبلاً ثبت شده" }, { status: 400 })
    const maxOrder = await prisma.kitchenStation.aggregate({ _max: { sortOrder: true } })
    const sortOrder = parsed.data.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1
    const station = await prisma.kitchenStation.create({
      data: { name, sortOrder },
    })
    emitAdminKitchenStationsInvalidations(getIO())
    return NextResponse.json({ kitchenStation: station })
  } catch (error: unknown) {
    console.error("[POST /api/admin/kitchen-stations]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
