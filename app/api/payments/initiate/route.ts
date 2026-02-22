import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getGateway } from "@/lib/payment/registry"
import { PaymentFeature } from "@prisma/client"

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
    const { paymentId, paymentMethodId } = body

    if (!paymentId) {
      return NextResponse.json(
        { error: "شناسه پرداخت الزامی است" },
        { status: 400 }
      )
    }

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

    if (payment.reservation.userId !== payload.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (payment.status === "paid") {
      return NextResponse.json(
        { error: "این پرداخت قبلاً انجام شده است" },
        { status: 400 }
      )
    }

    let gatewaySlug: string
    let methodId: string | null = null

    if (paymentMethodId) {
      const method = await prisma.paymentMethod.findFirst({
        where: {
          id: paymentMethodId,
          isActive: true,
          features: {
            some: { feature: PaymentFeature.reservation, isActive: true },
          },
        },
        include: { paymentGateway: true },
      })
      if (!method) {
        return NextResponse.json(
          { error: "روش پرداخت انتخاب‌شده برای رزرو فعال نیست" },
          { status: 400 }
        )
      }
      if (method.type === "online") {
        if (!method.paymentGateway?.isActive) {
          return NextResponse.json(
            { error: "درگاه پرداخت این روش فعال نیست" },
            { status: 400 }
          )
        }
        gatewaySlug = method.paymentGateway.slug
        methodId = method.id
      } else {
        return NextResponse.json(
          { error: "برای پرداخت رزرو فقط روش آنلاین قابل استفاده است" },
          { status: 400 }
        )
      }
    } else {
      const defaultOnline = await prisma.paymentMethod.findFirst({
        where: {
          type: "online",
          isActive: true,
          paymentGateway: { isActive: true },
          features: {
            some: { feature: PaymentFeature.reservation, isActive: true },
          },
        },
        include: { paymentGateway: true },
      })
      if (!defaultOnline?.paymentGateway) {
        return NextResponse.json(
          { error: "هیچ درگاه آنلاین فعالی برای رزرو تعریف نشده" },
          { status: 400 }
        )
      }
      gatewaySlug = defaultOnline.paymentGateway.slug
      methodId = defaultOnline.id
    }

    const adapter = getGateway(gatewaySlug)
    if (!adapter) {
      return NextResponse.json(
        { error: "درگاه پرداخت در دسترس نیست" },
        { status: 500 }
      )
    }

    const orderId = `RES-${payment.reservationId}-${Date.now()}`
    const callbackUrl = `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/api/payments/callback`

    const paymentResult = await adapter.initiate(
      payment.amount,
      orderId,
      callbackUrl
    )

    if (!paymentResult.success || !paymentResult.token) {
      return NextResponse.json(
        { error: paymentResult.error || "خطا در ایجاد درخواست پرداخت" },
        { status: 500 }
      )
    }

    await prisma.payment.update({
      where: { id: paymentId },
      data: {
        transactionId: paymentResult.token,
        gatewayResponse: paymentResult as any,
        paymentMethodId: methodId,
        gatewaySlug,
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
