"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useWebSocket } from "./useWebSocket"

/** Prefix for client logs so you can filter in DevTools */
const LOG_PREFIX = "[WebSocket Invalidation]"

/**
 * Hook to handle WebSocket-based React Query invalidation.
 * Listens for "query:invalidate" events and invalidates matching query keys.
 * Logs received keys and which React Query keys are invalidated (visible in browser console).
 */
export function useWebSocketQueryInvalidation() {
  const { socket } = useWebSocket()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!socket) {
      console.log(LOG_PREFIX, "No socket — query invalidation disabled")
      return
    }

    console.log(LOG_PREFIX, "Listener attached", { connected: socket.connected })

    const handleQueryInvalidation = (data: { queryKey?: (string | number)[] }) => {
      const queryKey = data?.queryKey
      if (!queryKey || !Array.isArray(queryKey)) {
        console.warn(LOG_PREFIX, "Invalid payload (expected queryKey array):", data)
        return
      }

      const keyLabel = JSON.stringify(queryKey)
      console.log(LOG_PREFIX, "Received invalidation → queryKey:", keyLabel)

      // Find cache entries that match this prefix (for logging)
      const cache = queryClient.getQueryCache()
      const allQueries = cache.getAll()
      const matching = allQueries.filter((q) => {
        const k = q.queryKey
        if (k.length < queryKey.length) return false
        for (let i = 0; i < queryKey.length; i++) {
          if (k[i] !== queryKey[i]) return false
        }
        return true
      })
      const matchingKeys = matching.map((q) => q.queryKey)
      console.log(
        LOG_PREFIX,
        "React Query will invalidate (prefix match):",
        matchingKeys.length ? matchingKeys : "(no matching queries in cache)"
      )
      if (matchingKeys.length > 0) {
        console.log(LOG_PREFIX, "Matching query keys:", matchingKeys.map((k) => JSON.stringify(k)))
      }

      queryClient.invalidateQueries({ queryKey, exact: false })
      queryClient.refetchQueries({ queryKey, exact: false, type: "active" })

      console.log(LOG_PREFIX, "Done — invalidated & refetched for queryKey:", keyLabel)
    }

    socket.on("query:invalidate", handleQueryInvalidation)

    return () => {
      console.log(LOG_PREFIX, "Listener removed")
      socket.off("query:invalidate", handleQueryInvalidation)
    }
  }, [socket, queryClient])
}
