import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

/**
 * Public menu: active categories with active items and variants only.
 * Optional query priceListId: when set, each item's price is resolved from MenuItemPrice for that list, else MenuItem.price.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const priceListId = searchParams.get("priceListId")?.trim() || null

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
            ...(priceListId
              ? {
                  prices: {
                    where: { priceListId },
                    select: { price: true },
                  },
                }
              : {}),
          },
        },
      },
    })

    // Resolve price per item: use MenuItemPrice if priceListId given and row exists, else item.price
    const resolved = categories.map((cat) => ({
      ...cat,
      items: cat.items.map((item: any) => {
        const basePrice = item.price
        const override = priceListId && item.prices?.[0] ? item.prices[0].price : null
        const price = override !== null ? override : basePrice
        const { prices, ...rest } = item
        return { ...rest, price }
      }),
    }))

    return NextResponse.json({ categories: resolved })
  } catch (error: any) {
    console.error("[GET /api/menu]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
