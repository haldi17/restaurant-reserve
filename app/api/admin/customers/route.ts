import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
const createSchema = z.object({ name: z.string().optional().nullable(), userId: z.string().optional().nullable() })
export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search")?.trim()
    const customers = await prisma.customer.findMany({
      where: search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { user: { phone: { contains: search, mode: "insensitive" } } }, { user: { name: { contains: search, mode: "insensitive" } } }] } : undefined,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, phone: true } }, addresses: true, phones: true },
    })
    return NextResponse.json({ customers })
  } catch (e: any) {
    console.error("[GET /api/admin/customers]", e)
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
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
    if (!parsed.success) return NextResponse.json({ error: "Invalid", details: parsed.error.flatten() }, { status: 400 })
    const { name, userId } = parsed.data
    if (userId) {
      const existing = await prisma.customer.findUnique({ where: { userId } })
      if (existing) return NextResponse.json({ error: "User already linked" }, { status: 400 })
    }
    const customer = await prisma.customer.create({
      data: { name: name?.trim() || null, userId: userId?.trim() || null },
      include: { user: { select: { id: true, name: true, phone: true } }, addresses: true, phones: true },
    })
    return NextResponse.json({ customer })
  } catch (e: any) {
    console.error("[POST /api/admin/customers]", e)
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
