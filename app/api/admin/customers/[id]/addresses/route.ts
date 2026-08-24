import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"
const addressSchema = z.object({
  label: z.string().optional().nullable(),
  address: z.string().min(1),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  phone: z.string().optional().nullable(),
  isDefault: z.boolean().optional(),
})
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const { id: customerId } = await params
    const addresses = await prisma.customerAddress.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" },
    })
    return NextResponse.json({ addresses })
  } catch (e: any) {
    console.error("[GET /api/admin/customers/:id/addresses]", e)
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const { id: customerId } = await params
    const body = await request.json()
    const parsed = addressSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "Invalid", details: parsed.error.flatten() }, { status: 400 })
    const data = parsed.data
    if (data.isDefault) {
      await prisma.customerAddress.updateMany({ where: { customerId }, data: { isDefault: false } })
    }
    const address = await prisma.customerAddress.create({
      data: {
        customerId,
        label: data.label?.trim() || null,
        address: data.address.trim(),
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        phone: data.phone?.trim() || null,
        isDefault: data.isDefault ?? false,
      },
    })
    return NextResponse.json({ address })
  } catch (e: any) {
    console.error("[POST /api/admin/customers/:id/addresses]", e)
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
