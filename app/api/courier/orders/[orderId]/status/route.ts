import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const ALLOWED_ROLES = ["courier", "admin"]
const validStatuses = ["picked_up", "on_the_way", "delivered"] as const
const statusSchema = z.object({
  deliveryStatus: z.enum(validStatuses),
})

export async function PATCH(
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

    const userId = payload.userId as string
    const { orderId } = await params

    const courier = await prisma.courier.findFirst({
      where: { userId },
      select: { id: true },
    })
    if (!courier) return NextResponse.json({ error: "Courier profile not linked" }, { status: 403 })

    const body = await request.json()
    const parsed = statusSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid deliveryStatus" }, { status: 400 })
    }
    const { deliveryStatus } = parsed.data

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, courierId: true, orderType: true },
    })
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
    if (order.courierId !== courier.id) {
      return NextResponse.json({ error: "Order not assigned to you" }, { status: 403 })
    }
    if (order.orderType !== "delivery") {
      return NextResponse.json({ error: "Not a delivery order" }, { status: 400 })
    }

    await prisma.order.update({
      where: { id: orderId },
      data: {
        deliveryStatus,
        ...(deliveryStatus === "delivered" ? { status: "completed" as const } : {}),
      },
    })

    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    console.error("[PATCH /api/courier/orders/:orderId/status]", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
