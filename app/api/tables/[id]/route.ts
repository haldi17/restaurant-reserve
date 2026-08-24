import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitAdminTablesInvalidations } from "@/lib/websocket/invalidation"
import { OCCUPYING_RESERVATION_STATUSES } from "@/lib/reservations/occupancy"

// PATCH /api/tables/[id] - Update table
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
      displayName,
      capacity,
      maxCapacity,
      tableType,
      x,
      y,
      width,
      height,
      radius,
      rotation,
      isActive,
      floorPlanData,
      totalRevenue,
      totalReservations,
    } = body

    const table = await prisma.table.findUnique({
      where: { id },
    })

    if (!table) {
      return NextResponse.json(
        { error: "میز یافت نشد" },
        { status: 404 }
      )
    }

    const updateData: any = {}
    
    if (name !== undefined) updateData.name = name
    if (displayName !== undefined) updateData.displayName = displayName || null
    if (capacity !== undefined) {
      const capacityNum = parseInt(String(capacity))
      if (!isNaN(capacityNum)) {
        updateData.capacity = capacityNum
      }
    }
    if (maxCapacity !== undefined) {
      if (maxCapacity === null || maxCapacity === "") {
        updateData.maxCapacity = null
      } else {
        const maxCapacityNum = parseInt(String(maxCapacity))
        if (!isNaN(maxCapacityNum)) {
          updateData.maxCapacity = maxCapacityNum
        } else {
          updateData.maxCapacity = null
        }
      }
    }
    if (tableType !== undefined) updateData.tableType = tableType
    if (x !== undefined) {
      const xNum = parseFloat(String(x))
      if (!isNaN(xNum)) updateData.x = xNum
    }
    if (y !== undefined) {
      const yNum = parseFloat(String(y))
      if (!isNaN(yNum)) updateData.y = yNum
    }
    if (width !== undefined) updateData.width = width ? parseFloat(String(width)) : null
    if (height !== undefined) updateData.height = height ? parseFloat(String(height)) : null
    if (radius !== undefined) updateData.radius = radius ? parseFloat(String(radius)) : null
    if (rotation !== undefined) {
      const rotationNum = parseFloat(String(rotation))
      if (!isNaN(rotationNum)) updateData.rotation = rotationNum
    }
    if (isActive !== undefined) updateData.isActive = Boolean(isActive)
    if (floorPlanData !== undefined) updateData.floorPlanData = floorPlanData
    if (totalRevenue !== undefined) {
      const revenueNum = parseFloat(String(totalRevenue))
      updateData.totalRevenue = !isNaN(revenueNum) ? revenueNum : 0
    }
    if (totalReservations !== undefined) {
      const reservationsNum = parseInt(String(totalReservations))
      updateData.totalReservations = !isNaN(reservationsNum) ? reservationsNum : 0
    }

    // Ensure we have at least one field to update
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "هیچ فیلدی برای به‌روزرسانی ارسال نشده است" },
        { status: 400 }
      )
    }

    // Log update data for debugging
    console.log("Updating table:", id, "with data:", JSON.stringify(updateData, null, 2))

    try {
      const updatedTable = await prisma.table.update({
        where: { id },
        data: updateData,
      })
      emitAdminTablesInvalidations(getIO())
      return NextResponse.json({ table: updatedTable })
    } catch (prismaError: any) {
      // Check if it's a schema mismatch error
      if (prismaError.code === "P2009" || prismaError.message?.includes("Unknown field")) {
        console.error("Schema mismatch - maxCapacity field may not exist in database")
        console.error("Please run: npx prisma db push")
        return NextResponse.json(
          { 
            error: "خطا در به‌روزرسانی: فیلد maxCapacity در دیتابیس وجود ندارد. لطفا migration را اجرا کنید.",
            code: "SCHEMA_MISMATCH"
          },
          { status: 500 }
        )
      }
      throw prismaError
    }

  } catch (error: any) {
    console.error("Update table error:", error)
    console.error("Error details:", {
      message: error.message,
      code: error.code,
      meta: error.meta,
    })
    
    // Check for common Prisma errors
    if (error.code === "P2009" || error.message?.includes("Unknown field")) {
      return NextResponse.json(
        { 
          error: "خطا: فیلد maxCapacity در دیتابیس وجود ندارد. لطفا دستور 'npx prisma db push' را اجرا کنید.",
          code: "SCHEMA_MISMATCH"
        },
        { status: 500 }
      )
    }
    
    return NextResponse.json(
      { 
        error: error.message || "خطا در به‌روزرسانی میز",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    )
  }
}

// DELETE /api/tables/[id] - Delete table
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

    const table = await prisma.table.findUnique({
      where: { id },
      include: {
        reservations: {
          where: {
            status: {
              in: OCCUPYING_RESERVATION_STATUSES,
            },
          },
        },
      },
    })

    if (!table) {
      return NextResponse.json(
        { error: "میز یافت نشد" },
        { status: 404 }
      )
    }

    // Check if table has active reservations
    if (table.reservations.length > 0) {
      return NextResponse.json(
        {
          error:
            "این میز دارای رزرو فعال است و نمی‌تواند حذف شود",
        },
        { status: 400 }
      )
    }

    await prisma.table.delete({
      where: { id },
    })

    emitAdminTablesInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Delete table error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در حذف میز" },
      { status: 500 }
    )
  }
}
