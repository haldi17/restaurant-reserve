import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitQueryInvalidation } from "@/lib/websocket/invalidation"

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
  priceOverrides: z.record(z.string(), z.number().min(0)).optional(),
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
        prices: { include: { priceList: { select: { id: true, name: true } } } },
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
    const { priceOverrides, ...itemData } = data
    const maxOrder = await prisma.menuItem.aggregate({
      where: { categoryId: itemData.categoryId },
      _max: { sortOrder: true },
    })
    const sortOrder = itemData.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1
    const item = await prisma.menuItem.create({
      data: {
        categoryId: itemData.categoryId,
        name: itemData.name.trim(),
        description: itemData.description?.trim() || null,
        imageUrl: itemData.imageUrl && itemData.imageUrl !== "" ? itemData.imageUrl : null,
        price: itemData.price,
        originalPrice: itemData.originalPrice ?? null,
        badge: itemData.badge?.trim() || null,
        sortOrder,
        isActive: itemData.isActive ?? true,
        kitchenStation: itemData.kitchenStation?.trim() || null,
        dietaryTags: itemData.dietaryTags ?? null,
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
        prices: { include: { priceList: { select: { id: true, name: true } } } },
      },
    })

    if (priceOverrides && typeof priceOverrides === "object") {
      for (const [priceListId, price] of Object.entries(priceOverrides)) {
        await prisma.menuItemPrice.upsert({
          where: {
            menuItemId_priceListId: { menuItemId: item.id, priceListId },
          },
          create: { menuItemId: item.id, priceListId, price },
          update: { price },
        })
      }
    }

    const itemWithPrices = await prisma.menuItem.findUnique({
      where: { id: item.id },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
        prices: { include: { priceList: { select: { id: true, name: true } } } },
      },
    })

    const io = getIO()
    emitQueryInvalidation(io, ["admin"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "categories"])
    emitQueryInvalidation(io, ["admin"], ["admin", "menu", "items"])
    emitQueryInvalidation(io, ["pos", "staff"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["broadcast"], ["menu"], { broadcast: true })
    return NextResponse.json({ item: itemWithPrices ?? item })
  } catch (error: any) {
    console.error("[POST /api/admin/menu/items]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
