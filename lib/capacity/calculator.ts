import { prisma } from "@/lib/db/prisma"

export interface CapacityCheckResult {
  available: boolean
  availableCapacity: number
  bookedGuests: number
  maxCapacity: number
  minCapacity: number
}

export async function checkSectionCapacity(
  sectionId: string,
  date: Date,
  sans: string,
  requestedGuests: number,
  tableId?: string | null
): Promise<CapacityCheckResult> {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: {
      tables: {
        where: { isActive: true },
      },
    },
  })

  if (!section) {
    throw new Error("Section not found")
  }

  const startOfDay = new Date(date)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(date)
  endOfDay.setHours(23, 59, 59, 999)

  // If specific table is requested, check table availability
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

    // Check if table has enough capacity (use maxCapacity if available, otherwise capacity)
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

    // Check if table is already reserved
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        tableId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
        sans,
        status: {
          in: ["pending", "confirmed"],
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

    // Table is available
    return {
      available: true,
      availableCapacity: tableMaxCapacity,
      bookedGuests: 0,
      maxCapacity: section.maxCapacity,
      minCapacity: section.minCapacity,
    }
  }

  // No specific table - check section capacity based on available tables
  // Get all confirmed/pending reservations for this section, date, and sans
  const reservations = await prisma.reservation.findMany({
    where: {
      sectionId,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      sans,
      status: {
        in: ["pending", "confirmed"],
      },
    },
    select: {
      guestCount: true,
      tableId: true,
    },
  })

  // Calculate capacity based on tables
  const bookedTableIds = new Set(
    reservations.filter((r) => r.tableId).map((r) => r.tableId)
  )
  
  // Find available tables that can accommodate requested guests
  const availableTables = section.tables.filter(
    (table) => {
      const tableMaxCapacity = table.maxCapacity || table.capacity
      return !bookedTableIds.has(table.id) && tableMaxCapacity >= requestedGuests
    }
  )

  // Calculate total capacity from available tables (use maxCapacity if available)
  const totalAvailableCapacity = availableTables.reduce(
    (sum, table) => sum + (table.maxCapacity || table.capacity),
    0
  )

  const bookedGuests = reservations.reduce((sum, r) => sum + r.guestCount, 0)
  
  // Use table-based capacity if tables exist, otherwise fall back to section capacity
  // Use maxCapacity for tables if available
  const effectiveMaxCapacity = section.tables.length > 0
    ? section.tables.reduce((sum, t) => sum + (t.maxCapacity || t.capacity), 0)
    : section.maxCapacity

  const availableCapacity = section.tables.length > 0
    ? totalAvailableCapacity
    : section.maxCapacity - bookedGuests

  const available = availableCapacity >= requestedGuests && requestedGuests >= section.minCapacity

  return {
    available,
    availableCapacity,
    bookedGuests,
    maxCapacity: effectiveMaxCapacity,
    minCapacity: section.minCapacity,
  }
}

/**
 * Find an available table in the section that can fit the requested guests
 * for the given date and sans. Prefers the smallest table that fits.
 * Returns table id or null if none available.
 */
export async function findAvailableTableForGuests(
  sectionId: string,
  date: Date,
  sans: string,
  requestedGuests: number
): Promise<string | null> {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: {
      tables: {
        where: { isActive: true },
      },
    },
  })

  if (!section || section.tables.length === 0) return null

  const startOfDay = new Date(date)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(date)
  endOfDay.setHours(23, 59, 59, 999)

  const reservations = await prisma.reservation.findMany({
    where: {
      sectionId,
      date: { gte: startOfDay, lte: endOfDay },
      sans,
      status: { in: ["pending", "confirmed"] },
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
  requestedGuests: number
): Promise<{ available: boolean; totalAvailable: number; totalBooked: number }> {
  const startOfDay = new Date(date)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(date)
  endOfDay.setHours(23, 59, 59, 999)

  // Get all sections
  const sections = await prisma.section.findMany({
    where: { isActive: true },
  })

  const totalMaxCapacity = sections.reduce((sum, s) => sum + s.maxCapacity, 0)
  const totalMinCapacity = sections.reduce((sum, s) => sum + s.minCapacity, 0)

  // Get all reservations for this date and sans
  const reservations = await prisma.reservation.findMany({
    where: {
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      sans,
      status: {
        in: ["pending", "confirmed"],
      },
    },
    select: {
      guestCount: true,
    },
  })

  const totalBooked = reservations.reduce((sum, r) => sum + r.guestCount, 0)
  const totalAvailable = totalMaxCapacity - totalBooked

  return {
    available: totalAvailable >= requestedGuests && requestedGuests >= totalMinCapacity,
    totalAvailable,
    totalBooked,
  }
}
