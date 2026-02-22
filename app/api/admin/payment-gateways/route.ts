import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPaymentMethodsInvalidations } from "@/lib/websocket/invalidation"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const gateways = await prisma.paymentGateway.findMany({
      orderBy: { slug: "asc" },
    })
    return NextResponse.json({ gateways })
  } catch (error: unknown) {
    console.error("[GET /api/admin/payment-gateways]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
})

export async function PATCH(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }

    const gateway = await prisma.paymentGateway.update({
      where: { id: parsed.data.id },
      data: { isActive: parsed.data.isActive },
    })
    emitAdminPaymentMethodsInvalidations(getIO())
    return NextResponse.json({ gateway })
  } catch (error: unknown) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "درگاه یافت نشد" }, { status: 404 })
    }
    console.error("[PATCH /api/admin/payment-gateways]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
