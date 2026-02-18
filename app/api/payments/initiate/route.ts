import { NextRequest, NextResponse } from "next/server"
import { requireAuth, getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { initiatePayment } from "@/lib/payment/band-saman"

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const body = await request.json()
    const { paymentId } = body

    if (!paymentId) {
      return NextResponse.json(
        { error: "شناسه پرداخت الزامی است" },
        { status: 400 }
      )
    }

    // Get payment record
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        reservation: {
          include: {
            user: true,
          },
        },
      },
    })

    if (!payment) {
      return NextResponse.json(
        { error: "پرداخت یافت نشد" },
        { status: 404 }
      )
    }

    // Verify user owns this payment
    if (payment.reservation.userId !== payload.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if already paid
    if (payment.status === "paid") {
      return NextResponse.json(
        { error: "این پرداخت قبلاً انجام شده است" },
        { status: 400 }
      )
    }

    // Generate order ID
    const orderId = `RES-${payment.reservationId}-${Date.now()}`

    // Initiate payment
    const paymentResult = await initiatePayment(
      payment.amount,
      orderId,
      `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/api/payments/callback`
    )

    if (!paymentResult.success || !paymentResult.token) {
      return NextResponse.json(
        { error: paymentResult.error || "خطا در ایجاد درخواست پرداخت" },
        { status: 500 }
      )
    }

    // Update payment with token
    await prisma.payment.update({
      where: { id: paymentId },
      data: {
        transactionId: paymentResult.token,
        gatewayResponse: paymentResult as any,
      },
    })

    return NextResponse.json({
      success: true,
      paymentUrl: paymentResult.paymentUrl,
      token: paymentResult.token,
    })
  } catch (error: any) {
    console.error("Initiate payment error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
