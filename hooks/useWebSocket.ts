"use client"

import { useEffect, useState } from "react"
import { io, Socket } from "socket.io-client"
import { useAuth } from "./useAuth"

export function useWebSocket() {
  const { user, isAuthenticated } = useAuth()
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    if (!isAuthenticated || !user) {
      return
    }

    // Only connect for staff and admin
    if (user.role !== "staff" && user.role !== "admin") {
      return
    }

    const newSocket = io(process.env.NEXT_PUBLIC_WS_URL || "http://localhost:3000", {
      path: "/api/websocket",
      auth: {
        token: typeof window !== "undefined" ? localStorage.getItem("auth-token") : null,
      },
      transports: ["websocket", "polling"],
    })

    newSocket.on("connect", () => {
      console.log("WebSocket connected")
      setIsConnected(true)
    })

    newSocket.on("disconnect", () => {
      console.log("WebSocket disconnected")
      setIsConnected(false)
    })

    newSocket.on("connect_error", (error) => {
      console.error("WebSocket connection error:", error)
      setIsConnected(false)
    })

    setSocket(newSocket)

    return () => {
      newSocket.close()
    }
  }, [isAuthenticated, user])

  return { socket, isConnected }
}
