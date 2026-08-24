import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitQueryInvalidation } from "@/lib/websocket/invalidation"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const activeOnly = searchParams.get("active") === "1"

  if (activeOnly) {
    const activeEvent = await prisma.event.findFirst({
      where: { isActive: true },
      orderBy: { date: "desc" },
    })
    return NextResponse.json({ event: activeEvent })
  }

  const events = await prisma.event.findMany({
    orderBy: { date: "desc" },
  })
  return NextResponse.json({ events })
}

export async function POST(request: Request) {
  const body = await request.json()

  const {
    name,
    date,
    description,
    heroTitle,
    heroSubtitle,
    imageUrl,
    ctaLabel,
    ctaHref,
    djName,
    popularity,
    multiplier,
    programItems,
    startingPrice,
    priceLabel,
    fullDetailsLink,
    isActive,
  } = body

  if (!name || !date) {
    return NextResponse.json({ error: "نام و تاریخ رویداد الزامی است" }, { status: 400 })
  }

  if (isActive) {
    await prisma.event.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    })
  }

  const event = await prisma.event.create({
    data: {
      name,
      date: new Date(date),
      description,
      heroTitle,
      heroSubtitle,
      imageUrl,
      ctaLabel,
      ctaHref,
      djName,
      popularity: popularity ? Number(popularity) : 1,
      multiplier: multiplier ? Number(multiplier) : 1,
      programItems: programItems ? JSON.stringify(programItems) : "[]",
      startingPrice: startingPrice ? Number(startingPrice) : null,
      priceLabel: priceLabel || "تومان به ازای هر نفر",
      fullDetailsLink: fullDetailsLink || null,
      isActive: Boolean(isActive),
    },
  })

  const io = getIO()
  emitQueryInvalidation(io, ["admin"], ["admin", "events"])
  return NextResponse.json({ event })
}
