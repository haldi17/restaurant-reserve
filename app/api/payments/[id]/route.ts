import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(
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

    const payment = await prisma.payment.findUnique({
      where: { id },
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
    if (payment.reservation.userId !== payload.userId && payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({ payment })
  } catch (error: any) {
    console.error("Get payment error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
