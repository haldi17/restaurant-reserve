import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitAdminSectionsInvalidations } from "@/lib/websocket/invalidation"

// GET /api/sections/[id]/floor-plan
// Public read for reservation flow (no auth required). Staff with token are restricted to assigned sections.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = getAuthToken(request)
    const payload = token ? verifyToken(token) : null

    const section = await prisma.section.findUnique({
      where: { id },
      include: {
        tables: {
          where: { isActive: true },
          orderBy: { name: "asc" },
        },
      },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    // Staff with valid token can only see sections they're assigned to; guests and admin can see any
    if (payload?.role === "staff") {
      const assignment = await prisma.staffSectionAssignment.findUnique({
        where: {
          staffId_sectionId: {
            staffId: payload.userId,
            sectionId: id,
          },
        },
      })

      if (!assignment) {
        return NextResponse.json(
          { error: "دسترسی ندارید" },
          { status: 403 }
        )
      }
    }

    return NextResponse.json({
      sectionFloorPlan: section.sectionFloorPlan,
      tables: section.tables,
    })
  } catch (error: any) {
    console.error("Get section floor plan error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

// PATCH /api/sections/[id]/floor-plan
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { sectionFloorPlan } = body

    const section = await prisma.section.findUnique({
      where: { id },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    const updatedSection = await prisma.section.update({
      where: { id },
      data: {
        sectionFloorPlan: sectionFloorPlan || null,
      },
    })

    emitAdminSectionsInvalidations(getIO())
    return NextResponse.json({
      section: updatedSection,
    })
  } catch (error: any) {
    console.error("Update section floor plan error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در ذخیره نقشه بخش" },
      { status: 500 }
    )
  }
}
