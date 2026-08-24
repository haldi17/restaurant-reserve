import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const updateSchema = z.object({
  name: z.string().optional().nullable(),
  userId: z.string().optional().nullable(),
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
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, phone: true } },
        addresses: true,
        phones: true,
      },
    })
    if (!customer) return NextResponse.json({ error: "مشتری یافت نشد" }, { status: 404 })
    return NextResponse.json({ customer })
  } catch (error: any) {
    console.error("[GET /api/admin/customers/:id]", error)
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
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    const data = parsed.data
    if (data.userId !== undefined && data.userId) {
      const existing = await prisma.customer.findFirst({
        where: { userId: data.userId, id: { not: id } },
      })
      if (existing) return NextResponse.json({ error: "این کاربر قبلاً به مشتری دیگری متصل است" }, { status: 400 })
    }
    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name?.trim() || null }),
        ...(data.userId !== undefined && { userId: data.userId?.trim() || null }),
      },
      include: {
        user: { select: { id: true, name: true, phone: true } },
        addresses: true,
        phones: true,
      },
    })
    return NextResponse.json({ customer })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "مشتری یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/customers/:id]", error)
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
    await prisma.customer.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error?.code === "P2025") return NextResponse.json({ error: "مشتری یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/customers/:id]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
