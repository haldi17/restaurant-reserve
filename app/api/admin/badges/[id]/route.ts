import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  sortOrder: z.number().int().optional(),
})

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
    if (data.name !== undefined) {
      const name = data.name.trim()
      const existing = await prisma.menuBadge.findFirst({ where: { name, NOT: { id } } })
      if (existing) return NextResponse.json({ error: "این نام قبلاً استفاده شده" }, { status: 400 })
    }
    const badge = await prisma.menuBadge.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
      },
    })
    return NextResponse.json({ badge })
  } catch (error: unknown) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025")
      return NextResponse.json({ error: "برچسب یافت نشد" }, { status: 404 })
    console.error("[PATCH /api/admin/badges/:id]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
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
    await prisma.menuBadge.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025")
      return NextResponse.json({ error: "برچسب یافت نشد" }, { status: 404 })
    console.error("[DELETE /api/admin/badges/:id]", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
