import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const createSchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    const allowedRoles = ["admin", "courier_admin"]
    if (!payload || !allowedRoles.includes(payload.role as string)) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const { searchParams } = new URL(request.url)
    const locationId = searchParams.get("locationId")?.trim() || null
    const couriers = await prisma.courier.findMany({
      where: locationId
        ? { courierLocationAssignments: { some: { locationId } } }
        : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        courierLocationAssignments: {
          include: { location: { select: { id: true, name: true } } },
        },
      },
    })
    return NextResponse.json({ couriers })
  } catch (e: unknown) {
    console.error("[GET /api/admin/couriers]", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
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
    if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 })
    const { name, phone, isActive } = parsed.data
    const courier = await prisma.courier.create({
      data: { name: name.trim(), phone: phone?.trim() || null, isActive: isActive ?? true },
    })
    return NextResponse.json({ courier })
  } catch (e: unknown) {
    console.error("[POST /api/admin/couriers]", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
