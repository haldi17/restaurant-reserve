import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitReservationInvalidations } from "@/lib/websocket/invalidation"
import {
  getVenueTemporalConfig,
  toCivilDateInZone,
  zonedDateTimeToUtc,
} from "@/lib/dates"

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
        location: { select: { timeZone: true, calendar: true } },
      },
    })

    if (!reservation) {
      return NextResponse.json({ error: "رزرو یافت نشد" }, { status: 404 })
    }

    if (
      reservation.userId !== payload.userId &&
      payload.role !== "admin" &&
      payload.role !== "staff"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (reservation.status === "cancelled") {
      return NextResponse.json(
        { error: "این رزرو قبلاً لغو شده است" },
        { status: 400 }
      )
    }

    const isClientCancellingOwn = reservation.userId === payload.userId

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
      const cancellationHoursFinal = Number.isFinite(cancellationHours)
        ? cancellationHours
        : 6

      const { timeZone } = getVenueTemporalConfig(reservation.location)
      const civil = toCivilDateInZone(reservation.date, timeZone)
      const reservationDateTime = zonedDateTimeToUtc(
        civil,
        reservation.sans,
        timeZone
      )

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

    if (cancelledReservation.payment?.status === "paid") {
      await prisma.payment.update({
        where: { id: cancelledReservation.payment.id },
        data: {
          status: "refunded",
        },
      })
    }

    try {
      const io = getIO()
      emitReservationInvalidations(io, cancelledReservation.sectionId)
    } catch {
      // ignore
    }

    return NextResponse.json({
      reservation: cancelledReservation,
      message: "رزرو با موفقیت لغو شد",
    })
  } catch (error: unknown) {
    console.error("Cancel reservation error:", error)
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 })
  }
}
