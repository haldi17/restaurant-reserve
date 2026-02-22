import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { PaymentFeature } from "@prisma/client"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPaymentMethodsInvalidations } from "@/lib/websocket/invalidation"

const createSchema = z.object({
  name: z.string().min(1, "نام الزامی است"),
  type: z.enum(["cash", "pos_card", "online"]).optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
  paymentGatewayId: z.string().nullable().optional(),
  enabledForReservation: z.boolean().optional(),
  enabledForOrder: z.boolean().optional(),
})

function mapMethodWithFeatures(m: {
  id: string
  name: string
  type: string
  sortOrder: number
  isActive: boolean
  paymentGatewayId: string | null
  paymentGateway: { id: string; slug: string; name: string; isActive: boolean } | null
  features: { feature: string; isActive: boolean }[]
}) {
  const enabledForReservation = m.features.find((f) => f.feature === "reservation")?.isActive ?? false
  const enabledForOrder = m.features.find((f) => f.feature === "order")?.isActive ?? false
  return {
    id: m.id,
    name: m.name,
    type: m.type,
    sortOrder: m.sortOrder,
    isActive: m.isActive,
    paymentGatewayId: m.paymentGatewayId,
    paymentGateway: m.paymentGateway,
    enabledForReservation,
    enabledForOrder,
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const paymentMethods = await prisma.paymentMethod.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        paymentGateway: true,
        features: { select: { feature: true, isActive: true } },
      },
    })
    const mapped = paymentMethods.map(mapMethodWithFeatures)
    return NextResponse.json({ paymentMethods: mapped })
  } catch (error: unknown) {
    console.error("[GET /api/admin/payment-methods]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }
    const name = parsed.data.name.trim()
    const type = (parsed.data.type as "cash" | "pos_card" | "online") ?? "cash"
    const paymentGatewayId = parsed.data.paymentGatewayId ?? null
    if (type === "online" && !paymentGatewayId) {
      return NextResponse.json({ error: "برای روش آنلاین انتخاب درگاه الزامی است" }, { status: 400 })
    }
    const existing = await prisma.paymentMethod.findUnique({ where: { name } })
    if (existing) return NextResponse.json({ error: "این روش پرداخت قبلاً ثبت شده" }, { status: 400 })
    const maxOrder = await prisma.paymentMethod.aggregate({ _max: { sortOrder: true } })
    const sortOrder = parsed.data.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1

    const method = await prisma.paymentMethod.create({
      data: {
        name,
        type,
        sortOrder,
        isActive: parsed.data.isActive ?? true,
        paymentGatewayId,
        features: {
          create: [
            { feature: PaymentFeature.reservation, isActive: parsed.data.enabledForReservation ?? false },
            { feature: PaymentFeature.order, isActive: parsed.data.enabledForOrder ?? false },
          ],
        },
      },
      include: {
        paymentGateway: true,
        features: { select: { feature: true, isActive: true } },
      },
    })
    emitAdminPaymentMethodsInvalidations(getIO())
    return NextResponse.json({ paymentMethod: mapMethodWithFeatures(method) })
  } catch (error: unknown) {
    console.error("[POST /api/admin/payment-methods]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
