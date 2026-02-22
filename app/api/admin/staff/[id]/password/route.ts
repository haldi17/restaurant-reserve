import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { hashPassword } from "@/lib/auth/password"
import { z } from "zod"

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

const setPasswordSchema = z.object({
  password: z.string().min(6, "رمز عبور باید حداقل 6 کاراکتر باشد"),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { id } = await params
    const body = await request.json()
    const validationResult = setPasswordSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: validationResult.error.errors[0]?.message || "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { password } = validationResult.data

    const user = await prisma.user.findUnique({
      where: { id, role: { in: ["staff", "pos", "kitchen"] } },
    })
    if (!user) {
      return NextResponse.json(
        { error: "کارمند یافت نشد" },
        { status: 404 }
      )
    }

    // Hash password
    const passwordHash = await hashPassword(password)

    // Update user
    const updated = await prisma.user.update({
      where: { id },
      data: { passwordHash },
    })

    return NextResponse.json({
      success: true,
      message: "رمز عبور با موفقیت تنظیم شد",
    })
  } catch (error: any) {
    console.error("Set password error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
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
      where: { id, role: { in: ["staff", "pos", "kitchen"] } },
    })
    if (!user) {
      return NextResponse.json(
        { error: "کارمند یافت نشد" },
        { status: 404 }
      )
    }

    // Remove password (set to null)
    await prisma.user.update({
      where: { id },
      data: { passwordHash: null },
    })

    return NextResponse.json({
      success: true,
      message: "رمز عبور حذف شد. کاربر باید از روش ورود با کد تایید استفاده کند",
    })
  } catch (error: any) {
    console.error("Delete password error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
