import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { signToken } from "@/lib/auth/jwt"
import { z } from "zod"
import { cookies } from "next/headers"

const verifyOTPSchema = z.object({
  phone: z.string().regex(/^09\d{9}$/),
  code: z.string().length(6, "کد باید 6 رقم باشد"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validationResult = verifyOTPSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { phone, code } = validationResult.data

    // TEMPORARY: Accept static code "123456" without database check
    // TODO: Re-enable database OTP verification later
    if (code === "123456") {
      // Static code accepted - skip database check
      // Still mark any existing OTP records as used for this phone
      await prisma.oTPCode.updateMany({
        where: {
          phone,
          used: false,
        },
        data: { used: true },
      })
    } else {
      // Normal OTP verification (for when SMS is re-enabled)
      const otpRecord = await prisma.oTPCode.findFirst({
        where: {
          phone,
          code,
          used: false,
          expiresAt: {
            gt: new Date(),
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      })

      if (!otpRecord) {
        return NextResponse.json(
          { error: "کد تایید نامعتبر یا منقضی شده است" },
          { status: 400 }
        )
      }

      // Mark OTP as used
      await prisma.oTPCode.update({
        where: { id: otpRecord.id },
        data: { used: true },
      })
    }

    // Find or create user
    let user = await prisma.user.findUnique({
      where: { phone },
    })

    if (!user) {
      user = await prisma.user.create({
        data: {
          phone,
          role: "client",
        },
      })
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
    console.error("Verify OTP error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
