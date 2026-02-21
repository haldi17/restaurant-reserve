import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

    const start = dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const end = dateTo ? new Date(dateTo) : new Date()
    start.setHours(0, 0, 0, 0)
    end.setHours(23, 59, 59, 999)

    // Revenue by section and date
    const paidReservations = await prisma.reservation.findMany({
      where: {
        date: { gte: start, lte: end },
        payment: { status: "paid" },
      },
      include: {
        payment: true,
        section: { select: { id: true, name: true } },
      },
    })

    const revenueBySectionDate: Record<string, { sectionId: string; sectionName: string; date: string; revenue: number; count: number }> = {}
    for (const r of paidReservations) {
      if (!r.payment) continue
      const dateKey = new Date(r.date).toISOString().slice(0, 10)
      const key = `${r.sectionId}-${dateKey}`
      if (!revenueBySectionDate[key]) {
        revenueBySectionDate[key] = {
          sectionId: r.sectionId,
          sectionName: r.section?.name ?? "",
          date: dateKey,
          revenue: 0,
          count: 0,
        }
      }
      revenueBySectionDate[key].revenue += r.payment.amount
      revenueBySectionDate[key].count += 1
    }

    // All reservations in range for rates and popular slots
    const allInRange = await prisma.reservation.findMany({
      where: { date: { gte: start, lte: end } },
      select: { status: true, sectionId: true, sans: true, date: true, section: { select: { name: true } } },
    })
    const total = allInRange.length
    const cancelledCount = allInRange.filter((r) => r.status === "cancelled").length
    const noShowCount = allInRange.filter((r) => r.status === "no_show").length
    const completedCount = allInRange.filter((r) =>
      ["confirmed", "seated", "payment_completed"].includes(r.status)
    ).length
    const cancellationRate = total > 0 ? cancelledCount / total : 0
    const noShowRate = completedCount + noShowCount > 0 ? noShowCount / (completedCount + noShowCount) : 0

    // Popular slots: group by sectionId, sans, date
    const slotCounts: Record<string, { sectionId: string; sectionName: string; sans: string; date: string; count: number }> = {}
    for (const r of allInRange) {
      const dateKey = new Date(r.date).toISOString().slice(0, 10)
      const key = `${r.sectionId}-${r.sans}-${dateKey}`
      if (!slotCounts[key]) {
        slotCounts[key] = {
          sectionId: r.sectionId,
          sectionName: r.section?.name ?? "",
          sans: r.sans,
          date: dateKey,
          count: 0,
        }
      }
      slotCounts[key].count += 1
    }

    const popularSlots = Object.values(slotCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 20)

    const totalRevenue = Object.values(revenueBySectionDate).reduce((sum, x) => sum + x.revenue, 0)

    return NextResponse.json({
      dateFrom: start.toISOString(),
      dateTo: end.toISOString(),
      revenueBySectionDate: Object.values(revenueBySectionDate),
      totalRevenue,
      totalReservations: total,
      cancelledCount,
      noShowCount,
      cancellationRate,
      noShowRate,
      popularSlots,
    })
  } catch (error: any) {
    console.error("Reports API error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}
