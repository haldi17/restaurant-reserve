import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitAdminStaffInvalidations } from "@/lib/websocket/invalidation"

function requireAdmin(request: NextRequest) {
  const token = getAuthToken(request)
  if (!token) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  const payload = verifyToken(token)
  if (!payload || payload.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      ),
    }
  }
  return { payload }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const body = await request.json()
    const { staffId, sectionId } = body
    if (!staffId || !sectionId) {
      return NextResponse.json(
        { error: "staffId و sectionId الزامی است" },
        { status: 400 }
      )
    }

    const staff = await prisma.user.findUnique({
      where: { id: staffId, role: { in: ["staff", "pos"] } },
    })
    if (!staff) {
      return NextResponse.json(
        { error: "کاربر کارمند یافت نشد" },
        { status: 404 }
      )
    }

    const section = await prisma.section.findUnique({
      where: { id: sectionId },
    })
    if (!section) {
      return NextResponse.json(
        { error: "سکشن یافت نشد" },
        { status: 404 }
      )
    }

    await prisma.staffSectionAssignment.upsert({
      where: {
        staffId_sectionId: { staffId, sectionId },
      },
      create: {
        staffId,
        sectionId,
        assignedBy: auth.payload!.userId,
      },
      update: {},
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Assign staff error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(request.url)
    const staffId = searchParams.get("staffId")
    const sectionId = searchParams.get("sectionId")
    if (!staffId || !sectionId) {
      return NextResponse.json(
        { error: "staffId و sectionId الزامی است" },
        { status: 400 }
      )
    }

    await prisma.staffSectionAssignment.deleteMany({
      where: { staffId, sectionId },
    })

    emitAdminStaffInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Unassign staff error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
