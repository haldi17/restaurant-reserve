import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { searchParams } = new URL(request.url)
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")
    const groupBy = searchParams.get("groupBy") || "day"

    const start = dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = dateTo ? new Date(dateTo) : new Date()
    start.setUTCHours(0, 0, 0, 0)
    end.setUTCHours(23, 59, 59, 999)

    const orders = await prisma.order.findMany({
      where: { paidAt: { not: null, gte: start, lte: end } },
      include: {
        items: { include: { menuItem: { select: { id: true, name: true } } } },
        customer: { select: { id: true, name: true } },
      },
    })

    const formatDateKey = (d: Date) => {
      const y = d.getUTCFullYear()
      const m = String(d.getUTCMonth() + 1).padStart(2, "0")
      const day = String(d.getUTCDate()).padStart(2, "0")
      if (groupBy === "year") return `${y}`
      if (groupBy === "month") return `${y}-${m}`
      return `${y}-${m}-${day}`
    }

    const byItemMap: Record<
      string,
      { menuItemId: string; menuItemName: string; quantitySold: number; revenue: number; byDate?: Record<string, { quantitySold: number; revenue: number }> }
    > = {}
    const byCustomerMap: Record<
      string,
      { customerId: string; customerName: string; orderCount: number; revenue: number; byDate?: Record<string, { orderCount: number; revenue: number }> }
    > = {}

    for (const order of orders) {
      const orderRevenue =
        order.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) - (order.discountAmount || 0)
      const dateKey = formatDateKey(order.paidAt!)

      const customerKey = order.customerId || order.userId || "guest"
      const customerName =
        order.customer?.name || order.customerName || order.customerPhone || "مهمان"
      if (!byCustomerMap[customerKey]) {
        byCustomerMap[customerKey] = {
          customerId: customerKey,
          customerName,
          orderCount: 0,
          revenue: 0,
          byDate: {},
        }
      }
      byCustomerMap[customerKey].orderCount += 1
      byCustomerMap[customerKey].revenue += orderRevenue
      if (byCustomerMap[customerKey].byDate) {
        if (!byCustomerMap[customerKey].byDate![dateKey])
          byCustomerMap[customerKey].byDate![dateKey] = { orderCount: 0, revenue: 0 }
        byCustomerMap[customerKey].byDate![dateKey].orderCount += 1
        byCustomerMap[customerKey].byDate![dateKey].revenue += orderRevenue
      }

      for (const item of order.items) {
        const key = item.menuItemId
        if (!byItemMap[key]) {
          byItemMap[key] = {
            menuItemId: item.menuItemId,
            menuItemName: item.menuItem?.name ?? "نامشخص",
            quantitySold: 0,
            revenue: 0,
            byDate: {},
          }
        }
        const q = item.quantity
        const rev = q * item.unitPrice
        byItemMap[key].quantitySold += q
        byItemMap[key].revenue += rev
        if (byItemMap[key].byDate) {
          if (!byItemMap[key].byDate![dateKey]) byItemMap[key].byDate![dateKey] = { quantitySold: 0, revenue: 0 }
          byItemMap[key].byDate![dateKey].quantitySold += q
          byItemMap[key].byDate![dateKey].revenue += rev
        }
      }
    }

    const byItem = Object.values(byItemMap).sort((a, b) => b.revenue - a.revenue)
    const byCustomer = Object.values(byCustomerMap).sort((a, b) => b.revenue - a.revenue)

    return NextResponse.json({ byItem, byCustomer })
  } catch (error: unknown) {
    console.error("[GET /api/admin/reports/sales/detail]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
