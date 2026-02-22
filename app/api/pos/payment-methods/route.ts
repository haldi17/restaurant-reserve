import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { PaymentFeature } from "@prisma/client"

/** Returns payment methods enabled for feature "order" (POS). */
export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    const isAdmin = payload?.role === "admin"
    const isPos = payload?.role === "pos"
    if (!payload || (!isAdmin && !isPos)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const orderWhere = {
      isActive: true,
      features: {
        some: { feature: PaymentFeature.order, isActive: true },
      },
      OR: [
        { type: { not: "online" } },
        { type: "online", paymentGateway: { isActive: true } },
      ],
    } as const

    let paymentMethods = await prisma.paymentMethod.findMany({
      where: orderWhere,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    })

    if (paymentMethods.length === 0) {
      paymentMethods = await prisma.paymentMethod.findMany({
        where: {
          isActive: true,
          OR: [
            { type: { not: "online" } },
            { type: "online", paymentGateway: { isActive: true } },
          ],
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      })
    }

    return NextResponse.json({ paymentMethods })
  } catch (error: unknown) {
    console.error("[GET /api/pos/payment-methods]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
