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

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000) // 5 minutes

    const otpRow = await prisma.oTPCode.create({
      data: {
        phone: phoneNumber,
        code: otpCode,
        expiresAt,
      },
    })

    const smsSent = await sendOTP(phoneNumber, otpCode)
    if (!smsSent) {
      // Do not leave a usable OTP when the user never received the SMS
      await prisma.oTPCode.delete({ where: { id: otpRow.id } }).catch(() => {})
      return NextResponse.json(
        { error: "خطا در ارسال پیامک" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "کد تایید ارسال شد",
    })
  } catch (error: any) {
    console.error("Send OTP error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
