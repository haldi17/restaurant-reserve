import { Server as SocketIOServer } from "socket.io"
import { getIO } from "./server"

/**
 * Centralized function to emit WebSocket query invalidations for reservation changes.
 * Ensures all relevant queries are invalidated when reservations are created, updated, or cancelled.
 * If io is null, uses getIO() so it works after Next.js module reloads.
 */
export function emitReservationInvalidations(
  io: SocketIOServer | null | undefined,
  sectionId?: string | null
) {
  const socketIO = io ?? getIO()
  if (!socketIO) {
    console.error("[WebSocket] Cannot emit invalidations: io is null. Real-time updates will not run.")
    return
  }

  console.log("[WebSocket] Emitting reservation invalidations", { sectionId })

  const toEmit: { room: string; queryKey: (string | number)[] }[] = [
    { room: "staff", queryKey: ["staff", "reservations"] },
    { room: "staff", queryKey: ["reservations", "floor-plan"] },
    { room: "staff", queryKey: ["table-availability"] },
    { room: "staff", queryKey: ["section-floor-plan"] },
    { room: "admin", queryKey: ["admin", "reservations"] },
    { room: "admin", queryKey: ["admin", "stats"] },
    { room: "admin", queryKey: ["admin", "recent-reservations"] },
    { room: "broadcast", queryKey: ["reservation"] },
    { room: "broadcast", queryKey: ["customer-club", "reservations"] },
  ]
  if (sectionId) {
    const sectionRoom = `staff:section:${sectionId}`
    toEmit.push(
      { room: sectionRoom, queryKey: ["staff", "reservations"] },
      { room: sectionRoom, queryKey: ["reservations", "floor-plan"] },
      { room: sectionRoom, queryKey: ["table-availability"] },
      { room: sectionRoom, queryKey: ["section-floor-plan"] }
    )
    console.log("[WebSocket] Also emitting to section room:", sectionRoom)
  }

  try {
    for (const { room, queryKey } of toEmit) {
      const keyStr = JSON.stringify(queryKey)
      if (room === "broadcast") {
        socketIO.emit("query:invalidate", { queryKey })
        console.log("[WebSocket] Emitted query:invalidate (broadcast) queryKey:", keyStr)
      } else {
        socketIO.to(room).emit("query:invalidate", { queryKey })
        console.log("[WebSocket] Emitted query:invalidate to room", room, "queryKey:", keyStr)
      }
    }
    console.log("[WebSocket] Invalidations emitted successfully")
  } catch (err) {
    console.error("[WebSocket] Error emitting invalidations:", err)
  }
}
