import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { z } from "zod"

const feedbackSchema = z.object({
  feedback: z.string().min(1),
  rating: z.number().min(1).max(5),
})

/** POST feedback and rating for the current client (stored in CustomerClub for the user). */
export async function POST(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const body = await request.json()
    const validationResult = feedbackSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "اطلاعات نامعتبر" },
        { status: 400 }
      )
    }

    const { feedback, rating } = validationResult.data

    await prisma.customerClub.upsert({
      where: { userId: payload.userId },
      update: {
        feedback,
        rating,
      },
      create: {
        userId: payload.userId,
        feedback,
        rating,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Submit feedback error:", error)
    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    )
  }
}
