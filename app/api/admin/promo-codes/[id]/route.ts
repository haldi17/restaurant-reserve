import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitAdminPromoCodesInvalidations } from "@/lib/websocket/invalidation"

type Params = Promise<{ id: string }>

export async function PATCH(request: NextRequest, { params }: { params: Params }) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id } = await params
    const body = await request.json()
    const updateData: Record<string, unknown> = {}
    if (typeof body.isActive === "boolean") updateData.isActive = body.isActive
    if (typeof body.validFrom === "string") updateData.validFrom = body.validFrom ? new Date(body.validFrom) : null
    if (typeof body.validTo === "string") updateData.validTo = body.validTo ? new Date(body.validTo) : null
    if (typeof body.usageLimit === "number") updateData.usageLimit = body.usageLimit

    const promo = await prisma.promoCode.update({
      where: { id },
      data: updateData,
    })
    emitAdminPromoCodesInvalidations(getIO())
    return NextResponse.json({ promoCode: promo })
  } catch (error: any) {
    console.error("Promo code update error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Params }) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id } = await params
    await prisma.promoCode.delete({ where: { id } })
    emitAdminPromoCodesInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Promo code delete error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}
