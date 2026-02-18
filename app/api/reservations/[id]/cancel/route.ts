import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        payment: true,
      },
    })

    if (!reservation) {
      return NextResponse.json(
        { error: "رزرو یافت نشد" },
        { status: 404 }
      )
    }

    // Only allow user or admin to cancel
    if (reservation.userId !== payload.userId && payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get cancellation policy from settings
    const cancellationSettings = await prisma.appSettings.findUnique({
      where: { key: "cancellation_hours" },
    })

    const cancellationHours = cancellationSettings
      ? (typeof cancellationSettings.value === "number"
          ? cancellationSettings.value
          : 6)
      : 6 // Default to 6 hours if not configured

    // Check cancellation policy
    const reservationDateTime = new Date(reservation.date)
    const [hours, minutes] = reservation.sans.split(":").map(Number)
    reservationDateTime.setHours(hours, minutes, 0, 0)

    const now = new Date()
    const hoursUntilReservation =
      (reservationDateTime.getTime() - now.getTime()) / (1000 * 60 * 60)

    if (hoursUntilReservation < cancellationHours) {
      return NextResponse.json(
        {
          error: `کنسلی فقط تا ${cancellationHours} ساعت قبل از سانس امکان‌پذیر است`,
        },
        { status: 400 }
      )
    }

    // Update reservation status
    await prisma.reservation.update({
      where: { id },
      data: {
        status: "cancelled",
      },
    })

    // Update payment status if paid (refund logic can be added here)
    if (reservation.payment && reservation.payment.status === "paid") {
      await prisma.payment.update({
        where: { id: reservation.payment.id },
        data: {
          status: "refunded",
        },
      })
    }

    return NextResponse.json({
      success: true,
      message: "رزرو با موفقیت لغو شد",
    })
  } catch (error: any) {
    console.error("Cancel reservation error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
