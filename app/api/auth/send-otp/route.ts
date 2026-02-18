import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { sendOTP } from "@/lib/sms/dgtech24"
import { z } from "zod"

const phoneSchema = z.string().regex(/^09\d{9}$/, {
  message: "شماره تلفن باید 11 رقم و با 09 شروع شود",
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { phone } = body

    // Validate phone number
    const validationResult = phoneSchema.safeParse(phone)
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "شماره تلفن نامعتبر است" },
        { status: 400 }
      )
    }

    const phoneNumber = validationResult.data

    // Ensure user exists (required for foreign key constraint)
    await prisma.user.upsert({
      where: { phone: phoneNumber },
      update: {}, // Don't update if exists
      create: {
        phone: phoneNumber,
        role: "client", // Default role, can be changed later
      },
    })

    // TEMPORARY: Static OTP code for development (disable SMS)
    const otpCode = "123456"
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000) // 5 minutes

    // Store OTP in database
    await prisma.oTPCode.create({
      data: {
        phone: phoneNumber,
        code: otpCode,
        expiresAt,
      },
    })

    // TEMPORARY: Skip SMS sending - using static code 123456
    // TODO: Re-enable SMS later by uncommenting below and removing static code above
    // const smsSent = await sendOTP(phoneNumber, otpCode)
    // if (!smsSent) {
    //   return NextResponse.json(
    //     { error: "خطا در ارسال پیامک" },
    //     { status: 500 }
    //   )
    // }

    return NextResponse.json({
      success: true,
      message: "کد تایید ارسال شد (کد: 123456)",
    })
  } catch (error: any) {
    console.error("Send OTP error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
