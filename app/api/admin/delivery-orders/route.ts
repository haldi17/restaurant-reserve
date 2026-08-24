import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

const ALLOWED_ROLES = ["admin", "courier_admin"]

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || !ALLOWED_ROLES.includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const locationId = searchParams.get("locationId")?.trim() || undefined

    const where: {
      orderType: string
      status: string
      locationId?: string
    } = {
      orderType: "delivery",
      status: "ready",
    }
    if (locationId) where.locationId = locationId

    const orders = await prisma.order.findMany({
      where,
      orderBy: [{ isPriority: "desc" }, { createdAt: "asc" }],
      include: {
        table: { select: { id: true, name: true, displayName: true } },
        section: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
        courier: { select: { id: true, name: true, phone: true } },
        items: {
          include: {
            menuItem: { select: { id: true, name: true } },
          },
        },
      },
    })

    return NextResponse.json({ orders })
  } catch (e: unknown) {
    console.error("[GET /api/admin/delivery-orders]", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
