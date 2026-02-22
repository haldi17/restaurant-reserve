import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminTimeSlotsInvalidations } from "@/lib/websocket/invalidation"

const updateClosureSchema = z.object({
  date: z.string().datetime().optional(),
  sans: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
})

// PATCH - Update closure
export async function PATCH(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ id: string; closureId: string }> | { id: string; closureId: string }
  }
) {
  try {
    const resolvedParams = params instanceof Promise ? await params : params
    const { closureId } = resolvedParams

    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validationResult = updateClosureSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const updateData: any = {}
    if (validationResult.data.date !== undefined) {
      updateData.date = new Date(validationResult.data.date)
    }
    if (validationResult.data.sans !== undefined) {
      updateData.sans = validationResult.data.sans || null
    }
    if (validationResult.data.reason !== undefined) {
      updateData.reason = validationResult.data.reason || null
    }

    const closure = await prisma.sectionClosure.update({
      where: { id: closureId },
      data: updateData,
    })

    emitAdminTimeSlotsInvalidations(getIO())
    return NextResponse.json({ closure })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "بستن بخش یافت نشد" },
        { status: 404 }
      )
    }
    console.error("Update closure error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در به‌روزرسانی بستن بخش" },
      { status: 500 }
    )
  }
}

// DELETE - Delete closure
export async function DELETE(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ id: string; closureId: string }> | { id: string; closureId: string }
  }
) {
  try {
    const resolvedParams = params instanceof Promise ? await params : params
    const { closureId } = resolvedParams

    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      )
    }

    await prisma.sectionClosure.delete({
      where: { id: closureId },
    })

    emitAdminTimeSlotsInvalidations(getIO())
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "بستن بخش یافت نشد" },
        { status: 404 }
      )
    }
    console.error("Delete closure error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در حذف بستن بخش" },
      { status: 500 }
    )
  }
}
