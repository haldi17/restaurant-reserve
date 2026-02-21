import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

/**
 * Public: table info for QR order page (table id, name, section, location).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  try {
    const { tableId } = await params
    const table = await prisma.table.findUnique({
      where: { id: tableId, isActive: true },
      include: {
        section: {
          select: {
            id: true,
            name: true,
            locationId: true,
            location: { select: { id: true, name: true } },
          },
        },
      },
    })
    if (!table) {
      return NextResponse.json({ error: "میز یافت نشد" }, { status: 404 })
    }
    const section = table.section
    if (!section) {
      return NextResponse.json({ error: "سکشن یافت نشد" }, { status: 404 })
    }
    const location = section.location
    return NextResponse.json({
      table: {
        id: table.id,
        name: table.name,
        displayName: table.displayName ?? table.name,
        sectionId: table.sectionId,
        sectionName: section.name,
        locationId: section.locationId,
        locationName: location?.name ?? null,
      },
    })
  } catch (error: any) {
    console.error("[GET /api/order/tables/:tableId]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
