import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitQueryInvalidation } from "@/lib/websocket/invalidation"

const updateVariantSchema = z.object({
  name: z.string().min(1).optional(),
  priceModifier: z.number().optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
})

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
    const parsed = updateVariantSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    const data = parsed.data
    const variant = await prisma.menuItemVariant.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.priceModifier !== undefined && { priceModifier: data.priceModifier }),
        ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
    })
    const io = getIO()
    emitQueryInvalidation(io, ["admin"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "categories"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "items"])
    emitQueryInvalidation(io, ["pos", "staff"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["broadcast"], ["menu"], { broadcast: true })
    return NextResponse.json({ variant })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "گونه یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/menu/variants/:id]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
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
    await prisma.menuItemVariant.delete({ where: { id } })
    const io = getIO()
    emitQueryInvalidation(io, ["admin"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "categories"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "items"])
    emitQueryInvalidation(io, ["pos", "staff"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["broadcast"], ["menu"], { broadcast: true })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "گونه یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/menu/variants/:id]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
