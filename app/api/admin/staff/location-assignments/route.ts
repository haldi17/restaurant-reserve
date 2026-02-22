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
    const { staffId, locationId } = body
    if (!staffId || !locationId) {
      return NextResponse.json(
        { error: "staffId و locationId الزامی است" },
        { status: 400 }
      )
    }

    const staff = await prisma.user.findUnique({
      where: { id: staffId, role: { in: ["staff", "pos", "kitchen"] } },
    })
    if (!staff) {
      return NextResponse.json(
        { error: "کاربر یافت نشد" },
        { status: 404 }
      )
    }

    const location = await prisma.location.findUnique({
      where: { id: locationId },
    })
    if (!location) {
      return NextResponse.json(
        { error: "مکان یافت نشد" },
        { status: 404 }
      )
    }

    await prisma.staffLocationAssignment.upsert({
      where: {
        staffId_locationId: { staffId, locationId },
      },
      create: {
        staffId,
        locationId,
        assignedBy: auth.payload!.userId,
      },
      update: {},
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Assign location error:", error)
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
    const locationId = searchParams.get("locationId")
    if (!staffId || !locationId) {
      return NextResponse.json(
        { error: "staffId و locationId الزامی است" },
        { status: 400 }
      )
    }

    await prisma.staffLocationAssignment.deleteMany({
      where: { staffId, locationId },
    })

    emitAdminStaffInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Unassign location error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
