import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitQueryInvalidation } from "@/lib/websocket/invalidation"

const createSchema = z.object({
  name: z.string().min(1, "نام الزامی است"),
  isDefault: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    const allowed = payload?.role === "admin" || payload?.role === "pos" || payload?.role === "staff"
    if (!payload || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const lists = await prisma.priceList.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    })
    return NextResponse.json({ priceLists: lists })
  } catch (error: any) {
    console.error("[GET /api/admin/price-lists]", error)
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
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }
    const { name, isDefault, sortOrder } = parsed.data

    if (isDefault === true) {
      await prisma.priceList.updateMany({ data: { isDefault: false } })
    }

    const priceList = await prisma.priceList.create({
      data: {
        name: name.trim(),
        isDefault: isDefault ?? false,
        sortOrder: sortOrder ?? 0,
      },
    })
    const io = getIO()
    emitQueryInvalidation(io, ["admin"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["pos", "staff"], ["admin", "price-lists"])
    emitQueryInvalidation(io, ["broadcast"], ["menu"], { broadcast: true })
    return NextResponse.json({ priceList })
  } catch (error: any) {
    console.error("[POST /api/admin/price-lists]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
