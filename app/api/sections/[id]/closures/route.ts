import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { z } from "zod"
import { getIO } from "@/lib/websocket/server"
import { emitAdminTimeSlotsInvalidations } from "@/lib/websocket/invalidation"

const createClosureSchema = z.object({
  date: z.string().datetime(),
  sans: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
})

// GET - Get closures for a section
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = params instanceof Promise ? await params : params
    const { id: sectionId } = resolvedParams

    const closures = await prisma.sectionClosure.findMany({
      where: { sectionId },
      orderBy: { date: "desc" },
    })

    return NextResponse.json({ closures })
  } catch (error: any) {
    console.error("Get closures error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}

// POST - Create closure
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = params instanceof Promise ? await params : params
    const { id: sectionId } = resolvedParams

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
    const validationResult = createClosureSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { date, sans, reason } = validationResult.data

    // Verify section exists
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
    })

    if (!section) {
      return NextResponse.json(
        { error: "بخش یافت نشد" },
        { status: 404 }
      )
    }

    const closure = await prisma.sectionClosure.create({
      data: {
        sectionId,
        date: new Date(date),
        sans: sans || null,
        reason: reason || null,
      },
    })

    emitAdminTimeSlotsInvalidations(getIO())
    return NextResponse.json({ closure })
  } catch (error: any) {
    console.error("Create closure error:", error)
    return NextResponse.json(
      { error: error.message || "خطا در ایجاد بستن بخش" },
      { status: 500 }
    )
  }
}
