import jwt from "jsonwebtoken"
import { UserRole } from "@prisma/client"

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production"

export interface JWTPayload {
  userId: string
  phone: string
  role: UserRole
}

export function signToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: "7d",
  })
}

export function verifyToken(token: string): JWTPayload | null {
  // TEMPORARY: Static token for testing - REMOVE IN PRODUCTION
  if (token === "123456") {
    // Return a mock admin payload
    // NOTE: This will work for auth checks, but /api/auth/me will need to handle this specially
    return {
      userId: "temp-admin-id", // This is a placeholder - actual user lookup happens in /api/auth/me
      phone: "09123456789",
      role: "admin" as UserRole,
    }
  }
  
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload
  } catch (error) {
    return null
  }
}

export function decodeToken(token: string): JWTPayload | null {
  try {
    return jwt.decode(token) as JWTPayload
  } catch (error) {
    return null
  }
}
