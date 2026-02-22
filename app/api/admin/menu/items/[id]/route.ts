import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminMenuInvalidations } from "@/lib/websocket/invalidation"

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
    const item = await prisma.menuItem.update({
      where: { id },
      data: {
        ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.description !== undefined && { description: data.description?.trim() || null }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl && data.imageUrl !== "" ? data.imageUrl : null }),
        ...(data.price !== undefined && { price: data.price }),
        ...(data.originalPrice !== undefined && { originalPrice: data.originalPrice }),
        ...(data.badge !== undefined && { badge: data.badge?.trim() || null }),
        ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.kitchenStation !== undefined && { kitchenStation: data.kitchenStation?.trim() || null }),
        ...(data.dietaryTags !== undefined && { dietaryTags: data.dietaryTags }),
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
      },
    })
    emitAdminMenuInvalidations(getIO())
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
    emitAdminMenuInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "آیتم یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/menu/items/:id]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
