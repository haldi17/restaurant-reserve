import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const phoneSchema = z.object({
  phone: z.string().min(1).optional(),
  label: z.string().optional().nullable(),
  isDefault: z.boolean().optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; phoneId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: customerId, phoneId } = await params
    const body = await request.json()
    const parsed = phoneSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    const data = parsed.data

    if (data.isDefault === true) {
      await prisma.customerPhone.updateMany({
        where: { customerId },
        data: { isDefault: false },
      })
    }

    const phone = await prisma.customerPhone.update({
      where: { id: phoneId, customerId },
      data: {
        ...(data.phone !== undefined && { phone: data.phone.trim() }),
        ...(data.label !== undefined && { label: data.label?.trim() || null }),
        ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      },
    })
    return NextResponse.json({ phone })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "شماره یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/customers/:id/phones/:phoneId]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; phoneId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: customerId, phoneId } = await params
    await prisma.customerPhone.delete({ where: { id: phoneId, customerId } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "شماره یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/customers/:id/phones/:phoneId]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
