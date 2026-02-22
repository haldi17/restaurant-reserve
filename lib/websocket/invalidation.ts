import { Server as SocketIOServer } from "socket.io"
import { getIO } from "./server"

type QueryKey = (string | number)[]

function emitToRooms(
  socketIO: SocketIOServer,
  rooms: string[],
  queryKey: QueryKey,
  options?: { broadcast?: boolean }
) {
  const keyStr = JSON.stringify(queryKey)
  for (const room of rooms) {
    if (options?.broadcast && room === "broadcast") {
      socketIO.emit("query:invalidate", { queryKey })
    } else {
      socketIO.to(room).emit("query:invalidate", { queryKey })
    }
  }
}

/**
 * Emit query invalidations to given rooms. Used by domain-specific emitters.
 */
export function emitQueryInvalidation(
  io: SocketIOServer | null | undefined,
  rooms: string[],
  queryKey: QueryKey,
  options?: { broadcast?: boolean }
) {
  const socketIO = io ?? getIO()
  if (!socketIO) return
  emitToRooms(socketIO, rooms, queryKey, options)
}

/**
 * Reservation changes: staff, admin, and client-facing reservation/my-reservations.
 */
export function emitReservationInvalidations(
  io: SocketIOServer | null | undefined,
  sectionId?: string | null
) {
  const socketIO = io ?? getIO()
  if (!socketIO) return

  const toEmit: { rooms: string[]; queryKey: QueryKey; broadcast?: boolean }[] = [
    { rooms: ["staff"], queryKey: ["staff", "reservations"] },
    { rooms: ["staff"], queryKey: ["reservations", "floor-plan"] },
    { rooms: ["staff"], queryKey: ["table-availability"] },
    { rooms: ["staff"], queryKey: ["section-floor-plan"] },
    { rooms: ["admin"], queryKey: ["admin", "reservations"] },
    { rooms: ["admin"], queryKey: ["admin", "stats"] },
    { rooms: ["admin"], queryKey: ["admin", "recent-reservations"] },
    { rooms: ["admin"], queryKey: ["admin", "reports"] },
    { rooms: ["broadcast"], queryKey: ["reservation"], broadcast: true },
    { rooms: ["broadcast"], queryKey: ["client", "reservations"], broadcast: true },
    { rooms: ["broadcast"], queryKey: ["my-reservations"], broadcast: true },
  ]
  if (sectionId) {
    toEmit.push(
      { rooms: [`staff:section:${sectionId}`], queryKey: ["staff", "reservations"] },
      { rooms: [`staff:section:${sectionId}`], queryKey: ["reservations", "floor-plan"] },
      { rooms: [`staff:section:${sectionId}`], queryKey: ["table-availability"] },
      { rooms: [`staff:section:${sectionId}`], queryKey: ["section-floor-plan"] }
    )
  }
  for (const { rooms, queryKey, broadcast } of toEmit) {
    emitToRooms(socketIO, rooms, queryKey, { broadcast })
  }
}

/**
 * Order changes: kitchen, staff, admin, pos (tables list, table orders, checkout/bill).
 */
export function emitOrderInvalidations(
  io: SocketIOServer | null | undefined,
  options?: { sectionId?: string | null; tableId?: string | null }
) {
  const socketIO = io ?? getIO()
  if (!socketIO) return

  const { sectionId, tableId } = options ?? {}
  const toEmit: { rooms: string[]; queryKey: QueryKey }[] = [
    { rooms: ["kitchen"], queryKey: ["kitchen", "orders"] },
    { rooms: ["staff", "admin", "pos"], queryKey: ["pos", "tables"] },
    { rooms: ["staff", "admin", "pos"], queryKey: ["pos", "checkout"] },
  ]
  if (sectionId) {
    toEmit.push({ rooms: [`staff:section:${sectionId}`], queryKey: ["pos", "tables"] })
  }
  if (tableId) {
    toEmit.push(
      { rooms: ["staff", "admin", "pos"], queryKey: ["pos", "tables", tableId, "orders"] }
    )
    if (sectionId) {
      toEmit.push({ rooms: [`staff:section:${sectionId}`], queryKey: ["pos", "tables", tableId, "orders"] })
    }
  }
  for (const { rooms, queryKey } of toEmit) {
    emitToRooms(socketIO, rooms, queryKey)
  }
}

/** Admin: staff list, sections-all, locations (used by admin staff, pos, kitchen pages). */
export function emitAdminStaffInvalidations(io: SocketIOServer | null | undefined) {
  const socketIO = io ?? getIO()
  if (!socketIO) return
  emitToRooms(socketIO, ["admin"], ["admin", "staff"])
  emitToRooms(socketIO, ["admin"], ["admin", "sections-all"])
  emitToRooms(socketIO, ["admin"], ["admin", "locations"])
}

/** Admin: locations list. */
export function emitAdminLocationsInvalidations(io: SocketIOServer | null | undefined) {
  const socketIO = io ?? getIO()
  if (!socketIO) return
  emitToRooms(socketIO, ["admin"], ["admin", "locations"])
  emitToRooms(socketIO, ["admin"], ["sections"])
  emitToRooms(socketIO, ["admin"], ["locations"])
}

/** Admin: sections (and section-closures, time-slots, floor-plan). */
export function emitAdminSectionsInvalidations(io: SocketIOServer | null | undefined) {
  const socketIO = io ?? getIO()
  if (!socketIO) return
  emitToRooms(socketIO, ["admin"], ["admin", "sections"])
  emitToRooms(socketIO, ["admin"], ["admin", "sections", ""])
  emitToRooms(socketIO, ["admin"], ["admin", "section-closures"])
  emitToRooms(socketIO, ["admin"], ["admin", "all-section-closures"])
  emitToRooms(socketIO, ["admin"], ["sections"])
  emitToRooms(socketIO, ["admin", "staff"], ["section-floor-plan"])
}