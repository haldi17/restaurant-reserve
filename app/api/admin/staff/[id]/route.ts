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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { id } = await params
    const body = await request.json()
    const { name, imageUrl, gender, phone } = body

    const user = await prisma.user.findUnique({
      where: { id, role: { in: ["staff", "kitchen"] } },
    })
    if (!user) {
      return NextResponse.json(
        { error: "کارمند یافت نشد" },
        { status: 404 }
      )
    }

    // If phone is being updated, validate it's not already taken by another user
    if (phone !== undefined && phone !== user.phone) {
      const normalizedPhone = phone.trim().replace(/\s/g, "")
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: "شماره موبایل نمی‌تواند خالی باشد" },
          { status: 400 }
        )
      }
      
      const existingUser = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
      })
      
      if (existingUser && existingUser.id !== id) {
        return NextResponse.json(
          { error: "این شماره موبایل قبلاً استفاده شده است" },
          { status: 400 }
        )
      }
    }

    const data: { name?: string | null; imageUrl?: string | null; gender?: string | null; phone?: string } = {}
    if (name !== undefined) data.name = name === "" ? null : name
    if (imageUrl !== undefined) data.imageUrl = imageUrl === "" ? null : imageUrl
    if (gender !== undefined) data.gender = gender === "" ? null : gender
    if (phone !== undefined) {
      const normalizedPhone = phone.trim().replace(/\s/g, "")
      data.phone = normalizedPhone || undefined
    }

    const updated = await prisma.user.update({
      where: { id },
      data: Object.keys(data).length ? data : undefined,
    })

    return NextResponse.json({ user: updated })
  } catch (error: any) {
    console.error("Update staff error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { id } = await params

    const user = await prisma.user.findUnique({
      where: { id, role: { in: ["staff", "kitchen"] } },
    })
    if (!user) {
      return NextResponse.json(
        { error: "کارمند یافت نشد" },
        { status: 404 }
      )
    }

    await prisma.$transaction([
      prisma.staffSectionAssignment.deleteMany({ where: { staffId: id } }),
      prisma.user.update({
        where: { id },
        data: { role: "client" },
      }),
    ])

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Remove staff error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
