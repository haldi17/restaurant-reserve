import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { hashPassword } from "@/lib/auth/password"

function requireAdmin(request: NextRequest) {
  const token = getAuthToken(request)
  if (!token) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  const payload = verifyToken(token)
  if (!payload || payload.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      ),
    }
  }
  return { payload }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { id } = await params
    const body = await request.json()
    const { name, phone, password } = body

    const user = await prisma.user.findUnique({
      where: { id, role: "courier_admin" },
    })
    if (!user) {
      return NextResponse.json(
        { error: "مدیر پیک یافت نشد" },
        { status: 404 }
      )
    }

    const data: { name?: string | null; phone?: string; passwordHash?: string | null } = {}
    if (name !== undefined) data.name = name === "" ? null : String(name).trim()
    if (phone !== undefined) {
      const normalized = phone.trim().replace(/\s/g, "").replace(/\D/g, "")
      if (normalized.length !== 11 || !normalized.startsWith("09")) {
        return NextResponse.json(
          { error: "شماره موبایل باید 11 رقم و با 09 شروع شود" },
          { status: 400 }
        )
      }
      const existing = await prisma.user.findUnique({
        where: { phone: normalized },
      })
      if (existing && existing.id !== id) {
        return NextResponse.json(
          { error: "این شماره موبایل قبلاً استفاده شده است" },
          { status: 400 }
        )
      }
      data.phone = normalized
    }
    if (password !== undefined) {
      if (password === null || password === "") {
        data.passwordHash = null
      } else if (typeof password === "string" && password.length >= 6) {
        data.passwordHash = await hashPassword(password)
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
    })
    return NextResponse.json({ user: updated })
  } catch (error: unknown) {
    console.error("[PATCH /api/admin/courier-admins/:id]", error)
    return NextResponse.json(
      { error: (error as Error).message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { id } = await params

    const user = await prisma.user.findUnique({
      where: { id, role: "courier_admin" },
    })
    if (!user) {
      return NextResponse.json(
        { error: "مدیر پیک یافت نشد" },
        { status: 404 }
      )
    }

    await prisma.user.update({
      where: { id },
      data: { role: "client" },
    })
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error("[DELETE /api/admin/courier-admins/:id]", error)
    return NextResponse.json(
      { error: (error as Error).message || "خطای سرور" },
      { status: 500 }
    )
  }
}
