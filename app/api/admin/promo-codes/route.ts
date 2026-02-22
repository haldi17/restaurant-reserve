import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPromoCodesInvalidations } from "@/lib/websocket/invalidation"

const createPromoSchema = z.object({
  code: z.string().min(1).max(64),
  type: z.enum(["percent", "fixed"]),
  value: z.number().min(0),
  minOrderAmount: z.number().min(0).optional().nullable(),
  validFrom: z.string().datetime().optional().nullable(),
  validTo: z.string().datetime().optional().nullable(),
  sectionId: z.string().optional().nullable(),
  eventId: z.string().optional().nullable(),
  sans: z.string().optional().nullable(),
  usageLimit: z.number().int().min(0).optional().nullable(),
  firstBookingOnly: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const list = await prisma.promoCode.findMany({
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ promoCodes: list })
  } catch (error: any) {
    console.error("Promo codes list error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const parsed = createPromoSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })

    const data = parsed.data
    const existing = await prisma.promoCode.findFirst({
      where: { code: { equals: data.code.trim(), mode: "insensitive" } },
    })
    if (existing) return NextResponse.json({ error: "این کد قبلاً ثبت شده است" }, { status: 400 })

    const promo = await prisma.promoCode.create({
      data: {
        code: data.code.trim(),
        type: data.type,
        value: data.value,
        minOrderAmount: data.minOrderAmount ?? null,
        validFrom: data.validFrom ? new Date(data.validFrom) : null,
        validTo: data.validTo ? new Date(data.validTo) : null,
        sectionId: data.sectionId ?? null,
        eventId: data.eventId ?? null,
        sans: data.sans ?? null,
        usageLimit: data.usageLimit ?? null,
        firstBookingOnly: data.firstBookingOnly ?? false,
        isActive: data.isActive ?? true,
      },
    })
    emitAdminPromoCodesInvalidations(getIO())
    return NextResponse.json({ promoCode: promo })
  } catch (error: any) {
    console.error("Promo code create error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}
