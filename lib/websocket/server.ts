import { Server as HTTPServer } from "http"
import { Server as SocketIOServer } from "socket.io"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"

// Persist WebSocket server in global to survive Next.js dev mode module reloads
// (fixes "module context isolation" where API routes get a fresh module and io was null)
declare global {
  var __ws_io__: SocketIOServer | null | undefined
}

export function initializeWebSocket(server: HTTPServer) {
  const existing = global.__ws_io__
  if (existing) {
    console.log("[WebSocket] Reusing existing server instance (global)")
    return existing
  }

  const io = new SocketIOServer(server, {
    cors: {
      origin: process.env.NEXTAUTH_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
    path: "/api/websocket",
  })

  io.use((socket, next) => {
    // Try to get token from multiple sources:
    // 1. Auth object (for clients that send it explicitly)
    // 2. Authorization header
    // 3. Cookie (for HTTP-only cookies)
    let token = socket.handshake.auth?.token || 
                socket.handshake.headers.authorization?.replace("Bearer ", "")
    
    // If no token found, try to get it from cookies
    if (!token && socket.handshake.headers.cookie) {
      const cookieString = socket.handshake.headers.cookie
      // Parse cookies properly
      const cookies: Record<string, string> = {}
      cookieString.split(';').forEach((cookie: string) => {
        const trimmed = cookie.trim()
        const equalIndex = trimmed.indexOf('=')
        if (equalIndex > 0) {
          const key = trimmed.substring(0, equalIndex).trim()
          const value = trimmed.substring(equalIndex + 1).trim()
          if (key && value) {
            try {
              cookies[key] = decodeURIComponent(value)
            } catch {
              cookies[key] = value
            }
          }
        }
      })
      
      // Try different cookie name variations
      token = cookies['auth-token'] || cookies['auth-token='] || cookies['auth_token']
      
      // Debug logging
      if (!token && Object.keys(cookies).length > 0) {
        console.log("WebSocket auth: Cookies found but no auth-token", {
          cookieKeys: Object.keys(cookies),
          hasAuth: !!socket.handshake.auth,
          hasAuthHeader: !!socket.handshake.headers.authorization,
        })
      }
    }
    
    if (!token) {
      return next(new Error("Authentication error: No token provided"))
    }

    try {
      const payload = verifyToken(token)
      if (!payload) {
        console.error("WebSocket auth error: Invalid token")
        return next(new Error("Invalid token"))
      }

      socket.data.user = payload
      next()
    } catch (error) {
      console.error("WebSocket auth error:", error)
      return next(new Error("Authentication error"))
    }
  })

  // Store in global so getIO() works after API route module reloads
  global.__ws_io__ = io

  io.on("connection", async (socket) => {
    console.log(`User connected: ${socket.data.user.userId}`)

    // Join room based on user role
    if (socket.data.user.role === "staff" || socket.data.user.role === "admin") {
      socket.join("staff")
    }

    // Admin also joins admin room
    if (socket.data.user.role === "admin") {
      socket.join("admin")
    }

    // Kitchen role joins kitchen room for order invalidations
    if (socket.data.user.role === "kitchen") {
      socket.join("kitchen")
    }

    // POS role joins pos room for real-time tables/orders/checkout
    if (socket.data.user.role === "pos") {
      socket.join("pos")
    }

    // Staff join section-specific rooms for their assigned sections
    if (socket.data.user.role === "staff") {
      try {
        const assignments = await prisma.staffSectionAssignment.findMany({
          where: { staffId: socket.data.user.userId },
          select: { sectionId: true },
        })

        assignments.forEach((assignment) => {
          socket.join(`staff:section:${assignment.sectionId}`)
        })
      } catch (error) {
        console.error("Error joining section rooms:", error)
      }
    }

    socket.on("disconnect", () => {
      console.log(`User disconnected: ${socket.data.user.userId}`)
    })
  })

  console.log("[WebSocket] Server initialized and stored in global")
  return io
}

export function getIO(): SocketIOServer | null {
  // Prefer global so API routes see the instance after module reloads
  const instance = global.__ws_io__ ?? null
  if (!instance) {
    console.warn("[WebSocket] getIO() returned null — server may not be initialized or module was reloaded")
  }
  return instance
}

export function emitReservationUpdate(event: string, data: unknown) {
  const io = getIO()
  if (io) {
    io.to("staff").emit(event, data)
  }
}
