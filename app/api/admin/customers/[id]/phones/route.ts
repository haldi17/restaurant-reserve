import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const phoneSchema = z.object({
  phone: z.string().min(1, "شماره الزامی است"),
  label: z.string().optional().nullable(),
  isDefault: z.boolean().optional(),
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

    const { id: customerId } = await params
    const phones = await prisma.customerPhone.findMany({
      where: { customerId },
      orderBy: { createdAt: "asc" },
    })
    return NextResponse.json({ phones })
  } catch (error: any) {
    console.error("[GET /api/admin/customers/:id/phones]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: customerId } = await params
    const body = await request.json()
    const parsed = phoneSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر", details: parsed.error.flatten() }, { status: 400 })
    }
    const data = parsed.data

    if (data.isDefault) {
      await prisma.customerPhone.updateMany({
        where: { customerId },
        data: { isDefault: false },
      })
    }

    const phone = await prisma.customerPhone.create({
      data: {
        customerId,
        phone: data.phone.trim(),
        label: data.label?.trim() || null,
        isDefault: data.isDefault ?? false,
      },
    })
    return NextResponse.json({ phone })
  } catch (error: any) {
    console.error("[POST /api/admin/customers/:id/phones]", error)
    return NextResponse.json({ error: error?.message || "خطای سرور" }, { status: 500 })
  }
}
