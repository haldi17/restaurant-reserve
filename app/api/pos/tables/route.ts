import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "staff") {
      return NextResponse.json({ error: "Forbidden – فقط کارمند سالن" }, { status: 403 })
    }

    const assignments = await prisma.staffSectionAssignment.findMany({
      where: { staffId: payload.userId },
      select: { sectionId: true },
    })
    const sectionIds = assignments.map((a) => a.sectionId)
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
          where: { status: { in: ["confirmed", "preparing", "ready"] } },
          select: { id: true, status: true },
        },
      },
      orderBy: [{ sectionId: "asc" }, { name: "asc" }],
    })

    const tablesWithStatus = tables.map((t) => ({
      id: t.id,
      name: t.name,
      displayName: t.displayName ?? t.name,
      sectionId: t.sectionId,
      section: t.section,
      status: t.orders.length > 0 ? "occupied" : "empty",
      openOrderCount: t.orders.length,
    }))

    return NextResponse.json({ tables: tablesWithStatus })
  } catch (error: any) {
    console.error("[GET /api/pos/tables]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
