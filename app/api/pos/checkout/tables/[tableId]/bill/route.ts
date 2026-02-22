import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    const isAdmin = payload?.role === "admin"
    const isPos = payload?.role === "pos"
    if (!payload || (!isAdmin && !isPos)) {
      return NextResponse.json({ error: "Forbidden – فقط صندوق یا ادمین" }, { status: 403 })
    }

    const tableId = (await params).tableId

    const table = await prisma.table.findUnique({
      where: { id: tableId },
      select: { id: true, name: true, displayName: true, sectionId: true, section: { select: { name: true, location: { select: { name: true } } } } },
    })
    if (!table) return NextResponse.json({ error: "میز یافت نشد" }, { status: 404 })

    if (!isAdmin && !isPos) {
      const assignment = await prisma.staffSectionAssignment.findFirst({
        where: { staffId: payload.userId, sectionId: table.sectionId },
      })
      if (!assignment) return NextResponse.json({ error: "دسترسی به این میز ندارید" }, { status: 403 })
    }

    const unpaidOrders = await prisma.order.findMany({
      where: {
        tableId,
        paidAt: null,
        status: { notIn: ["completed", "cancelled"] },
      },
      orderBy: { createdAt: "asc" },
      include: {
        items: {
          include: {
            menuItem: { select: { name: true } },
          },
        },
      },
    })

    const ordersWithTotals = unpaidOrders.map((o) => {
      const itemLines = o.items.map((i) => {
        const lineTotal = i.quantity * i.unitPrice
        return {
          menuItemName: i.menuItem.name,
          variantSnapshot: i.variantSnapshot as { name?: string } | null,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal,
        }
      })
      const orderSubtotal = itemLines.reduce((s, l) => s + l.lineTotal, 0)
      const discount = o.discountAmount ?? 0
      const orderTotal = orderSubtotal - discount
      return {
        id: o.id,
        createdAt: o.createdAt,
        discountAmount: discount,
        items: itemLines,
        orderSubtotal,
        orderTotal,
      }
    })

    const subtotal = ordersWithTotals.reduce((s, o) => s + o.orderSubtotal, 0)
    const discountTotal = ordersWithTotals.reduce((s, o) => s + o.discountAmount, 0)
    const total = subtotal - discountTotal

    return NextResponse.json({
      table: { id: table.id, name: table.displayName ?? table.name, section: table.section.name, location: table.section.location.name },
      orders: ordersWithTotals,
      subtotal,
      discountTotal,
      total,
    })
  } catch (error: any) {
    console.error("[GET /api/pos/checkout/tables/:tableId/bill]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
