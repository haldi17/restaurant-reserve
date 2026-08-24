import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { sendSMS } from "@/lib/sms/dgtech24"
import { z } from "zod"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

const bodySchema = z.object({
  userIds: z.array(z.string()).optional(),
  phoneNumbers: z.array(z.string()).optional(),
  promoCodeId: z.string(),
  customMessage: z.string().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const parsed = bodySchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })

    const { userIds, phoneNumbers, promoCodeId, customMessage } = parsed.data
    const promo = await prisma.promoCode.findUnique({ where: { id: promoCodeId } })
    if (!promo || !promo.isActive) return NextResponse.json({ error: "کد تخفیف یافت نشد یا غیرفعال است" }, { status: 400 })

    let phones: string[] = []
    if (phoneNumbers?.length) {
      phones = phoneNumbers.map((p) => p.replace(/\D/g, "").trim()).filter((p) => p.length >= 10)
    } else if (userIds?.length) {
      const users = await prisma.user.findMany({
        where: { id: { in: userIds }, role: "client" },
        select: { phone: true },
      })
      phones = users.map((u) => u.phone)
    }
    if (phones.length === 0) return NextResponse.json({ error: "هیچ مشتری انتخاب نشده است" }, { status: 400 })

    const validityText =
      promo.validTo ? ` اعتبار تا ${format(new Date(promo.validTo), "d MMM yyyy", { locale: faIR })}.` : ""
    const defaultMessage = `کد تخفیف شما: ${promo.code}.${validityText} کاوو لانژ`
    const message = customMessage?.trim() || defaultMessage

    const results: { phone: string; success: boolean }[] = []
    for (const phone of phones) {
      try {
        const ok = await sendSMS({ phone, message, intent: "MARKETING" })
        results.push({ phone, success: ok })
      } catch (e) {
        results.push({ phone, success: false })
      }
    }
    const successCount = results.filter((r) => r.success).length
    return NextResponse.json({ success: true, sent: successCount, total: phones.length, results })
  } catch (error: any) {
    console.error("Send promo SMS error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}
