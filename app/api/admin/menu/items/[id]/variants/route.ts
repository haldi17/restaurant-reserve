import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitQueryInvalidation } from "@/lib/websocket/invalidation"

const createVariantSchema = z.object({
  name: z.string().min(1, "نام الزامی است"),
  priceModifier: z.number(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
})

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: menuItemId } = await params
    const variants = await prisma.menuItemVariant.findMany({
      where: { menuItemId },
      orderBy: { sortOrder: "asc" },
    })
    return NextResponse.json({ variants })
  } catch (error: any) {
    console.error("[GET /api/admin/menu/items/:id/variants]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: menuItemId } = await params
    const body = await request.json()
    const parsed = createVariantSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }
    const data = parsed.data
    const maxOrder = await prisma.menuItemVariant.aggregate({
      where: { menuItemId },
      _max: { sortOrder: true },
    })
    const sortOrder = data.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1
    const variant = await prisma.menuItemVariant.create({
      data: {
        menuItemId,
        name: data.name.trim(),
        priceModifier: data.priceModifier,
        sortOrder,
        isActive: data.isActive ?? true,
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
    console.error("[POST /api/admin/menu/items/:id/variants]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
