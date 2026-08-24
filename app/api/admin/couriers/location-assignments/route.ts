import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

function requireAdmin(request: NextRequest) {
  const token = getAuthToken(request)
  if (!token) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  const payload = verifyToken(token)
  if (!payload || payload.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      ),
    }
  }
  return { payload }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const body = await request.json()
    const { courierId, locationId } = body
    if (!courierId || !locationId) {
      return NextResponse.json(
        { error: "courierId و locationId الزامی است" },
        { status: 400 }
      )
    }

    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
    })
    if (!courier) {
      return NextResponse.json(
        { error: "پیک یافت نشد" },
        { status: 404 }
      )
    }

    const location = await prisma.location.findUnique({
      where: { id: locationId },
    })
    if (!location) {
      return NextResponse.json(
        { error: "مکان یافت نشد" },
        { status: 404 }
      )
    }

    await prisma.courierLocationAssignment.upsert({
      where: {
        courierId_locationId: { courierId, locationId },
      },
      create: {
        courierId,
        locationId,
        assignedBy: auth.payload!.userId as string,
      },
      update: {},
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error("Assign courier location error:", error)
    return NextResponse.json(
      { error: (error as Error).message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(request.url)
    const courierId = searchParams.get("courierId")
    const locationId = searchParams.get("locationId")
    if (!courierId || !locationId) {
      return NextResponse.json(
        { error: "courierId و locationId الزامی است" },
        { status: 400 }
      )
    }

    await prisma.courierLocationAssignment.deleteMany({
      where: { courierId, locationId },
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error("Unassign courier location error:", error)
    return NextResponse.json(
      { error: (error as Error).message || "خطای سرور" },
      { status: 500 }
    )
  }
}
