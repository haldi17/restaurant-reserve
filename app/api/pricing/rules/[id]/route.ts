import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPricingInvalidations } from "@/lib/websocket/invalidation"

const updatePricingRuleSchema = z.object({
  sectionId: z.string().min(1).optional(),
  dayOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  specificDate: z.string().datetime().optional().nullable(),
  sans: z.string().optional().nullable(),
  minReservePerPerson: z.number().min(0).optional(),
  minOrderPerPerson: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = params instanceof Promise ? await params : params
    const { id } = resolvedParams
    
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const validationResult = updatePricingRuleSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر", details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const updateData: any = {}
    
    if (validationResult.data.sectionId !== undefined) {
      updateData.sectionId = validationResult.data.sectionId
    }
    if (validationResult.data.dayOfWeek !== undefined) {
      updateData.dayOfWeek = validationResult.data.dayOfWeek
    }
    if (validationResult.data.specificDate !== undefined) {
      updateData.specificDate = validationResult.data.specificDate 
        ? new Date(validationResult.data.specificDate) 
        : null
    }
    if (validationResult.data.sans !== undefined) {
      updateData.sans = validationResult.data.sans || null
    }
    if (validationResult.data.minReservePerPerson !== undefined) {
      updateData.minReservePerPerson = validationResult.data.minReservePerPerson
    }
    if (validationResult.data.minOrderPerPerson !== undefined) {
      updateData.minOrderPerPerson = validationResult.data.minOrderPerPerson
    }
    if (validationResult.data.isActive !== undefined) {
      updateData.isActive = validationResult.data.isActive
    }

    const rule = await prisma.pricingRule.update({
      where: { id },
      data: updateData,
      include: {
        section: {
          include: {
            location: {
              select: {
                id: true,
                name: true,
                type: true,
              },
            },
          },
        },
      },
    })

    emitAdminPricingInvalidations(getIO())
    return NextResponse.json({ rule })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "قاعده قیمت‌گذاری یافت نشد" },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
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

    // Check if pricing rule has reservations
    const reservationCount = await prisma.reservation.count({
      where: { pricingRuleId: id },
    })

    if (reservationCount > 0) {
      return NextResponse.json(
        { error: "نمی‌توان قاعده دارای رزرو را حذف کرد" },
        { status: 400 }
      )
    }

    await prisma.pricingRule.delete({
      where: { id },
    })

    emitAdminPricingInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "قاعده قیمت‌گذاری یافت نشد" },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
