import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitAdminTablesInvalidations } from "@/lib/websocket/invalidation"

// GET /api/tables?sectionId=xxx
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

    const { searchParams } = new URL(request.url)
    const sectionId = searchParams.get("sectionId")

    if (!sectionId) {
      return NextResponse.json(
        { error: "sectionId is required" },
        { status: 400 }
      )
    }

    // Verify section exists and user has access
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
      include: { location: true },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    // Staff can only see tables in their assigned sections
    if (payload.role === "staff") {
      const assignment = await prisma.staffSectionAssignment.findUnique({
        where: {
          staffId_sectionId: {
            staffId: payload.userId,
            sectionId: sectionId,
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

    const tables = await prisma.table.findMany({
      where: { sectionId },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ tables })
  } catch (error: any) {
    console.error("Get tables error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

// POST /api/tables - Create table(s) - supports bulk creation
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
      sectionId,
      name,
      capacity,
      maxCapacity,
      tableType,
      x,
      y,
      width,
      height,
      radius,
      rotation,
      floorPlanData,
      // Bulk creation fields
      count,
      bulkCreate,
    } = body

    if (!sectionId) {
      return NextResponse.json(
        { error: "sectionId is required" },
        { status: 400 }
      )
    }

    // Verify section exists
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    // Bulk creation
    if (bulkCreate && count && count > 1) {
      const tables = []
      const baseName = name || `Table`
      const baseCapacity = capacity || 4
      const baseMaxCapacity = maxCapacity || null
      const baseType = tableType || "round"
      const baseX = x || 100
      const baseY = y || 100
      const baseRadius = radius || 30
      const baseWidth = width || 60
      const baseHeight = height || 60

      for (let i = 0; i < count; i++) {
        const tableName = count === 1 ? baseName : `${baseName} ${i + 1}`
        const tableX = baseX + (i % 5) * 150 // Arrange in grid
        const tableY = baseY + Math.floor(i / 5) * 150

        const table = await prisma.table.create({
          data: {
            sectionId,
            name: tableName,
            displayName: null,
            capacity: baseCapacity,
            maxCapacity: baseMaxCapacity,
            tableType: baseType,
            x: tableX,
            y: tableY,
            width: baseType !== "round" ? baseWidth : null,
            height: baseType !== "round" ? baseHeight : null,
            radius: baseType === "round" ? baseRadius : null,
            rotation: rotation || 0,
            floorPlanData: floorPlanData || null,
            totalRevenue: 0,
            totalReservations: 0,
          },
        })

        tables.push(table)
      }

      emitAdminTablesInvalidations(getIO())
      return NextResponse.json({ tables, count: tables.length })
    }

    // Single table creation
    if (!name || capacity === undefined) {
      return NextResponse.json(
        { error: "نام و ظرفیت الزامی است" },
        { status: 400 }
      )
    }

    const table = await prisma.table.create({
      data: {
        sectionId,
        name,
        displayName: body.displayName || null,
        capacity: parseInt(capacity),
        maxCapacity: maxCapacity ? parseInt(maxCapacity) : null,
        tableType: tableType || "round",
        x: x || 100,
        y: y || 100,
        width: tableType !== "round" ? (width || 60) : null,
        height: tableType !== "round" ? (height || 60) : null,
        radius: tableType === "round" ? (radius || 30) : null,
        rotation: rotation || 0,
        floorPlanData: floorPlanData || null,
        totalRevenue: 0,
        totalReservations: 0,
      },
    })

    emitAdminTablesInvalidations(getIO())
    return NextResponse.json({ table })
  } catch (error: any) {
    console.error("Create table error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در ایجاد میز" },
      { status: 500 }
    )
  }
}
