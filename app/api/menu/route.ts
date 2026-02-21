import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

/**
 * Public menu: active categories with active items and variants only.
 */
export async function GET() {
  try {
    const categories = await prisma.menuCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            variants: {
              where: { isActive: true },
              orderBy: { sortOrder: "asc" },
            },
          },
        },
      },
    })
    return NextResponse.json({ categories })
  } catch (error: any) {
    console.error("[GET /api/menu]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
