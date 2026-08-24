import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { resolveTimeSlots, resolveTimeSlotsWithAvailability } from "@/lib/time-slots/resolver"
import { dayBounds } from "@/lib/reservations/occupancy"
import { DEFAULT_VENUE_TIME_ZONE } from "@/lib/dates"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminTimeSlotsInvalidations } from "@/lib/websocket/invalidation"

const createTimeSlotSchema = z.object({
  locationId: z.string().optional().nullable(),
  sectionId: z.string().optional().nullable(),
  date: z.string().datetime().optional().nullable(),
  sans: z.string().min(1),
  isActive: z.boolean().optional().default(true),
})

const updateTimeSlotSchema = z.object({
  locationId: z.string().optional().nullable(),
  sectionId: z.string().optional().nullable(),
  date: z.string().datetime().optional().nullable(),
  sans: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
})

// GET - Fetch available time slots
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const dateParam = searchParams.get("date")
    const locationId = searchParams.get("locationId") || undefined
    const sectionId = searchParams.get("sectionId") || undefined

    // If admin request, return all time slots with filters
    const token = getAuthToken(request)
    const isAdmin = token ? verifyToken(token)?.role === "admin" : false

    if (isAdmin) {
      // If date and locationId are provided, return resolved slots with availability (respects closures)
      // This generates slots from opening hours and includes database slots
      if (dateParam && locationId) {
        const date = new Date(dateParam)
        const timeSlotsWithAvailability = await resolveTimeSlotsWithAvailability({
          date,
          locationId,
          sectionId,
        })
        
        return NextResponse.json({ 
          timeSlots: timeSlotsWithAvailability.map(s => s.sans),
          timeSlotsWithAvailability 
        })
      }
      
      // Otherwise, return database time slots with filters (for admin time-slots page)
      const whereClause: any = {}
      
      // Location filter
      if (locationId) {
        whereClause.locationId = locationId
      }
      
      // Section filter
      if (sectionId) {
        whereClause.sectionId = sectionId
      }
      
      // Date filter
      if (dateParam) {
        let timeZone = DEFAULT_VENUE_TIME_ZONE
        if (locationId) {
          const location = await prisma.location.findUnique({
            where: { id: locationId },
            select: { timeZone: true },
          })
          if (location?.timeZone) timeZone = location.timeZone
        }
        const { startOfDay, endOfDay } = dayBounds(dateParam, timeZone)

        whereClause.date = {
          gte: startOfDay,
          lte: endOfDay,
        }
      } else if (dateParam === "") {
        // Explicitly filter for null dates (default slots)
        whereClause.date = null
      }
      // If dateParam is undefined/null, don't filter by date (show all)

      const timeSlots = await prisma.timeSlot.findMany({
        where: whereClause,
        include: {
          location: {
            select: { id: true, name: true },
          },
          section: {
            select: { id: true, name: true },
          },
        },
        orderBy: [
          { date: { sort: "asc", nulls: "last" } },
          { sans: "asc" },
        ],
      })

      return NextResponse.json({ timeSlots })
    }

    // Public request - resolve available time slots with availability info
    if (!dateParam) {
      return NextResponse.json(
        { error: "تاریخ الزامی است" },
        { status: 400 }
      )
    }

    const date = new Date(dateParam)
    const timeSlotsWithAvailability = await resolveTimeSlotsWithAvailability({
      date,
      locationId,
      sectionId,
    })

    // Return both formats for backward compatibility
    return NextResponse.json({ 
      timeSlots: timeSlotsWithAvailability.map(s => s.sans),
      timeSlotsWithAvailability 
    })
  } catch (error: any) {
    console.error("Get time slots error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

// POST - Create time slot (admin only)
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
    const validationResult = createTimeSlotSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { locationId, sectionId, date, sans, isActive } = validationResult.data

    // Validate section belongs to location if both provided
    if (sectionId && locationId) {
      const section = await prisma.section.findUnique({
        where: { id: sectionId },
      })
      if (!section || section.locationId !== locationId) {
        return NextResponse.json(
          { error: "بخش متعلق به این مکان نیست" },
          { status: 400 }
        )
      }
    }

    const timeSlot = await prisma.timeSlot.create({
      data: {
        locationId: locationId || null,
        sectionId: sectionId || null,
        date: date ? new Date(date) : null,
        sans,
        isActive: isActive ?? true,
      },
      include: {
        location: {
          select: { id: true, name: true },
        },
        section: {
          select: { id: true, name: true },
        },
      },
    })

    emitAdminTimeSlotsInvalidations(getIO())
    return NextResponse.json({ timeSlot })
  } catch (error: any) {
    console.error("Create time slot error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در ایجاد سانس" },
      { status: 500 }
    )
  }
}

// PATCH - Update time slot (admin only)
export async function PATCH(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json(
        { error: "شناسه سانس الزامی است" },
        { status: 400 }
      )
    }

    const body = await request.json()
    const validationResult = updateTimeSlotSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const updateData: any = {}
    if (validationResult.data.locationId !== undefined) {
      updateData.locationId = validationResult.data.locationId || null
    }
    if (validationResult.data.sectionId !== undefined) {
      updateData.sectionId = validationResult.data.sectionId || null
    }
    if (validationResult.data.date !== undefined) {
      updateData.date = validationResult.data.date ? new Date(validationResult.data.date) : null
    }
    if (validationResult.data.sans !== undefined) {
      updateData.sans = validationResult.data.sans
    }
    if (validationResult.data.isActive !== undefined) {
      updateData.isActive = validationResult.data.isActive
    }

    const timeSlot = await prisma.timeSlot.update({
      where: { id },
      data: updateData,
      include: {
        location: {
          select: { id: true, name: true },
        },
        section: {
          select: { id: true, name: true },
        },
      },
    })

    emitAdminTimeSlotsInvalidations(getIO())
    return NextResponse.json({ timeSlot })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "سانس یافت نشد" },
        { status: 404 }
      )
    }
    console.error("Update time slot error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در به‌روزرسانی سانس" },
      { status: 500 }
    )
  }
}

// DELETE - Delete time slot (admin only)
export async function DELETE(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json(
        { error: "شناسه سانس الزامی است" },
        { status: 400 }
      )
    }

    await prisma.timeSlot.delete({
      where: { id },
    })

    emitAdminTimeSlotsInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "سانس یافت نشد" },
        { status: 404 }
      )
    }
    console.error("Delete time slot error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در حذف سانس" },
      { status: 500 }
    )
  }
}
