import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const ALLOWED_ROLES = ["admin", "courier_admin"]
const assignSchema = z.object({ courierId: z.string().min(1) })

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || !ALLOWED_ROLES.includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { orderId } = await params
    const body = await request.json()
    const parsed = assignSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 })
    }
    const { courierId } = parsed.data

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, orderType: true, status: true, locationId: true },
    })
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
    if (order.orderType !== "delivery") {
      return NextResponse.json({ error: "Order is not a delivery order" }, { status: 400 })
    }
    if (order.status !== "ready") {
      return NextResponse.json({ error: "Order is not ready for assignment" }, { status: 400 })
    }

    const courier = await prisma.courier.findFirst({
      where: { id: courierId, isActive: true },
      include: {
        courierLocationAssignments: { where: { locationId: order.locationId } },
      },
    })
    if (!courier) return NextResponse.json({ error: "Courier not found or inactive" }, { status: 404 })
    if (courier.courierLocationAssignments.length === 0) {
      return NextResponse.json({ error: "Courier is not assigned to this location" }, { status: 400 })
    }

    await prisma.order.update({
      where: { id: orderId },
      data: { courierId, deliveryStatus: "assigned" },
    })

    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    console.error("[POST /api/admin/delivery-orders/:orderId/assign]", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
