import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitOrderInvalidations } from "@/lib/websocket/invalidation"
import { OrderStatus } from "@prisma/client"

const ALLOWED_ROLES = ["kitchen", "admin"]
const ALLOWED_STATUSES: OrderStatus[] = ["confirmed", "preparing", "ready", "completed"]

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const payload = verifyToken(token)
    if (!payload || !ALLOWED_ROLES.includes(payload.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json().catch(() => ({}))
    const status = body.status as OrderStatus | undefined

    if (!status || !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: "وضعیت نامعتبر. مجاز: confirmed, preparing, ready, completed" },
        { status: 400 }
      )
    }

    const order = await prisma.order.findUnique({
      where: { id },
      select: { id: true, sectionId: true, tableId: true, status: true },
    })
    if (!order) {
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 })
    }

    // Recall: only allow confirmed when current is preparing or ready
    if (status === "confirmed") {
      if (order.status !== "preparing" && order.status !== "ready") {
        return NextResponse.json(
          { error: "برگرداندن فقط از «در حال پخت» یا «آماده» امکان‌پذیر است" },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { status },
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

    const io = getIO()
    emitOrderInvalidations(io, {
      sectionId: order.sectionId,
      tableId: order.tableId,
    })

    return NextResponse.json({ order: updated })
  } catch (error: any) {
    console.error("[PATCH /api/kitchen/orders/:id]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
