import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(_request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const userId = (await params).id
    const customer = await prisma.customer.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, name: true, phone: true } },
        addresses: true,
        phones: true,
      },
    })
    if (!customer) return NextResponse.json({ customer: null }, { status: 200 })
    return NextResponse.json({ customer })
  } catch (e: unknown) {
    console.error("[GET /api/admin/clients/:id/customer]", e)
    return NextResponse.json({ error: (e as Error)?.message || "Server error" }, { status: 500 })
  }
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(_request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const userId = (await params).id
    const user = await prisma.user.findUnique({
      where: { id: userId, role: "client" },
      select: { id: true, name: true, phone: true },
    })
    if (!user) return NextResponse.json({ error: "Client not found" }, { status: 404 })
    const existing = await prisma.customer.findUnique({ where: { userId } })
    if (existing) {
      return NextResponse.json({
        customer: await prisma.customer.findUnique({
          where: { id: existing.id },
          include: { user: { select: { id: true, name: true, phone: true } }, addresses: true, phones: true },
        }),
      })
    }
    const customer = await prisma.customer.create({
      data: { name: user.name, userId: user.id },
      include: { user: { select: { id: true, name: true, phone: true } }, addresses: true, phones: true },
    })
    return NextResponse.json({ customer })
  } catch (e: unknown) {
    console.error("[POST /api/admin/clients/:id/customer]", e)
    return NextResponse.json({ error: (e as Error)?.message || "Server error" }, { status: 500 })
  }
}
