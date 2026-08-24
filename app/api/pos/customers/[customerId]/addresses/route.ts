import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const addressSchema = z.object({
  address: z.string().min(1, "آدرس الزامی است"),
  label: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  isDefault: z.boolean().optional(),
})

/**
 * POST /api/pos/customers/[customerId]/addresses
 * Add a new address for a customer (POS delivery - client already in system).
 * Allowed: admin, pos.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ customerId: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "admin" && payload.role !== "pos")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { customerId } = await params
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true },
    })
    if (!customer) {
      return NextResponse.json({ error: "مشتری یافت نشد" }, { status: 404 })
    }

    const body = await request.json()
    const parsed = addressSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر", details: parsed.error.flatten() },
        { status: 400 }
      )
    }
    const { address, label, phone, latitude, longitude, isDefault } = parsed.data

    if (isDefault) {
      await prisma.customerAddress.updateMany({
        where: { customerId },
        data: { isDefault: false },
      })
    }

    const created = await prisma.customerAddress.create({
      data: {
        customerId,
        address: address.trim(),
        label: label?.trim() || null,
        phone: phone?.trim() || null,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        isDefault: isDefault ?? false,
      },
    })

    return NextResponse.json({
      address: {
        id: created.id,
        address: created.address,
        label: created.label,
        phone: created.phone,
        latitude: created.latitude,
        longitude: created.longitude,
        isDefault: created.isDefault,
      },
    })
  } catch (e: unknown) {
    console.error("[POST /api/pos/customers/:customerId/addresses]", e)
    return NextResponse.json(
      { error: (e as Error)?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
