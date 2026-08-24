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
    const cashierId = searchParams.get("cashierId") || undefined

    const start = dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = dateTo ? new Date(dateTo) : new Date()
    start.setUTCHours(0, 0, 0, 0)
    end.setUTCHours(23, 59, 59, 999)

    const orders = await prisma.order.findMany({
      where: {
        paidAt: { not: null, gte: start, lte: end },
        ...(cashierId ? { paidByStaffId: cashierId } : {}),
      },
      include: {
        items: true,
        paidByStaff: { select: { id: true, name: true } },
      },
    })

    let totalRevenue = 0
    const byDateMap: Record<string, { date: string; revenue: number; count: number }> = {}
    const byCashierMap: Record<string, { paidByStaffId: string; staffName: string; revenue: number; count: number }> = {}

    const formatDateKey = (d: Date) => {
      const y = d.getUTCFullYear()
      const m = String(d.getUTCMonth() + 1).padStart(2, "0")
      const day = String(d.getUTCDate()).padStart(2, "0")
      if (groupBy === "year") return `${y}`
      if (groupBy === "month") return `${y}-${m}`
      return `${y}-${m}-${day}`
    }

    for (const order of orders) {
      const orderRevenue =
        order.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) - (order.discountAmount || 0)
      totalRevenue += orderRevenue
      const paidAt = order.paidAt!
      const dateKey = formatDateKey(paidAt)
      if (!byDateMap[dateKey]) byDateMap[dateKey] = { date: dateKey, revenue: 0, count: 0 }
      byDateMap[dateKey].revenue += orderRevenue
      byDateMap[dateKey].count += 1

      const cid = order.paidByStaffId || "unknown"
      const cname = order.paidByStaff?.name || "نامشخص"
      if (!byCashierMap[cid]) byCashierMap[cid] = { paidByStaffId: cid, staffName: cname, revenue: 0, count: 0 }
      byCashierMap[cid].revenue += orderRevenue
      byCashierMap[cid].count += 1
    }

    const byDate = Object.values(byDateMap).sort((a, b) => a.date.localeCompare(b.date))
    const byCashier = Object.values(byCashierMap)

    return NextResponse.json({
      totalRevenue,
      orderCount: orders.length,
      byDate,
      byCashier,
    })
  } catch (error: unknown) {
    console.error("[GET /api/admin/reports/sales]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
