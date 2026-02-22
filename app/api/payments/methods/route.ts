import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { PaymentFeature } from "@prisma/client"

/**
 * GET /api/payments/methods?feature=reservation|order
 * Returns payment methods enabled for the given feature (and active gateway for online).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const featureParam = searchParams.get("feature")
    const feature = featureParam === "reservation" ? PaymentFeature.reservation : featureParam === "order" ? PaymentFeature.order : null
    if (!feature) {
      return NextResponse.json({ error: "پارامتر feature باید reservation یا order باشد" }, { status: 400 })
    }

    const methods = await prisma.paymentMethod.findMany({
      where: {
        isActive: true,
        features: {
          some: { feature, isActive: true },
        },
        OR: [
          { type: { not: "online" } },
          {
            type: "online",
            paymentGateway: { isActive: true },
          },
        ],
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        paymentGateway: { select: { slug: true, name: true } },
      },
    })

    const result = methods.map((m) => ({
      id: m.id,
      name: m.name,
      type: m.type,
      gatewaySlug: m.paymentGateway?.slug ?? null,
      gatewayName: m.paymentGateway?.name ?? null,
    }))

    return NextResponse.json({ methods: result })
  } catch (error: unknown) {
    console.error("[GET /api/payments/methods]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
