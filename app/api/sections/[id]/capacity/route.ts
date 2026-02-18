import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { checkSectionCapacity } from "@/lib/capacity/calculator"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const date = searchParams.get("date")
    const sans = searchParams.get("sans")

    if (!date || !sans) {
      return NextResponse.json(
        { error: "تاریخ و سانس الزامی است" },
        { status: 400 }
      )
    }

    const section = await prisma.section.findUnique({
      where: { id },
    })

    if (!section) {
      return NextResponse.json(
        { error: "سکشن یافت نشد" },
        { status: 404 }
      )
    }

    // Parse date
    const reservationDate = new Date(date)
    const requestedGuests = parseInt(searchParams.get("guests") || "1")

    // Use capacity calculator (supports table-based capacity)
    const capacityCheck = await checkSectionCapacity(
      id,
      reservationDate,
      sans,
      requestedGuests,
      undefined // No specific table requested
    )

    return NextResponse.json({
      section: {
        id: section.id,
        name: section.name,
        minCapacity: section.minCapacity,
        maxCapacity: section.maxCapacity,
      },
      bookedGuests: capacityCheck.bookedGuests,
      availableCapacity: capacityCheck.availableCapacity,
      isAvailable: capacityCheck.available,
    })
  } catch (error: any) {
    console.error("Get capacity error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
