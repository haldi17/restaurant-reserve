import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { emitOrderInvalidations } from "@/lib/websocket/invalidation"
import { getIO } from "@/lib/websocket/server"
import { PaymentFeature } from "@prisma/client"

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    const isAdmin = payload?.role === "admin"
    const isPos = payload?.role === "pos"
    if (!payload || (!isAdmin && !isPos)) {
      return NextResponse.json({ error: "Forbidden – فقط صندوق یا ادمین" }, { status: 403 })
    }

    const body = await request.json()
    const orderIds = Array.isArray(body.orderIds) ? body.orderIds as string[] : body.orderId ? [body.orderId] : []
    if (orderIds.length === 0) {
      return NextResponse.json({ error: "orderIds لازم است" }, { status: 400 })
    }

    const paymentMethod = typeof body.paymentMethod === "string" ? body.paymentMethod : undefined
    if (paymentMethod) {
      const allowed = await prisma.paymentMethod.findFirst({
        where: {
          AND: [
            { OR: [{ id: paymentMethod }, { name: paymentMethod }] },
            { isActive: true },
            { features: { some: { feature: PaymentFeature.order, isActive: true } } },
            {
              OR: [
                { type: { not: "online" } },
                { type: "online", paymentGateway: { isActive: true } },
              ],
            },
          ],
        },
      })
      if (!allowed) {
        return NextResponse.json({ error: "روش پرداخت انتخاب‌شده برای سفارش مجاز نیست" }, { status: 400 })
      }
    }
    const tipAmount = typeof body.tipAmount === "number" && body.tipAmount >= 0 ? body.tipAmount : undefined
    const tipMethod = typeof body.tipMethod === "string" ? body.tipMethod : undefined

    const orders = await prisma.order.findMany({
      where: { id: { in: orderIds }, paidAt: null, status: { notIn: ["completed", "cancelled"] } },
      select: { id: true, tableId: true, sectionId: true },
    })

    for (const order of orders) {
      const sectionIdForCheck = order.tableId
        ? (await prisma.table.findUnique({ where: { id: order.tableId }, select: { sectionId: true } }))?.sectionId
        : order.sectionId
      if (!sectionIdForCheck) continue
      if (!isAdmin && !isPos) {
        const assignment = await prisma.staffSectionAssignment.findFirst({
          where: { staffId: payload.userId, sectionId: sectionIdForCheck },
        })
        if (!assignment) {
          return NextResponse.json({ error: "دسترسی به یکی از سفارش‌ها ندارید" }, { status: 403 })
        }
      }
    }

    const now = new Date()
    const factorNumbers: string[] = []

    for (const order of orders) {
      const factorNumber = `F-${order.id.slice(-8)}`
      await prisma.order.update({
        where: { id: order.id },
        data: {
          paidAt: now,
          paidByStaffId: payload.userId,
          factorNumber,
          ...(paymentMethod !== undefined && { paymentMethod }),
          ...(tipAmount !== undefined && { tipAmount }),
          ...(tipMethod !== undefined && { tipMethod }),
        },
      })
      factorNumbers.push(factorNumber)
      await prisma.orderAuditLog.create({
        data: {
          orderId: order.id,
          factorNumber,
          action: "paid",
          payload: {
            factorNumber,
            paymentMethod: paymentMethod ?? null,
            tipAmount: tipAmount ?? null,
            tipMethod: tipMethod ?? null,
            paidByStaffId: payload.userId,
          },
          performedById: payload.userId,
          performedAt: now,
        },
      })
    }

    const io = getIO()
    for (const order of orders) {
      emitOrderInvalidations(io, { sectionId: order.sectionId, tableId: order.tableId ?? undefined })
    }

    return NextResponse.json({ ok: true, paidCount: orders.length, factorNumbers })
  } catch (error: any) {
    console.error("[POST /api/pos/checkout/pay]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
