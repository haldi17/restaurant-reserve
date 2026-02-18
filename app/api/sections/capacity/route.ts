import { NextRequest, NextResponse } from "next/server"
import { checkSectionCapacity, checkTotalHallCapacity } from "@/lib/capacity/calculator"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sectionId = searchParams.get("sectionId")
    const date = searchParams.get("date")
    const sans = searchParams.get("sans")
    const guestCount = searchParams.get("guestCount")

    if (!date || !sans) {
      return NextResponse.json(
        { error: "تاریخ و سانس الزامی است" },
        { status: 400 }
      )
    }

    const reservationDate = new Date(date)
    const requestedGuests = guestCount ? parseInt(guestCount) : 0

    if (sectionId) {
      const capacity = await checkSectionCapacity(
        sectionId,
        reservationDate,
        sans,
        requestedGuests
      )
      return NextResponse.json(capacity)
    } else {
      const capacity = await checkTotalHallCapacity(
        reservationDate,
        sans,
        requestedGuests
      )
      return NextResponse.json(capacity)
    }
  } catch (error: any) {
    console.error("Check capacity error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
