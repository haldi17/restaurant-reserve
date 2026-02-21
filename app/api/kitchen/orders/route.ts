import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

const ALLOWED_ROLES = ["kitchen", "admin"]

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const payload = verifyToken(token)
    if (!payload || !ALLOWED_ROLES.includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") // optional: confirmed | preparing | ready
    const station = searchParams.get("station") // optional: filter by item kitchenStation
    const sectionId = searchParams.get("sectionId") // optional

    const where: any = {
      status: { in: ["confirmed", "preparing", "ready"] },
    }
    if (status) {
      where.status = status
    }
    if (sectionId) {
      where.sectionId = sectionId
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: [{ isPriority: "desc" }, { createdAt: "asc" }],
      include: {
        table: { select: { id: true, name: true, displayName: true } },
        section: { select: { id: true, name: true } },
        items: {
          include: {
            menuItem: { select: { id: true, name: true, kitchenStation: true } },
          },
        },
      },
    })

    let result = orders
    if (station) {
      result = orders.filter((o) =>
        o.items.some((i) => i.menuItem.kitchenStation === station)
      )
    }

    return NextResponse.json({ orders: result })
  } catch (error: any) {
    console.error("[GET /api/kitchen/orders]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
