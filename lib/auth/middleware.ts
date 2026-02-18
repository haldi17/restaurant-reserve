import { NextRequest, NextResponse } from "next/server"
import { verifyToken, JWTPayload } from "./jwt"
import { UserRole } from "@prisma/client"

export interface AuthRequest extends NextRequest {
  user?: JWTPayload
}

export function getAuthToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization")
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.substring(7)
  }
  
  // Also check cookies
  const token = request.cookies.get("auth-token")?.value
  return token || null
}

export function requireAuth(
  handler: (req: AuthRequest, context?: any) => Promise<NextResponse>,
  allowedRoles?: UserRole[]
) {
  return async (req: NextRequest, context?: any) => {
    const token = getAuthToken(req)
    
    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const payload = verifyToken(token)
    
    if (!payload) {
      return NextResponse.json(
        { error: "Invalid token" },
        { status: 401 }
      )
    }

    if (allowedRoles && !allowedRoles.includes(payload.role)) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      )
    }

    const authReq = req as AuthRequest
    authReq.user = payload

    return handler(authReq, context)
  }
}
