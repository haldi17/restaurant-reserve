import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPricingInvalidations } from "@/lib/websocket/invalidation"

const createPricingRuleSchema = z.object({
  sectionId: z.string().min(1),
  dayOfWeek: z.array(z.number().int().min(0).max(6)).optional(), // [0,1,2,3,4,5,6] for Sunday-Saturday
  specificDate: z.string().datetime().optional().nullable(), // ISO datetime string
  sans: z.string().optional().nullable(), // Time slot (e.g., "20:00", "21:00")
  minReservePerPerson: z.number().min(0),
  minOrderPerPerson: z.number().min(0),
  isActive: z.boolean().default(true),
})

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sectionId = searchParams.get("sectionId")
    const locationId = searchParams.get("locationId")

    const rules = await prisma.pricingRule.findMany({
      where: {
        ...(sectionId ? { sectionId } : {}),
        ...(locationId
          ? {
              section: {
                locationId,
              },
            }
          : {}),
      },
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
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json({ rules })
  } catch (error: any) {
    console.error("Get pricing rules error:", error)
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
    const validationResult = createPricingRuleSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر", details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const { sectionId, dayOfWeek, specificDate, sans, minReservePerPerson, minOrderPerPerson, isActive } =
      validationResult.data

    // Validate that section exists
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    // Validate: either dayOfWeek or specificDate should be provided (or both, but specificDate takes priority)
    if (!dayOfWeek && !specificDate && dayOfWeek !== undefined) {
      return NextResponse.json(
        { error: "باید حداقل یکی از روز هفته یا تاریخ خاص مشخص شود" },
        { status: 400 }
      )
    }

    // Convert specificDate string to Date if provided
    const specificDateObj = specificDate ? new Date(specificDate) : null

    const rule = await prisma.pricingRule.create({
      data: {
        sectionId,
        dayOfWeek: dayOfWeek || [],
        specificDate: specificDateObj,
        sans: sans || null,
        minReservePerPerson,
        minOrderPerPerson,
        isActive: isActive ?? true,
      },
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
    console.error("Create pricing rule error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
