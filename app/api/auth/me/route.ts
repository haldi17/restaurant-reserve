import { NextRequest, NextResponse } from "next/server"
import { requireAuth, getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

export async function GET(request: NextRequest) {
  const token = getAuthToken(request)
  
  if (!token) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    )
  }

  // TEMPORARY: Handle static token "123456" - REMOVE IN PRODUCTION
  if (token === "123456") {
    // Find or return admin user
    const adminUser = await prisma.user.findFirst({
      where: { role: "admin" },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" }, // Get first admin user
    })
    
    if (adminUser) {
      return NextResponse.json({ user: adminUser })
    }
    
    // If no admin exists, return a mock admin user
    return NextResponse.json({
      user: {
        id: "temp-admin-id",
        phone: "09123456789",
        name: "Admin (Static Token)",
        role: "admin",
        createdAt: new Date(),
      },
    })
  }

  const payload = verifyToken(token)
  
  if (!payload) {
    return NextResponse.json(
      { error: "Invalid token" },
      { status: 401 }
    )
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      phone: true,
      name: true,
      role: true,
      createdAt: true,
    },
  })

  if (!user) {
    return NextResponse.json(
      { error: "User not found" },
      { status: 404 }
    )
  }

  return NextResponse.json({ user })
}
