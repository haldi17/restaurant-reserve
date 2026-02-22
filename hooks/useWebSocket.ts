"use client"

import { useEffect, useState } from "react"
import { io, Socket } from "socket.io-client"
import { useAuth } from "./useAuth"
import axios from "axios"

export function useWebSocket() {
  const { user, isAuthenticated } = useAuth()
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    // Don't connect if not authenticated or no user
    if (!isAuthenticated || !user) {
      return
    }

    // Connect for staff, admin, kitchen, and pos (real-time orders, reservations, admin data)
    if (user.role !== "staff" && user.role !== "admin" && user.role !== "kitchen" && user.role !== "pos") {
      return
    }

    // Fetch token from API endpoint (which reads from HTTP-only cookie)
    let socketInstance: Socket | null = null
    
    const connectWebSocket = async () => {
      try {
        // Get token from API (reads from HTTP-only cookie)
        const response = await axios.get("/api/auth/websocket-token", {
          withCredentials: true,
        })
        const { token } = response.data

        if (!token) {
          console.warn("WebSocket: No token received, skipping connection")
          return
        }

        // Create socket with token in auth object
        socketInstance = io(process.env.NEXT_PUBLIC_WS_URL || "http://localhost:3000", {
          path: "/api/websocket",
          auth: {
            token: token,
          },
          transports: ["websocket", "polling"],
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionAttempts: 5,
          reconnectionDelayMax: 5000,
          timeout: 20000,
          withCredentials: true,
          autoConnect: true,
        })

        socketInstance.on("connect", () => {
          console.log("WebSocket connected")
          setIsConnected(true)
        })

        socketInstance.on("disconnect", () => {
          console.log("WebSocket disconnected")
          setIsConnected(false)
        })

        socketInstance.on("connect_error", (error) => {
          console.error("WebSocket connection error:", error)
          setIsConnected(false)
        })

        setSocket(socketInstance)
      } catch (error: any) {
        console.error("WebSocket: Failed to get token or connect", error)
        setIsConnected(false)
      }
    }

    connectWebSocket()

    return () => {
      // Cleanup: close socket if it exists
      setSocket((currentSocket) => {
        if (currentSocket) {
          currentSocket.close()
        }
        return null
      })
    }
  }, [isAuthenticated, user])

  return { socket, isConnected }
}
