import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { signToken } from "@/lib/auth/jwt"
import { verifyPassword } from "@/lib/auth/password"
import { z } from "zod"
import { cookies } from "next/headers"

const loginPasswordSchema = z.object({
  phone: z.string().regex(/^09\d{9}$/, "شماره موبایل باید 11 رقم و با 09 شروع شود"),
  password: z.string().min(1, "رمز عبور الزامی است"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validationResult = loginPasswordSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { phone, password } = validationResult.data

    // Find user by phone
    const user = await prisma.user.findUnique({
      where: { phone },
    })

    if (!user) {
      return NextResponse.json(
        { error: "شماره موبایل یا رمز عبور اشتباه است" },
        { status: 401 }
      )
    }

    // Check if user has password set
    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "برای این کاربر رمز عبور تنظیم نشده است. لطفا از روش ورود با کد تایید استفاده کنید" },
        { status: 401 }
      )
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.passwordHash)
    if (!isValidPassword) {
      return NextResponse.json(
        { error: "شماره موبایل یا رمز عبور اشتباه است" },
        { status: 401 }
      )
    }

    // Generate JWT token
    const token = signToken({
      userId: user.id,
      phone: user.phone,
      role: user.role,
    })

    // Set cookie
    const cookieStore = await cookies()
    cookieStore.set("auth-token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    })

    return NextResponse.json({
      success: true,
      token,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
      },
    })
  } catch (error: any) {
    console.error("Password login error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
