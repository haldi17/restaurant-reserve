import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { verifyPaymentCallback, verifyPayment } from "@/lib/payment/band-saman"
import { sendReservationConfirmation } from "@/lib/sms/dgtech24"
import { getIO } from "@/lib/websocket/server"
import { emitReservationInvalidations } from "@/lib/websocket/invalidation"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get("Token")
    const resCode = searchParams.get("ResCode")
    const refNum = searchParams.get("RefNum")
    const orderId = searchParams.get("OrderId")

    if (!token || !resCode) {
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/payment/failed`
      )
    }

    // Extract payment ID from order ID (format: RES-{reservationId}-{timestamp})
    const orderIdParts = orderId?.split("-")
    if (!orderIdParts || orderIdParts.length < 2) {
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/payment/failed`
      )
    }

    const reservationId = orderIdParts[1]

    // Find payment by reservation ID
    const payment = await prisma.payment.findFirst({
      where: {
        reservationId,
        transactionId: token,
      },
      include: {
        reservation: {
          include: {
            user: true,
            section: true,
          },
        },
      },
    })

    if (!payment) {
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/payment/failed`
      )
    }

    // Verify payment
    const verification = verifyPaymentCallback(token, resCode, refNum || undefined)

    if (!verification.success) {
      // Update payment status to failed
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "failed",
          gatewayResponse: {
            resCode,
            refNum,
            error: verification.error,
          } as any,
        },
      })

      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/payment/failed?error=${verification.error}`
      )
    }

    // If refNum provided, verify with gateway
    if (refNum) {
      const gatewayVerification = await verifyPayment(token, refNum)

      if (!gatewayVerification.success) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: "failed",
            gatewayResponse: {
              resCode,
              refNum,
              error: gatewayVerification.error,
            } as any,
          },
        })

        return NextResponse.redirect(
          `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/payment/failed?error=${gatewayVerification.error}`
        )
      }
    }

    // Update payment status to paid
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "paid",
        transactionId: refNum || token,
        paidAt: new Date(),
        gatewayResponse: {
          resCode,
          refNum,
          token,
        } as any,
      },
    })

    // Update reservation status to payment_completed when payment is done
    const updatedReservation = await prisma.reservation.update({
      where: { id: payment.reservationId },
      data: {
        status: "payment_completed",
        paymentStatus: "paid",
      },
      include: {
        section: true,
      },
    })

    // Emit WebSocket event for query invalidation
    const io = getIO()
    emitReservationInvalidations(io, updatedReservation.sectionId)

    // Send confirmation SMS
    try {
      await sendReservationConfirmation(payment.reservation.user.phone, {
        date: new Date(payment.reservation.date).toLocaleDateString("fa-IR"),
        sans: payment.reservation.sans,
        section: payment.reservation.section?.name || "",
        guestCount: payment.reservation.guestCount,
      })
    } catch (smsError) {
      console.error("SMS sending error:", smsError)
      // Don't fail the payment if SMS fails
    }

    // Update customer club stats
    await prisma.customerClub.upsert({
      where: { userId: payment.reservation.userId },
      update: {
        bookingCount: { increment: 1 },
        lastBookingDate: new Date(),
        totalSpent: { increment: payment.amount },
      },
      create: {
        userId: payment.reservation.userId,
        bookingCount: 1,
        lastBookingDate: new Date(),
        totalSpent: payment.amount,
      },
    })

    return NextResponse.redirect(
      `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/reservation/${payment.reservationId}?success=true`
    )
  } catch (error: any) {
    console.error("Payment callback error:", error)
    return NextResponse.redirect(
      `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/payment/failed?error=${error.message}`
    )
  }
}
