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
  orderType: z.enum(["dine_in", "delivery"]).optional().default("dine_in"),
  tableId: z.string().optional().nullable(),
  locationId: z.string().optional(),
  sectionId: z.string().optional(),
  customerPhone: z.string().regex(new RegExp("^09\\d{9}$"), "شماره موبایل معتبر ۱۱ رقم با 09").optional().nullable(),
  customerName: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  items: z.array(orderItemSchema).min(1, "حداقل یک آیتم"),
  notes: z.string().optional().nullable(),
  discountAmount: z.number().min(0).optional(),
  discountReason: z.string().optional().nullable(),
  isPriority: z.boolean().optional(),
  // Delivery-only
  deliveryAddress: z.string().optional().nullable(),
  deliveryRecipientName: z.string().optional().nullable(),
  deliveryPhone: z.string().optional().nullable(),
  deliveryAddressId: z.string().optional().nullable(),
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
    const data = parsed.data
    const orderType = data.orderType ?? "dine_in"
    const isDelivery = orderType === "delivery"

    if (!isStaffOrder && !data.customerPhone) {
      return NextResponse.json({ error: "شماره موبایل برای تایید سفارش الزامی است" }, { status: 400 })
    }
    if (isDelivery && !isStaffOrder) {
      return NextResponse.json({ error: "سفارش پیک فقط توسط پرسنل امکان‌پذیر است" }, { status: 400 })
    }

    let sectionId: string
    let locationId: string
    let tableId: string | null = null

    if (isDelivery) {
      if (!data.locationId) {
        return NextResponse.json({ error: "برای سفارش پیک مکان الزامی است" }, { status: 400 })
      }
      const location = await prisma.location.findUnique({
        where: { id: data.locationId },
        include: {
          sections: {
            where: { isActive: true },
            take: 1,
            orderBy: { name: "asc" },
          },
        },
      })
      if (!location) {
        return NextResponse.json({ error: "مکان یافت نشد" }, { status: 404 })
      }
      const section = data.sectionId
        ? location.sections.find((s) => s.id === data.sectionId) ?? location.sections[0]
        : location.sections[0]
      if (!section) {
        return NextResponse.json({ error: "برای این مکان سکشنی تعریف نشده است" }, { status: 400 })
      }
      sectionId = section.id
      locationId = location.id
      const deliveryAddr = (data.deliveryAddress ?? "").trim()
      if (!deliveryAddr) {
        return NextResponse.json({ error: "آدرس تحویل الزامی است" }, { status: 400 })
      }

      if (
        isStaffOrder &&
        (payload!.role === "staff" || payload!.role === "pos")
      ) {
        const locationAssignment =
          await prisma.staffLocationAssignment.findFirst({
            where: { staffId: payload!.userId, locationId },
          })
        if (!locationAssignment) {
          return NextResponse.json(
            { error: "دسترسی به این مکان ندارید" },
            { status: 403 }
          )
        }
      }
    } else {
      const tableIdReq = data.tableId
      if (!tableIdReq) {
        return NextResponse.json({ error: "میز الزامی است" }, { status: 400 })
      }
      const table = await prisma.table.findUnique({
        where: { id: tableIdReq, isActive: true },
        include: { section: true },
      })
      if (!table) {
        return NextResponse.json({ error: "میز یافت نشد" }, { status: 404 })
      }
      sectionId = table.sectionId
      locationId = table.section.locationId
      tableId = table.id

      if (isStaffOrder && payload!.role === "staff") {
        const assignment = await prisma.staffSectionAssignment.findFirst({
          where: { staffId: payload!.userId, sectionId },
        })
        if (!assignment) {
          return NextResponse.json({ error: "دسترسی به این میز ندارید" }, { status: 403 })
        }
      }
    }

    const baseOrder = {
      orderType,
      tableId,
      sectionId,
      locationId,
      customerPhone: data.customerPhone ?? null,
      customerName: (data.customerName ?? "").trim() || null,
      customerId: data.customerId ?? null,
      notes: (data.notes ?? "").trim() || null,
      discountAmount: data.discountAmount ?? 0,
      discountReason: (data.discountReason ?? "").trim() || null,
      isPriority: data.isPriority ?? false,
      items: {
        create: data.items.map((item) => ({
          menuItemId: item.menuItemId,
          menuItemVariantId: item.menuItemVariantId ?? null,
          variantSnapshot: item.variantSnapshot ?? null,
          modifierSnapshot: item.modifierSnapshot ?? null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineNote: (item.lineNote ?? "").trim() || null,
        })),
      },
    }

    if (isStaffOrder) {
      const order = await prisma.order.create({
        data: {
          ...baseOrder,
          status: "confirmed",
          confirmedByStaffId: payload!.userId,
          ...(isDelivery && {
            deliveryAddress: (data.deliveryAddress ?? "").trim() || null,
            deliveryRecipientName: (data.deliveryRecipientName ?? "").trim() || null,
            deliveryPhone: (data.deliveryPhone ?? "").trim() || null,
            deliveryAddressId: data.deliveryAddressId ?? null,
          }),
        },
        include: { items: true },
      })
      const io = getIO()
      emitOrderInvalidations(io, { sectionId, tableId: order.tableId ?? undefined })
      return NextResponse.json({ success: true, orderId: order.id, order })
    }

    const order = await prisma.order.create({
      data: {
        ...baseOrder,
        status: "pending_sms",
        customerPhone: data.customerPhone!,
      },
      include: { items: true },
    })

    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
    await prisma.orderConfirmationCode.create({
      data: {
        orderId: order.id,
        phone: data.customerPhone!,
        code,
        expiresAt,
      },
    })

    const message = `کد تایید سفارش شما: ${code}\nکاوو لانژ`
    await sendSMS({ phone: data.customerPhone!, message })

    return NextResponse.json({
      success: true,
      orderId: order.id,
      message: "کد تایید به شماره شما ارسال شد.",
    })
  }
  catch (error: any) {
    console.error("[POST /api/orders]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}