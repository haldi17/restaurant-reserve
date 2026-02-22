import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    const isAdmin = payload?.role === "admin"
    const isStaff = payload?.role === "staff"
    const isPos = payload?.role === "pos"
    if (!payload || (!isAdmin && !isStaff && !isPos)) {
      return NextResponse.json({ error: "Forbidden – فقط کارمند، صندوق یا ادمین" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const locationId = searchParams.get("locationId") || undefined
    const sectionIdParam = searchParams.get("sectionId") || undefined

    let sectionIds: string[] = []
    if (isAdmin || isPos) {
      if (sectionIdParam) {
        sectionIds = [sectionIdParam]
      } else if (locationId) {
        const sections = await prisma.section.findMany({
          where: { locationId },
          select: { id: true },
        })
        sectionIds = sections.map((s) => s.id)
      } else {
        const sections = await prisma.section.findMany({ select: { id: true } })
        sectionIds = sections.map((s) => s.id)
      }
    } else {
      const assignments = await prisma.staffSectionAssignment.findMany({
        where: { staffId: payload.userId },
        select: { sectionId: true },
      })
      sectionIds = assignments.map((a) => a.sectionId)
    }

    if (sectionIds.length === 0) {
      return NextResponse.json({ tables: [] })
    }

    const tables = await prisma.table.findMany({
      where: {
        isActive: true,
        sectionId: { in: sectionIds },
      },
      include: {
        section: { select: { id: true, name: true, locationId: true, location: { select: { id: true, name: true } } } },
        orders: {
          where: { status: { notIn: ["completed", "cancelled"] } },
          select: {
            id: true,
            status: true,
            paidAt: true,
            discountAmount: true,
            items: { select: { quantity: true, unitPrice: true } },
          },
        },
      },
      orderBy: [{ sectionId: "asc" }, { name: "asc" }],
    })

    const tablesWithStatus = tables.map((t) => {
      const openOrders = t.orders.filter((o) => ["confirmed", "preparing", "ready"].includes(o.status))
      const unpaidOrders = t.orders.filter((o) => !o.paidAt)
      const unpaidTotal = unpaidOrders.reduce((sum, o) => {
        const orderTotal = o.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) - (o.discountAmount ?? 0)
        return sum + orderTotal
      }, 0)
      return {
        id: t.id,
        name: t.name,
        displayName: t.displayName ?? t.name,
        sectionId: t.sectionId,
        section: t.section,
        status: openOrders.length > 0 ? "occupied" : "empty",
        openOrderCount: openOrders.length,
        unpaidOrderCount: unpaidOrders.length,
        unpaidTotal,
      }
    })

    return NextResponse.json({ tables: tablesWithStatus })
  } catch (error: any) {
    console.error("[GET /api/pos/tables]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
