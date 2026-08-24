import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

/**
 * GET /api/pos/client-by-phone?phone=09...
 * Returns client (user) and customer profile with addresses for POS delivery orders.
 * Allowed: admin, pos.
 */
export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "admin" && payload.role !== "pos")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const phone = request.nextUrl.searchParams.get("phone")?.trim().replace(/\s/g, "")
    if (!phone || !/^09\d{9}$/.test(phone)) {
      return NextResponse.json({ error: "شماره موبایل معتبر وارد کنید" }, { status: 400 })
    }

    const user = await prisma.user.findFirst({
      where: { phone, role: "client" },
      select: { id: true, name: true, phone: true, imageUrl: true, gender: true, createdAt: true },
    })
    if (!user) {
      return NextResponse.json({ error: "مشتری با این شماره در سیستم ثبت نشده است", found: false }, { status: 404 })
    }

    let customer = await prisma.customer.findUnique({
      where: { userId: user.id },
      include: {
        addresses: { orderBy: { createdAt: "asc" } },
        phones: { orderBy: { createdAt: "asc" } },
      },
    })
    if (!customer) {
      customer = await prisma.customer.create({
        data: { name: user.name, userId: user.id },
        include: {
          addresses: true,
          phones: true,
        },
      })
    }

    return NextResponse.json({
      found: true,
      client: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        imageUrl: user.imageUrl,
        gender: user.gender,
        createdAt: user.createdAt,
      },
      customer: {
        id: customer.id,
        name: customer.name,
        userId: customer.userId,
      },
      phones: customer.phones.map((p) => ({
        id: p.id,
        phone: p.phone,
        label: p.label,
        isDefault: p.isDefault,
      })),
      addresses: customer.addresses.map((a) => ({
        id: a.id,
        address: a.address,
        label: a.label,
        phone: a.phone,
        isDefault: a.isDefault,
      })),
    })
  } catch (e: unknown) {
    console.error("[GET /api/pos/client-by-phone]", e)
    return NextResponse.json(
      { error: (e as Error)?.message || "Server error" },
      { status: 500 }
    )
  }
}
