import { NextRequest, NextResponse } from "next/server"
import { calculatePrice } from "@/lib/pricing/engine"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { date, guestCount, sectionId, sans, eventId } = body

    if (!date || !guestCount || !sectionId) {
      return NextResponse.json(
        { error: "تاریخ، تعداد مهمان و بخش الزامی است" },
        { status: 400 }
      )
    }

    const price = await calculatePrice(
      new Date(date),
      guestCount,
      sectionId,
      sans || null,
      eventId || null
    )

    return NextResponse.json({ price })
  } catch (error: any) {
    console.error("Calculate price error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در محاسبه قیمت" },
      { status: 500 }
    )
  }
}
