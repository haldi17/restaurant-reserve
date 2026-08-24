import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const addressSchema = z.object({
  label: z.string().optional().nullable(),
  address: z.string().min(1).optional(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  phone: z.string().optional().nullable(),
  isDefault: z.boolean().optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; addressId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: customerId, addressId } = await params
    const body = await request.json()
    const parsed = addressSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    const data = parsed.data

    if (data.isDefault === true) {
      await prisma.customerAddress.updateMany({
        where: { customerId },
        data: { isDefault: false },
      })
    }

    const address = await prisma.customerAddress.update({
      where: { id: addressId, customerId },
      data: {
        ...(data.label !== undefined && { label: data.label?.trim() || null }),
        ...(data.address !== undefined && { address: data.address.trim() }),
        ...(data.latitude !== undefined && { latitude: data.latitude }),
        ...(data.longitude !== undefined && { longitude: data.longitude }),
        ...(data.phone !== undefined && { phone: data.phone?.trim() || null }),
        ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      },
    })
    return NextResponse.json({ address })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "آدرس یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/customers/:id/addresses/:addressId]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; addressId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: customerId, addressId } = await params
    await prisma.customerAddress.delete({ where: { id: addressId, customerId } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "آدرس یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/customers/:id/addresses/:addressId]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
