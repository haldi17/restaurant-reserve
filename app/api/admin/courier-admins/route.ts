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

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const users = await prisma.user.findMany({
      where: { role: "courier_admin" },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ users })
  } catch (error: unknown) {
    console.error("[GET /api/admin/courier-admins]", error)
    return NextResponse.json(
      { error: (error as Error).message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const body = await request.json()
    const { phone, name, password } = body

    if (!phone || typeof phone !== "string" || !phone.trim()) {
      return NextResponse.json(
        { error: "شماره موبایل الزامی است" },
        { status: 400 }
      )
    }

    const normalizedPhone = phone.trim().replace(/\s/g, "").replace(/\D/g, "")
    if (normalizedPhone.length !== 11 || !normalizedPhone.startsWith("09")) {
      return NextResponse.json(
        { error: "شماره موبایل باید 11 رقم و با 09 شروع شود" },
        { status: 400 }
      )
    }

    const passwordHash =
      password && typeof password === "string" && password.trim().length >= 6
        ? await hashPassword(password.trim())
        : null

    if (!passwordHash) {
      return NextResponse.json(
        { error: "رمز عبور الزامی است و باید حداقل 6 کاراکتر باشد" },
        { status: 400 }
      )
    }

    const existing = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
    })
    if (existing) {
      if (existing.role === "courier_admin") {
        return NextResponse.json(
          { error: "این شماره قبلاً به عنوان مدیر پیک ثبت شده است" },
          { status: 400 }
        )
      }
      const user = await prisma.user.update({
        where: { id: existing.id },
        data: {
          role: "courier_admin",
          name: name != null && name !== "" ? String(name).trim() : existing.name,
          passwordHash,
        },
      })
      return NextResponse.json({ user })
    }

    const user = await prisma.user.create({
      data: {
        phone: normalizedPhone,
        name: name != null && name !== "" ? String(name).trim() : null,
        role: "courier_admin",
        passwordHash,
      },
    })
    return NextResponse.json({ user })
  } catch (error: unknown) {
    console.error("[POST /api/admin/courier-admins]", error)
    return NextResponse.json(
      { error: (error as Error).message || "خطای سرور" },
      { status: 500 }
    )
  }
}
