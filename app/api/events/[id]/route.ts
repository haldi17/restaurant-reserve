import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getIO } from "@/lib/websocket/server"
import { emitAdminEventsInvalidations } from "@/lib/websocket/invalidation"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()

  if (body.isActive) {
    await prisma.event.updateMany({
      where: { isActive: true, id: { not: id } },
      data: { isActive: false },
    })
  }

  const updateData: any = {
    ...body,
    date: body.date ? new Date(body.date) : undefined,
    popularity: body.popularity ? Number(body.popularity) : undefined,
    multiplier: body.multiplier ? Number(body.multiplier) : undefined,
    startingPrice: body.startingPrice !== undefined ? (body.startingPrice ? Number(body.startingPrice) : null) : undefined,
    priceLabel: body.priceLabel || undefined,
    fullDetailsLink: body.fullDetailsLink !== undefined ? (body.fullDetailsLink || null) : undefined,
  }

  // Handle programItems JSON stringification
  if (body.programItems !== undefined) {
    updateData.programItems = Array.isArray(body.programItems) 
      ? JSON.stringify(body.programItems) 
      : body.programItems
  }

  const updated = await prisma.event.update({
    where: { id },
    data: updateData,
  })

  emitAdminEventsInvalidations(getIO())
  return NextResponse.json({ event: updated })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  await prisma.event.delete({ where: { id } })
  emitAdminEventsInvalidations(getIO())
  return NextResponse.json({ ok: true })
}
