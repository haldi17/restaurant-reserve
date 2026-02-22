import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { getIO } from "@/lib/websocket/server"
import { emitAdminSectionsInvalidations } from "@/lib/websocket/invalidation"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const locationId = searchParams.get("locationId")
    const includeInactive = searchParams.get("includeInactive") === "1"

    const sections = await prisma.section.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(locationId ? { locationId } : {}),
      },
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
      orderBy: {
        name: "asc",
      },
    })

    // Calculate capacity from tables for each section
    const sectionsWithCapacity = sections.map((section) => {
      const totalCapacity = section.tables.reduce((sum, table) => sum + table.capacity, 0)
      const totalMaxCapacity = section.tables.reduce((sum, table) => sum + (table.maxCapacity || table.capacity), 0)
      return {
        ...section,
        calculatedCapacity: totalCapacity,
        calculatedMaxCapacity: totalMaxCapacity,
        tableCount: section.tables.length,
      }
    })

    return NextResponse.json({ sections: sectionsWithCapacity })
  } catch (error: any) {
    console.error("Get sections error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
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
      description,
      viewType,
      minCapacity,
      maxCapacity,
      isActive,
      shape,
      attributes,
    } = body

    if (!name || !locationId) {
      return NextResponse.json(
        { error: "نام و مکان الزامی است" },
        { status: 400 }
      )
    }

    if (!viewType) {
      return NextResponse.json(
        { error: "نوع دید الزامی است" },
        { status: 400 }
      )
    }

    // Capacity is calculated from tables, but we still need minCapacity/maxCapacity for validation rules
    // Set defaults: minCapacity = 1 (minimum guests per reservation), maxCapacity = 100 (will be recalculated from tables)
    const finalMinCapacity = minCapacity ? parseInt(minCapacity) : 1
    const finalMaxCapacity = maxCapacity ? parseInt(maxCapacity) : 100

    // Verify location exists
    const location = await prisma.location.findUnique({
      where: { id: locationId },
    })

    if (!location) {
      return NextResponse.json(
        { error: "مکان یافت نشد" },
        { status: 404 }
      )
    }

    // Validate name is non-empty string
    if (typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { error: "نام بخش باید یک رشته غیر خالی باشد" },
        { status: 400 }
      )
    }

    // Check if section with same name already exists in this location
    const existing = await prisma.section.findUnique({
      where: {
        name_locationId: {
          name: name.trim(),
          locationId,
        },
      },
    })

    if (existing) {
      return NextResponse.json(
        { error: "بخشی با این نام در این مکان وجود دارد" },
        { status: 400 }
      )
    }

    const section = await prisma.section.create({
      data: {
        name: name.trim(),
        locationId,
        viewType: viewType.trim(),
        minCapacity: finalMinCapacity,
        maxCapacity: finalMaxCapacity,
        isActive: Boolean(isActive ?? true),
        shape: shape || null,
        attributes: attributes || null,
      },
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
    console.error("Create section error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در ایجاد بخش" },
      { status: 500 }
    )
  }
}

