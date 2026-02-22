import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { LocationType } from "@prisma/client"
import { getIO } from "@/lib/websocket/server"
import { emitAdminLocationsInvalidations } from "@/lib/websocket/invalidation"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    const location = await prisma.location.findUnique({
      where: { id },
      include: {
        sections: {
          where: { isActive: true },
        },
      },
    })

    if (!location) {
      return NextResponse.json(
        { error: "مکان یافت نشد" },
        { status: 404 }
      )
    }

    return NextResponse.json({ location })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "خطا در دریافت مکان" },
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
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      )
    }
    const body = await request.json()
    const { name, type, description, imageUrl, floorPlan, menuItems, isActive, openingHours, slotInterval } = body

    const updateData: any = {}

    if (name !== undefined) updateData.name = name
    // Type is optional - if provided, validate it; otherwise keep existing value
    if (type !== undefined) {
      if (type && !Object.values(LocationType).includes(type)) {
        return NextResponse.json(
          { error: "نوع مکان نامعتبر است" },
          { status: 400 }
        )
      }
      // Only update if a valid type is provided
      if (type) {
        updateData.type = type as LocationType
      }
    }
    if (description !== undefined) updateData.description = description || null
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl || null
    if (floorPlan !== undefined) updateData.floorPlan = floorPlan || null
    if (menuItems !== undefined) updateData.menuItems = menuItems || null
    if (openingHours !== undefined) updateData.openingHours = openingHours || null
    if (slotInterval !== undefined) updateData.slotInterval = slotInterval ? parseInt(slotInterval) : null
    if (isActive !== undefined) updateData.isActive = Boolean(isActive)

    const location = await prisma.location.update({
      where: { id },
      data: updateData,
    })

    emitAdminLocationsInvalidations(getIO())
    return NextResponse.json({ location })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "مکان یافت نشد" },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { error: error.message || "خطا در به‌روزرسانی مکان" },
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
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      )
    }

    // Check if location has sections or reservations
    const sectionCount = await prisma.section.count({
      where: { locationId: id },
    })

    const reservationCount = await prisma.reservation.count({
      where: { locationId: id },
    })

    if (sectionCount > 0 || reservationCount > 0) {
      return NextResponse.json(
        { error: "نمی‌توان مکان دارای بخش یا رزرو را حذف کرد" },
        { status: 400 }
      )
    }

    await prisma.location.delete({
      where: { id },
    })

    emitAdminLocationsInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "مکان یافت نشد" },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { error: error.message || "خطا در حذف مکان" },
      { status: 500 }
    )
  }
}
