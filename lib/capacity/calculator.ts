import { prisma } from "@/lib/db/prisma"
import {
  dayBounds,
  DbClient,
  OCCUPYING_RESERVATION_STATUSES,
} from "@/lib/reservations/occupancy"
import { DEFAULT_VENUE_TIME_ZONE } from "@/lib/dates"

export interface CapacityCheckResult {
  available: boolean
  availableCapacity: number
  bookedGuests: number
  maxCapacity: number
  minCapacity: number
}

function client(db?: DbClient): DbClient {
  return db ?? prisma
}

export async function checkSectionCapacity(
  sectionId: string,
  date: Date,
  sans: string,
  requestedGuests: number,
  tableId?: string | null,
  db?: DbClient,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): Promise<CapacityCheckResult> {
  const prismaClient = client(db)
  const section = await prismaClient.section.findUnique({
    where: { id: sectionId },
    include: {
      tables: {
        where: { isActive: true },
      },
      location: { select: { timeZone: true } },
    },
  })

  if (!section) {
    throw new Error("Section not found")
  }

  const zone = section.location?.timeZone || timeZone
  const { startOfDay, endOfDay } = dayBounds(date, zone)

  if (tableId) {
    const table = section.tables.find((t) => t.id === tableId)
    if (!table) {
      return {
        available: false,
        availableCapacity: 0,
        bookedGuests: 0,
        maxCapacity: section.maxCapacity,
        minCapacity: section.minCapacity,
      }
    }

    const tableMaxCapacity = table.maxCapacity || table.capacity
    if (tableMaxCapacity < requestedGuests) {
      return {
        available: false,
        availableCapacity: 0,
        bookedGuests: 0,
        maxCapacity: section.maxCapacity,
        minCapacity: section.minCapacity,
      }
    }

    const existingReservation = await prismaClient.reservation.findFirst({
      where: {
        tableId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
        sans,
        status: {
          in: OCCUPYING_RESERVATION_STATUSES,
        },
      },
    })

    if (existingReservation) {
      return {
        available: false,
        availableCapacity: 0,
        bookedGuests: table.capacity,
        maxCapacity: section.maxCapacity,
        minCapacity: section.minCapacity,
      }
    }

    return {
      available: true,
      availableCapacity: tableMaxCapacity,
      bookedGuests: 0,
      maxCapacity: section.maxCapacity,
      minCapacity: section.minCapacity,
    }
  }

  const reservations = await prismaClient.reservation.findMany({
    where: {
      sectionId,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      sans,
      status: {
        in: OCCUPYING_RESERVATION_STATUSES,
      },
    },
    select: {
      guestCount: true,
      tableId: true,
    },
  })

  const bookedTableIds = new Set(
    reservations.filter((r) => r.tableId).map((r) => r.tableId)
  )

  const availableTables = section.tables.filter((table) => {
    const tableMaxCapacity = table.maxCapacity || table.capacity
    return !bookedTableIds.has(table.id) && tableMaxCapacity >= requestedGuests
  })

  const totalAvailableCapacity = availableTables.reduce(
    (sum, table) => sum + (table.maxCapacity || table.capacity),
    0
  )

  const bookedGuests = reservations.reduce((sum, r) => sum + r.guestCount, 0)

  const effectiveMaxCapacity =
    section.tables.length > 0
      ? section.tables.reduce((sum, t) => sum + (t.maxCapacity || t.capacity), 0)
      : section.maxCapacity

  const availableCapacity =
    section.tables.length > 0
      ? totalAvailableCapacity
      : section.maxCapacity - bookedGuests

  const available =
    availableCapacity >= requestedGuests && requestedGuests >= section.minCapacity

  return {
    available,
    availableCapacity,
    bookedGuests,
    maxCapacity: effectiveMaxCapacity,
    minCapacity: section.minCapacity,
  }
}

export async function findAvailableTableForGuests(
  sectionId: string,
  date: Date,
  sans: string,
  requestedGuests: number,
  db?: DbClient,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): Promise<string | null> {
  const prismaClient = client(db)
  const section = await prismaClient.section.findUnique({
    where: { id: sectionId },
    include: {
      tables: {
        where: { isActive: true },
      },
      location: { select: { timeZone: true } },
    },
  })

  if (!section || section.tables.length === 0) return null

  const zone = section.location?.timeZone || timeZone
  const { startOfDay, endOfDay } = dayBounds(date, zone)

  const reservations = await prismaClient.reservation.findMany({
    where: {
      sectionId,
      date: { gte: startOfDay, lte: endOfDay },
      sans,
      status: { in: OCCUPYING_RESERVATION_STATUSES },
    },
    select: { tableId: true },
  })

  const bookedTableIds = new Set(
    reservations.filter((r) => r.tableId).map((r) => r.tableId) as string[]
  )

  const tablesThatFit = section.tables
    .filter((table) => {
      const tableMaxCapacity = table.maxCapacity || table.capacity
      return !bookedTableIds.has(table.id) && tableMaxCapacity >= requestedGuests
    })
    .map((table) => ({
      id: table.id,
      capacity: table.maxCapacity ?? table.capacity,
    }))
    .sort((a, b) => a.capacity - b.capacity)

  return tablesThatFit.length > 0 ? tablesThatFit[0].id : null
}

export async function checkTotalHallCapacity(
  date: Date,
  sans: string,
  requestedGuests: number,
  db?: DbClient,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): Promise<{ available: boolean; totalAvailable: number; totalBooked: number }> {
  const prismaClient = client(db)
  const { startOfDay, endOfDay } = dayBounds(date, timeZone)

  const sections = await prismaClient.section.findMany({
    where: { isActive: true },
  })

  const totalMaxCapacity = sections.reduce((sum, s) => sum + s.maxCapacity, 0)
  const totalMinCapacity = sections.reduce((sum, s) => sum + s.minCapacity, 0)

  const reservations = await prismaClient.reservation.findMany({
    where: {
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      sans,
      status: {
        in: OCCUPYING_RESERVATION_STATUSES,
      },
    },
    select: {
      guestCount: true,
    },
  })

  const totalBooked = reservations.reduce((sum, r) => sum + r.guestCount, 0)
  const totalAvailable = totalMaxCapacity - totalBooked

  return {
    available:
      totalAvailable >= requestedGuests && requestedGuests >= totalMinCapacity,
    totalAvailable,
    totalBooked,
  }
}
