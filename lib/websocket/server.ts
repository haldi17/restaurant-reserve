import { Server as HTTPServer } from "http"
import { Server as SocketIOServer } from "socket.io"
import { verifyToken } from "@/lib/auth/jwt"

let io: SocketIOServer | null = null

export function initializeWebSocket(server: HTTPServer) {
  if (io) {
    return io
  }

  io = new SocketIOServer(server, {
    cors: {
      origin: process.env.NEXTAUTH_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
    path: "/api/websocket",
  })

  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "")
    
    if (!token) {
      return next(new Error("Authentication error"))
    }

    const payload = verifyToken(token)
    if (!payload) {
      return next(new Error("Invalid token"))
    }

    socket.data.user = payload
    next()
  })

  io.on("connection", (socket) => {
    console.log(`User connected: ${socket.data.user.userId}`)

    // Join room based on user role
    if (socket.data.user.role === "staff" || socket.data.user.role === "admin") {
      socket.join("staff")
    }

    socket.on("disconnect", () => {
      console.log(`User disconnected: ${socket.data.user.userId}`)
    })
  })

  return io
}

export function getIO(): SocketIOServer | null {
  return io
}

export function emitReservationUpdate(event: string, data: any) {
  if (io) {
    io.to("staff").emit(event, data)
  }
}
