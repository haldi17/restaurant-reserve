import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

const ALLOWED_ROLES = ["courier", "admin"]

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || !ALLOWED_ROLES.includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const userId = payload.userId as string

    const courier = await prisma.courier.findFirst({
      where: { userId },
      select: { id: true },
    })

    if (!courier) {
      return NextResponse.json({ orders: [] })
    }

    const orders = await prisma.order.findMany({
      where: {
        courierId: courier.id,
        orderType: "delivery",
        status: { in: ["ready", "completed"] },
      },
      orderBy: { createdAt: "desc" },
      include: {
        location: { select: { id: true, name: true } },
        items: {
          include: {
            menuItem: { select: { id: true, name: true } },
          },
        },
      },
    })

    return NextResponse.json({ orders })
  } catch (e: unknown) {
    console.error("[GET /api/courier/my-orders]", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
