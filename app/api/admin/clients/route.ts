import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { searchParams } = new URL(request.url)
    const sortBy = searchParams.get("sortBy") || "createdAt"
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc"
    const search = searchParams.get("search")?.trim()

    const clients = await prisma.user.findMany({
      where: {
        role: "client",
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" as const } },
                { phone: { contains: search, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      include: {
        customerClub: true,
        _count: { select: { reservations: true } },
      },
      orderBy:
        sortBy === "name"
          ? { name: sortOrder }
          : sortBy === "phone"
            ? { phone: sortOrder }
            : { createdAt: sortOrder },
    })

    let list = clients.map((u) => ({
      id: u.id,
      name: u.name,
      phone: u.phone,
      createdAt: u.createdAt,
      bookingCount: u.customerClub?.bookingCount ?? 0,
      lastBookingDate: u.customerClub?.lastBookingDate,
      totalSpent: u.customerClub?.totalSpent ?? 0,
      reservationCount: u._count.reservations,
    }))

    if (sortBy === "lastBookingDate" || sortBy === "bookingCount") {
      list = list.slice().sort((a, b) => {
        const aVal = sortBy === "lastBookingDate" ? (a.lastBookingDate ? new Date(a.lastBookingDate).getTime() : 0) : a.bookingCount
        const bVal = sortBy === "lastBookingDate" ? (b.lastBookingDate ? new Date(b.lastBookingDate).getTime() : 0) : b.bookingCount
        return sortOrder === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number)
      })
    }

    return NextResponse.json({ clients: list })
  } catch (error: any) {
    console.error("Admin clients list error:", error)
    return NextResponse.json({ error: error.message || "خطای سرور" }, { status: 500 })
  }
}
