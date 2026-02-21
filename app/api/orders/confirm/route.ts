import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitOrderInvalidations } from "@/lib/websocket/invalidation"
import { z } from "zod"

const confirmSchema = z.object({
  orderId: z.string(),
  phone: z.string().regex(/^09\d{9}$/),
  code: z.string().min(4).max(8),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = confirmSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })
    }
    const { orderId, phone, code } = parsed.data

    const confirmation = await prisma.orderConfirmationCode.findFirst({
      where: { orderId, phone, code, used: false },
      include: { order: true },
    })
    if (!confirmation) {
      return NextResponse.json({ error: "کد تایید نامعتبر یا منقضی شده است" }, { status: 400 })
    }
    if (confirmation.expiresAt < new Date()) {
      return NextResponse.json({ error: "کد منقضی شده است" }, { status: 400 })
    }

    await prisma.$transaction([
      prisma.orderConfirmationCode.update({
        where: { id: confirmation.id },
        data: { used: true },
      }),
      prisma.order.update({
        where: { id: orderId },
        data: { status: "confirmed", smsConfirmedAt: new Date() },
      }),
    ])

    const io = getIO()
    emitOrderInvalidations(io, {
      sectionId: confirmation.order.sectionId,
      tableId: confirmation.order.tableId,
    })

    return NextResponse.json({
      success: true,
      message: "سفارش شما تایید شد و به آشپزخانه ارسال شد.",
    })
  } catch (error: any) {
    console.error("[POST /api/orders/confirm]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
