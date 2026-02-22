import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const tableId = (await params).id

    const table = await prisma.table.findUnique({
      where: { id: tableId },
      select: { sectionId: true },
    })
    if (!table) return NextResponse.json({ error: "میز یافت نشد" }, { status: 404 })
    if (!isAdmin && !isPos && payload.role === "staff") {
      const assignment = await prisma.staffSectionAssignment.findFirst({
        where: { staffId: payload.userId, sectionId: table.sectionId },
      })
      if (!assignment) return NextResponse.json({ error: "دسترسی به این میز ندارید" }, { status: 403 })
    }

    const orders = await prisma.order.findMany({
      where: {
        tableId,
        status: { notIn: ["completed", "cancelled"] },
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            menuItem: { select: { id: true, name: true } },
          },
        },
      },
    })

    return NextResponse.json({ orders })
  } catch (error: any) {
    console.error("[GET /api/pos/tables/:id/orders]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
