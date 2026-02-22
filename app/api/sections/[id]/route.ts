import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { getIO } from "@/lib/websocket/server"
import { emitAdminSectionsInvalidations } from "@/lib/websocket/invalidation"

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

    const section = await prisma.section.findUnique({
      where: { id },
      include: {
        location: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        tables: {
          where: { isActive: true },
        },
      },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    // Calculate capacity from tables
    const totalCapacity = section.tables.reduce((sum, table) => sum + table.capacity, 0)
    const totalMaxCapacity = section.tables.reduce((sum, table) => sum + (table.maxCapacity || table.capacity), 0)
    const sectionWithCapacity = {
      ...section,
      calculatedCapacity: totalCapacity,
      calculatedMaxCapacity: totalMaxCapacity,
      tableCount: section.tables.length,
    }

    return NextResponse.json({ section: sectionWithCapacity })
  } catch (error: any) {
    console.error("Get section error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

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
    const {
      name,
      locationId,
      viewType,
      minCapacity,
      maxCapacity,
      isActive,
      shape,
      attributes,
    } = body

    const updateData: any = {}

    if (name !== undefined) {
      // Validate name is non-empty string
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json(
          { error: "نام بخش باید یک رشته غیر خالی باشد" },
          { status: 400 }
        )
      }
      updateData.name = name.trim()
    }
    if (locationId !== undefined) updateData.locationId = locationId
    if (viewType !== undefined) {
      if (!viewType || typeof viewType !== "string" || viewType.trim().length === 0) {
        return NextResponse.json(
          { error: "نوع دید الزامی است" },
          { status: 400 }
        )
      }
      updateData.viewType = viewType.trim()
    }
    if (minCapacity !== undefined) updateData.minCapacity = parseInt(minCapacity)
    if (maxCapacity !== undefined) updateData.maxCapacity = parseInt(maxCapacity)
    if (isActive !== undefined) updateData.isActive = Boolean(isActive)
    if (shape !== undefined) updateData.shape = shape
    if (attributes !== undefined) updateData.attributes = attributes

    const section = await prisma.section.update({
      where: { id },
      data: updateData,
      include: {
        location: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        tables: {
          where: { isActive: true },
        },
      },
    })

    // Calculate capacity from tables
    const totalCapacity = section.tables.reduce((sum, table) => sum + table.capacity, 0)
    const totalMaxCapacity = section.tables.reduce((sum, table) => sum + (table.maxCapacity || table.capacity), 0)
    const sectionWithCapacity = {
      ...section,
      calculatedCapacity: totalCapacity,
      calculatedMaxCapacity: totalMaxCapacity,
      tableCount: section.tables.length,
    }

    emitAdminSectionsInvalidations(getIO())
    return NextResponse.json({ section: sectionWithCapacity })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { error: error.message || "خطا در به‌روزرسانی بخش" },
      { status: 500 }
    )
  }
}

export async function DELETE(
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

    // Check if section has reservations
    const reservationCount = await prisma.reservation.count({
      where: { sectionId: id },
    })

    if (reservationCount > 0) {
      return NextResponse.json(
        { error: "نمی‌توان بخش دارای رزرو را حذف کرد" },
        { status: 400 }
      )
    }

    await prisma.section.delete({
      where: { id },
    })

    emitAdminSectionsInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { error: error.message || "خطا در حذف بخش" },
      { status: 500 }
    )
  }
}
