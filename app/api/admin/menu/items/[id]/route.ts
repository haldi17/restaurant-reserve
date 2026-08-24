import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitQueryInvalidation } from "@/lib/websocket/invalidation"

const updateItemSchema = z.object({
  categoryId: z.string().optional(),
  name: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  imageUrl: z
    .union([
      z.string().url(),
      z.string().refine((s) => s.startsWith("/"), "Invalid url"),
      z.literal(""),
    ])
    .optional()
    .nullable(),
  price: z.number().min(0).optional(),
  originalPrice: z.number().min(0).optional().nullable(),
  badge: z.string().optional().nullable(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
  kitchenStation: z.string().optional().nullable(),
  dietaryTags: z.array(z.string()).optional().nullable(),
  priceOverrides: z.record(z.string(), z.number().min(0)).optional(), // { priceListId: price }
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

    const { id } = await params
    const item = await prisma.menuItem.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
        prices: { include: { priceList: { select: { id: true, name: true } } } },
      },
    })
    if (!item) return NextResponse.json({ error: "آیتم یافت نشد" }, { status: 404 })
    return NextResponse.json({ item })
  } catch (error: any) {
    console.error("[GET /api/admin/menu/items/:id]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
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
    const parsed = updateItemSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    const data = parsed.data
    const { priceOverrides, ...updateData } = data

    const item = await prisma.menuItem.update({
      where: { id },
      data: {
        ...(updateData.categoryId !== undefined && { categoryId: updateData.categoryId }),
        ...(updateData.name !== undefined && { name: updateData.name.trim() }),
        ...(updateData.description !== undefined && { description: updateData.description?.trim() || null }),
        ...(updateData.imageUrl !== undefined && { imageUrl: updateData.imageUrl && updateData.imageUrl !== "" ? updateData.imageUrl : null }),
        ...(updateData.price !== undefined && { price: updateData.price }),
        ...(updateData.originalPrice !== undefined && { originalPrice: updateData.originalPrice }),
        ...(updateData.badge !== undefined && { badge: updateData.badge?.trim() || null }),
        ...(updateData.sortOrder !== undefined && { sortOrder: updateData.sortOrder }),
        ...(updateData.isActive !== undefined && { isActive: updateData.isActive }),
        ...(updateData.kitchenStation !== undefined && { kitchenStation: updateData.kitchenStation?.trim() || null }),
        ...(updateData.dietaryTags !== undefined && { dietaryTags: updateData.dietaryTags }),
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
        prices: { include: { priceList: { select: { id: true, name: true } } } },
      },
    })

    if (priceOverrides !== undefined && typeof priceOverrides === "object") {
      const keepIds = Object.keys(priceOverrides)
      await prisma.menuItemPrice.deleteMany({
        where: {
          menuItemId: id,
          ...(keepIds.length > 0
            ? { priceListId: { notIn: keepIds } }
            : {}),
        },
      })
      for (const [priceListId, price] of Object.entries(priceOverrides)) {
        await prisma.menuItemPrice.upsert({
          where: {
            menuItemId_priceListId: { menuItemId: id, priceListId },
          },
          create: { menuItemId: id, priceListId, price },
          update: { price },
        })
      }
    }

    const io = getIO()
    emitQueryInvalidation(io, ["admin"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "categories"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "items"])
    emitQueryInvalidation(io, ["pos", "staff"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["broadcast"], ["menu"], { broadcast: true })
    return NextResponse.json({ item })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "آیتم یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/menu/items/:id]", error)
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
    await prisma.menuItem.delete({ where: { id } })
    const io = getIO()
    emitQueryInvalidation(io, ["admin"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "categories"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "items"])
    emitQueryInvalidation(io, ["pos", "staff"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["broadcast"], ["menu"], { broadcast: true })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "آیتم یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/menu/items/:id]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
