import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitReservationInvalidations } from "@/lib/websocket/invalidation"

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

    // Only allow reservation owner (client), admin, or staff to cancel
    if (reservation.userId !== payload.userId && payload.role !== "admin" && payload.role !== "staff") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const isClientCancellingOwn = reservation.userId === payload.userId

    // Cancellation policy (X hours before sans) applies only to clients cancelling their own reservation
    if (isClientCancellingOwn) {
      const cancellationSettings = await prisma.appSettings.findUnique({
        where: { key: "cancellation_hours" },
      })
      const rawHours = cancellationSettings?.value
      const cancellationHours =
        typeof rawHours === "number"
          ? rawHours
          : typeof rawHours === "string"
            ? parseInt(rawHours, 10)
            : 6
      const cancellationHoursFinal = Number.isFinite(cancellationHours) ? cancellationHours : 6

      const reservationDateTime = new Date(reservation.date)
      const [sansHour, sansMinute] = reservation.sans.split(":").map(Number)
      reservationDateTime.setHours(sansHour, sansMinute, 0, 0)

      const now = new Date()
      const hoursUntilReservation =
        (reservationDateTime.getTime() - now.getTime()) / (1000 * 60 * 60)

      if (hoursUntilReservation < cancellationHoursFinal) {
        return NextResponse.json(
          {
            error: `کنسلی فقط تا ${cancellationHoursFinal} ساعت قبل از سانس امکان‌پذیر است`,
          },
          { status: 400 }
        )
      }
    }

    // Update reservation status
    const cancelledReservation = await prisma.reservation.update({
      where: { id },
      data: {
        status: "cancelled",
      },
      include: {
        user: true,
        section: {
          include: {
            location: true,
          },
        },
        table: true,
        payment: true,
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

    // Emit WebSocket event for query invalidation
    const io = getIO()
    emitReservationInvalidations(io, cancelledReservation.sectionId)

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
