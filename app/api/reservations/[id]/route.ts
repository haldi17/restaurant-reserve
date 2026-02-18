import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(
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
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        section: true,
        payment: true,
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
    })

    if (!reservation) {
      return NextResponse.json(
        { error: "رزرو یافت نشد" },
        { status: 404 }
      )
    }

    // Only allow user or admin to view
    if (reservation.userId !== payload.userId && payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({ reservation })
  } catch (error: any) {
    console.error("Get reservation error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}

// PATCH /api/reservations/[id] - Update reservation (status, etc.)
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
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const body = await request.json()
    const { status } = body

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        section: true,
      },
    })

    if (!reservation) {
      return NextResponse.json(
        { error: "رزرو یافت نشد" },
        { status: 404 }
      )
    }

    // Staff can only update reservations for their assigned sections
    if (payload.role === "staff") {
      const assignment = await prisma.staffSectionAssignment.findUnique({
        where: {
          staffId_sectionId: {
            staffId: payload.userId,
            sectionId: reservation.sectionId,
          },
        },
      })

      if (!assignment) {
        return NextResponse.json(
          { error: "دسترسی ندارید" },
          { status: 403 }
        )
      }
    } else if (payload.role !== "admin" && reservation.userId !== payload.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Validate status
    const validStatuses = ["pending", "confirmed", "cancelled", "completed"]
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json(
        { error: "وضعیت نامعتبر است" },
        { status: 400 }
      )
    }

    const updatedReservation = await prisma.reservation.update({
      where: { id },
      data: {
        ...(status && { status }),
      },
      include: {
        location: true,
        section: true,
        table: true,
        payment: true,
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
    })

    return NextResponse.json({ reservation: updatedReservation })
  } catch (error: any) {
    console.error("Update reservation error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
