import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    // Only allow user to view their own data
    if (payload.userId !== id && payload.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const customerClub = await prisma.customerClub.findUnique({
      where: { userId: id },
    })

    return NextResponse.json({ ...customerClub })
  } catch (error: any) {
    console.error("Get customer club error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
