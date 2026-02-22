import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { PaymentFeature } from "@prisma/client"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPaymentMethodsInvalidations } from "@/lib/websocket/invalidation"

const updateSchema = z.object({
  name: z.string().min(1).optional(),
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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id } = await params
    const body = await request.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    const data = parsed.data

    if (data.name !== undefined) {
      const name = data.name.trim()
      const existing = await prisma.paymentMethod.findFirst({ where: { name, NOT: { id } } })
      if (existing) return NextResponse.json({ error: "این نام قبلاً استفاده شده" }, { status: 400 })
    }
    const type = data.type
    const paymentGatewayId = data.paymentGatewayId
    if (type === "online" && paymentGatewayId === undefined) {
      const current = await prisma.paymentMethod.findUnique({ where: { id }, select: { paymentGatewayId: true } })
      if (!current?.paymentGatewayId) {
        return NextResponse.json({ error: "برای روش آنلاین انتخاب درگاه الزامی است" }, { status: 400 })
      }
    }
    if (type === "online" && paymentGatewayId === null) {
      return NextResponse.json({ error: "برای روش آنلاین انتخاب درگاه الزامی است" }, { status: 400 })
    }

    const method = await prisma.paymentMethod.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.type !== undefined && { type: data.type }),
        ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.paymentGatewayId !== undefined && { paymentGatewayId: data.paymentGatewayId }),
      },
      include: {
        paymentGateway: true,
        features: { select: { feature: true, isActive: true } },
      },
    })

    if (data.enabledForReservation !== undefined || data.enabledForOrder !== undefined) {
      if (data.enabledForReservation !== undefined) {
        await prisma.paymentMethodFeature.upsert({
          where: {
            paymentMethodId_feature: { paymentMethodId: id, feature: PaymentFeature.reservation },
          },
          create: { paymentMethodId: id, feature: PaymentFeature.reservation, isActive: data.enabledForReservation },
          update: { isActive: data.enabledForReservation },
        })
      }
      if (data.enabledForOrder !== undefined) {
        await prisma.paymentMethodFeature.upsert({
          where: {
            paymentMethodId_feature: { paymentMethodId: id, feature: PaymentFeature.order },
          },
          create: { paymentMethodId: id, feature: PaymentFeature.order, isActive: data.enabledForOrder },
          update: { isActive: data.enabledForOrder },
        })
      }
    }

    const updated = await prisma.paymentMethod.findUnique({
      where: { id },
      include: {
        paymentGateway: true,
        features: { select: { feature: true, isActive: true } },
      },
    })
    emitAdminPaymentMethodsInvalidations(getIO())
    return NextResponse.json({ paymentMethod: updated ? mapMethodWithFeatures(updated) : method })
  } catch (error: unknown) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025")
      return NextResponse.json({ error: "روش پرداخت یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/payment-methods/:id]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id } = await params
    await prisma.paymentMethod.delete({ where: { id } })
    emitAdminPaymentMethodsInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025")
      return NextResponse.json({ error: "روش پرداخت یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/payment-methods/:id]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
