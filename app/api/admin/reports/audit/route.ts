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
    const orderId = searchParams.get("orderId") || undefined
    const factorNumber = searchParams.get("factorNumber") || undefined

    const where: { performedAt?: { gte: Date; lte: Date }; orderId?: string; factorNumber?: string } = {}
    if (dateFrom || dateTo) {
      const start = dateFrom ? new Date(dateFrom) : new Date(0)
      const end = dateTo ? new Date(dateTo) : new Date()
      start.setUTCHours(0, 0, 0, 0)
      end.setUTCHours(23, 59, 59, 999)
      where.performedAt = { gte: start, lte: end }
    }
    if (orderId) where.orderId = orderId
    if (factorNumber) where.factorNumber = factorNumber

    const logs = await prisma.orderAuditLog.findMany({
      where,
      orderBy: { performedAt: "desc" },
      take: 500,
    })

    const staffIds = [...new Set(logs.map((l) => l.performedById).filter(Boolean))] as string[]
    const staffMap: Record<string, string> = {}
    if (staffIds.length > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: staffIds } },
        select: { id: true, name: true },
      })
      for (const u of users) staffMap[u.id] = u.name || u.id
    }

    const rows = logs.map((l) => ({
      id: l.id,
      orderId: l.orderId,
      factorNumber: l.factorNumber,
      action: l.action,
      payload: l.payload,
      performedById: l.performedById,
      performedByName: l.performedById ? staffMap[l.performedById] || l.performedById : null,
      performedAt: l.performedAt,
    }))

    return NextResponse.json({ logs: rows })
  } catch (error: unknown) {
    console.error("[GET /api/admin/reports/audit]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
