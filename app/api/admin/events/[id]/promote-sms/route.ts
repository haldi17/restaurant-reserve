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
  message: z.string().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { id: eventId } = await params
    const event = await prisma.event.findUnique({ where: { id: eventId } })
    if (!event) return NextResponse.json({ error: "رویداد یافت نشد" }, { status: 404 })

    const body = await request.json()
    const parsed = bodySchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نامعتبر" }, { status: 400 })

    const { userIds, message: customMessage } = parsed.data
    const dateStr = format(new Date(event.date), "EEEE، d MMMM yyyy", { locale: faIR })
    const defaultMessage = `${event.name}\nتاریخ: ${dateStr}\n${event.ctaLabel || "رزرو میز برای این رویداد"}\nکاوو لانژ`
    const message = customMessage?.trim() || defaultMessage

    let phones: string[] = []
    if (userIds?.length) {
      const users = await prisma.user.findMany({
        where: { id: { in: userIds }, role: "client" },
        select: { phone: true },
      })
      phones = users.map((u) => u.phone)
    } else {
      const users = await prisma.user.findMany({
        where: { role: "client" },
        select: { phone: true },
      })
      phones = users.map((u) => u.phone)
    }

    if (phones.length === 0) return NextResponse.json({ error: "هیچ مشتری یافت نشد" }, { status: 400 })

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
    console.error("Event promote SMS error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}
