import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"

export async function GET(request: NextRequest) {
  const token = getAuthToken(request)
  
  if (!token) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    )
  }

  // Return the token for WebSocket authentication
  // This allows the client to pass it explicitly in the auth object
  return NextResponse.json({ token })
}
