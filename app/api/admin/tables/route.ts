import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const tables = await prisma.table.findMany({
      where: { isActive: true },
      include: {
        section: {
          select: {
            id: true,
            name: true,
            locationId: true,
            location: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ sectionId: "asc" }, { name: "asc" }],
    })

    return NextResponse.json({ tables })
  } catch (error: any) {
    console.error("[GET /api/admin/tables]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
