import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

function getOrderBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")
  if (typeof process.env.VERCEL_URL === "string") return `https://${process.env.VERCEL_URL}`
  return "http://localhost:3000"
}

export async function GET(request: NextRequest) {
  try {
    const token = getAuthToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || payload.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const { searchParams } = new URL(request.url)
    const tableId = searchParams.get("tableId")
    if (!tableId) {
      return NextResponse.json({ error: "tableId required" }, { status: 400 })
    }

    const table = await prisma.table.findUnique({
      where: { id: tableId, isActive: true },
    })
    if (!table) {
      return NextResponse.json({ error: "میز یافت نشد" }, { status: 404 })
    }

    const orderUrl = `${getOrderBaseUrl()}/order/t/${tableId}`
    const QRCode = await import("qrcode")
    const pngBuffer = await QRCode.default.toBuffer(orderUrl, {
      type: "png",
      width: 280,
      margin: 2,
    })

    const download = searchParams.get("download") === "1"
    const headers: Record<string, string> = {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=3600",
    }
    if (download) {
      const name = `qr-${table.name.replace(/\s+/g, "-")}.png`
      headers["Content-Disposition"] = `attachment; filename="${name}"`
    }

    return new NextResponse(pngBuffer, { headers })
  } catch (error: any) {
    console.error("[GET /api/admin/table-qr]", error)
    return NextResponse.json(
      { error: error?.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
