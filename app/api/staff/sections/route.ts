import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    if (payload.role !== "staff" && payload.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Staff access required" },
        { status: 403 }
      )
    }

    // Get staff's assigned sections
    const assignments = await prisma.staffSectionAssignment.findMany({
      where: { staffId: payload.userId },
      include: {
        section: {
          include: {
            location: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    const sections = assignments.map((a) => a.section)

    return NextResponse.json({ sections })
  } catch (error: any) {
    console.error("Get staff sections error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
