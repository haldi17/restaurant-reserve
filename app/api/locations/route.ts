import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { LocationType } from "@prisma/client"
import { getIO } from "@/lib/websocket/server"
import { emitAdminLocationsInvalidations } from "@/lib/websocket/invalidation"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const activeOnly = searchParams.get("active") === "1"

  const locations = await prisma.location.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    include: {
      sections: {
        where: { isActive: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ locations })
}

export async function POST(request: NextRequest) {
  try {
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

    if (!name) {
      return NextResponse.json(
        { error: "نام مکان الزامی است" },
        { status: 400 }
      )
    }

    // Use provided type or default to restaurant
    const locationType = type && Object.values(LocationType).includes(type)
      ? (type as LocationType)
      : LocationType.restaurant

    const location = await prisma.location.create({
      data: {
        name,
        type: locationType,
        description: description || null,
        imageUrl: imageUrl || null,
        floorPlan: floorPlan || null,
        menuItems: menuItems || null,
        openingHours: openingHours || null,
        slotInterval: slotInterval ? parseInt(slotInterval) : null,
        isActive: Boolean(isActive ?? true),
      },
    })

    emitAdminLocationsInvalidations(getIO())
    return NextResponse.json({ location })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "خطا در ایجاد مکان" },
      { status: 500 }
    )
  }
}
