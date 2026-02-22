import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminMenuInvalidations } from "@/lib/websocket/invalidation"

const createItemSchema = z.object({
  categoryId: z.string().min(1, "دسته الزامی است"),
  name: z.string().min(1, "نام الزامی است"),
  description: z.string().optional().nullable(),
  imageUrl: z
    .union([
      z.string().url(),
      z.string().refine((s) => s.startsWith("/"), "Invalid url"),
      z.literal(""),
    ])
    .optional()
    .nullable(),
  price: z.number().min(0),
  originalPrice: z.number().min(0).optional().nullable(),
  badge: z.string().optional().nullable(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
  kitchenStation: z.string().optional().nullable(),
  dietaryTags: z.array(z.string()).optional().nullable(),
})

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { searchParams } = new URL(request.url)
    const categoryId = searchParams.get("categoryId")
    const activeOnly = searchParams.get("activeOnly") === "true"
    const q = searchParams.get("q")

    const where: any = {}
    if (categoryId) where.categoryId = categoryId
    if (activeOnly) where.isActive = true
    if (q && q.trim()) {
      where.OR = [
        { name: { contains: q.trim(), mode: "insensitive" } },
        { description: { contains: q.trim(), mode: "insensitive" } },
      ]
    }

    const items = await prisma.menuItem.findMany({
      where,
      orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }],
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
      },
    })
    return NextResponse.json({ items })
  } catch (error: any) {
    console.error("[GET /api/admin/menu/items]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const parsed = createItemSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }
    const data = parsed.data
    const maxOrder = await prisma.menuItem.aggregate({
      where: { categoryId: data.categoryId },
      _max: { sortOrder: true },
    })
    const sortOrder = data.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1
    const item = await prisma.menuItem.create({
      data: {
        categoryId: data.categoryId,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        imageUrl: data.imageUrl && data.imageUrl !== "" ? data.imageUrl : null,
        price: data.price,
        originalPrice: data.originalPrice ?? null,
        badge: data.badge?.trim() || null,
        sortOrder,
        isActive: data.isActive ?? true,
        kitchenStation: data.kitchenStation?.trim() || null,
        dietaryTags: data.dietaryTags ?? null,
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
      },
    })
    emitAdminMenuInvalidations(getIO())
    return NextResponse.json({ item })
  } catch (error: any) {
    console.error("[POST /api/admin/menu/items]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
