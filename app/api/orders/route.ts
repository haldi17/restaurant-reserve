import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { sendSMS } from "@/lib/sms/dgtech24"
import { getIO } from "@/lib/websocket/server"
import { emitOrderInvalidations } from "@/lib/websocket/invalidation"
import { z } from "zod"

const orderItemSchema = z.object({
  menuItemId: z.string(),
  menuItemVariantId: z.string().optional().nullable(),
  variantSnapshot: z.object({ name: z.string(), priceModifier: z.number() }).optional().nullable(),
  modifierSnapshot: z.array(z.object({ name: z.string(), priceModifier: z.number() })).optional().nullable(),
  quantity: z.number().int().min(1),
  unitPrice: z.number().min(0),
  lineNote: z.string().optional().nullable(),
})

const createOrderSchema = z.object({
  tableId: z.string(),
  customerPhone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر ۱۱ رقم با 09").optional().nullable(),
  items: z.array(orderItemSchema).min(1, "حداقل یک آیتم"),
  notes: z.string().optional().nullable(),
  discountAmount: z.number().min(0).optional(),
  discountReason: z.string().optional().nullable(),
  isPriority: z.boolean().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    const payload = token ? verifyToken(token) : null
    const isStaffOrder = payload && ["staff", "admin", "pos"].includes(payload.role as string)

    const body = await request.json()
    const parsed = createOrderSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر", details: parsed.error.flatten() },
        { status: 400 }
      )
    }
    const { tableId, customerPhone, items, notes, discountAmount, discountReason, isPriority } = parsed.data

    if (!isStaffOrder && !customerPhone) {
      return NextResponse.json({ error: "شماره موبایل برای تایید سفارش الزامی است" }, { status: 400 })
    }

    const table = await prisma.table.findUnique({
      where: { id: tableId, isActive: true },
      include: { section: true },
    })
    if (!table) {
      return NextResponse.json({ error: "میز یافت نشد" }, { status: 404 })
    }
    const sectionId = table.sectionId
    const locationId = table.section.locationId

    if (isStaffOrder && payload!.role === "staff") {
      const assignment = await prisma.staffSectionAssignment.findFirst({
        where: { staffId: payload!.userId, sectionId },
      })
      if (!assignment) {
        return NextResponse.json({ error: "دسترسی به این میز ندارید" }, { status: 403 })
      }
    }

    if (isStaffOrder) {
      const order = await prisma.order.create({
        data: {
          tableId,
          sectionId,
          locationId,
          status: "confirmed",
          customerPhone: customerPhone ?? null,
          confirmedByStaffId: payload!.userId,
          notes: notes?.trim() || null,
          discountAmount: discountAmount ?? 0,
          discountReason: discountReason?.trim() || null,
          isPriority: isPriority ?? false,
          items: {
            create: items.map((item) => ({
              menuItemId: item.menuItemId,
              menuItemVariantId: item.menuItemVariantId ?? null,
              variantSnapshot: item.variantSnapshot ?? null,
              modifierSnapshot: item.modifierSnapshot ?? null,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              lineNote: item.lineNote?.trim() || null,
            })),
          },
        },
        include: { items: true },
      })
      const io = getIO()
      emitOrderInvalidations(io, { sectionId, tableId })
      return NextResponse.json({ success: true, orderId: order.id, order })
    }

    const order = await prisma.order.create({
      data: {
        tableId,
        sectionId,
        locationId,
        status: "pending_sms",
        customerPhone: customerPhone!,
        notes: notes?.trim() || null,
        items: {
          create: items.map((item) => ({
            menuItemId: item.menuItemId,
            menuItemVariantId: item.menuItemVariantId ?? null,
            variantSnapshot: item.variantSnapshot ?? null,
            modifierSnapshot: item.modifierSnapshot ?? null,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineNote: item.lineNote?.trim() || null,
          })),
        },
      },
      include: { items: true },
    })

    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
    await prisma.orderConfirmationCode.create({
      data: {
        orderId: order.id,
        phone: customerPhone!,
        code,
        expiresAt,
      },
    })

    const message = `کد تایید سفارش شما: ${code}\nکاوو لانژ`
    await sendSMS({ phone: customerPhone!, message })

    return NextResponse.json({
      success: true,
      orderId: order.id,
      message: "کد تایید به شماره شما ارسال شد.",
    })
  } catch (error: any) {
    console.error("[POST /api/orders]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
