import { prisma } from "@/lib/db/prisma"
import { generateLocationTimeSlots, getOpeningHoursForDay } from "./generator"

export interface TimeSlotFilter {
  date?: Date
  locationId?: string
  sectionId?: string
}

export interface TimeSlotInfo {
  sans: string
  isAvailable: boolean
  isClosed: boolean
  reason?: string
}

/**
 * Resolves time slots with availability information (including closures)
 * Returns all slots but marks closed ones as unavailable
 */
export async function resolveTimeSlotsWithAvailability(
  filter: TimeSlotFilter
): Promise<TimeSlotInfo[]> {
  const { date, locationId, sectionId } = filter

  if (!date) {
    return []
  }

  // Get closure information if we have a section
  const closures: Array<{ sans: string | null; reason: string | null }> = []
  if (sectionId) {
    const startOfDay = new Date(date)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(date)
    endOfDay.setHours(23, 59, 59, 999)
    
    const closureRecords = await prisma.sectionClosure.findMany({
      where: {
        sectionId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      select: { sans: true, reason: true },
    })
    closures.push(...closureRecords)
  }

  // Check if entire day is closed
  const isDayClosed = closures.some((c) => c.sans === null)
  const fullDayClosure = closures.find((c) => c.sans === null)

  // Create map of closed slots
  const closedSlotsMap = new Map<string, string | null>()
  closures.forEach((closure) => {
    if (closure.sans !== null) {
      closedSlotsMap.set(closure.sans, closure.reason || null)
    }
  })

  // Get all possible slots (generate from location opening hours if available)
  const allSlotsSet = new Set<string>()
  
  if (locationId) {
    const location = await prisma.location.findUnique({
      where: { id: locationId },
      select: { openingHours: true, slotInterval: true },
    })
    
    if (location?.openingHours) {
      const { generateLocationTimeSlots } = await import("./generator")
      const generatedSlots = generateLocationTimeSlots(
        location.openingHours as any,
        location.slotInterval || 60,
        date
      )
      generatedSlots.forEach(s => allSlotsSet.add(s))
    }
  }
  
  // Also add database slots (using same priority logic as resolveTimeSlots)
  const dbSlots = await prisma.timeSlot.findMany({
    where: {
      isActive: true,
      ...(sectionId ? { sectionId } : {}),
      ...(locationId && !sectionId ? { locationId, sectionId: null } : {}),
      ...(date ? {
        OR: [
          {
            date: {
              gte: (() => {
                const d = new Date(date)
                d.setHours(0, 0, 0, 0)
                return d
              })(),
              lte: (() => {
                const d = new Date(date)
                d.setHours(23, 59, 59, 999)
                return d
              })(),
            },
          },
          { date: null },
        ],
      } : { date: null }),
    },
    select: { sans: true },
  })
  
  dbSlots.forEach(slot => allSlotsSet.add(slot.sans))
  
  const allSlots = Array.from(allSlotsSet).sort()

  // Return slots with availability info
  return allSlots.map((sans) => {
    const isClosed = isDayClosed || closedSlotsMap.has(sans)
    const reason = isDayClosed 
      ? fullDayClosure?.reason || "این بخش برای این تاریخ بسته است"
      : closedSlotsMap.get(sans) || undefined

    return {
      sans,
      isAvailable: !isClosed,
      isClosed,
      reason,
    }
  })
}

/**
 * Resolves available time slots based on priority:
 * 1. Specific date + section (highest priority)
 * 2. Specific date + location
 * 3. Specific date (global)
 * 4. Default + section
 * 5. Default + location
 * 6. Default (global)
 */
export async function resolveTimeSlots(filter: TimeSlotFilter): Promise<string[]> {
  const { date, locationId, sectionId } = filter

  const timeSlots = new Set<string>()

  // Priority 1: Specific date + section
  if (date && sectionId) {
    const slots = await prisma.timeSlot.findMany({
      where: {
        sectionId,
        date: {
          gte: new Date(date.setHours(0, 0, 0, 0)),
          lt: new Date(date.setHours(23, 59, 59, 999)),
        },
        isActive: true,
      },
      select: { sans: true },
    })
    slots.forEach((slot) => timeSlots.add(slot.sans))
  }

  // Priority 2: Specific date + location
  if (date && locationId && timeSlots.size === 0) {
    const slots = await prisma.timeSlot.findMany({
      where: {
        locationId,
        sectionId: null,
        date: {
          gte: new Date(date.setHours(0, 0, 0, 0)),
          lt: new Date(date.setHours(23, 59, 59, 999)),
        },
        isActive: true,
      },
      select: { sans: true },
    })
    slots.forEach((slot) => timeSlots.add(slot.sans))
  }

  // Priority 3: Specific date (global)
  if (date && timeSlots.size === 0) {
    const slots = await prisma.timeSlot.findMany({
      where: {
        locationId: null,
        sectionId: null,
        date: {
          gte: new Date(date.setHours(0, 0, 0, 0)),
          lt: new Date(date.setHours(23, 59, 59, 999)),
        },
        isActive: true,
      },
      select: { sans: true },
    })
    slots.forEach((slot) => timeSlots.add(slot.sans))
  }

  // Priority 4: Default + section
  if (sectionId && timeSlots.size === 0) {
    const slots = await prisma.timeSlot.findMany({
      where: {
        sectionId,
        date: null,
        isActive: true,
      },
      select: { sans: true },
    })
    slots.forEach((slot) => timeSlots.add(slot.sans))
  }

  // Priority 5: Default + location - try generating from location opening hours first
  if (locationId && timeSlots.size === 0) {
    // First try database time slots
    const slots = await prisma.timeSlot.findMany({
      where: {
        locationId,
        sectionId: null,
        date: null,
        isActive: true,
      },
      select: { sans: true },
    })
    slots.forEach((slot) => timeSlots.add(slot.sans))
    
    // If no database slots, generate from location opening hours
    if (timeSlots.size === 0 && date) {
      const location = await prisma.location.findUnique({
        where: { id: locationId },
        select: { openingHours: true, slotInterval: true },
      })
      
      if (location?.openingHours) {
        const generatedSlots = generateLocationTimeSlots(
          location.openingHours as any,
          location.slotInterval || 60,
          date
        )
        generatedSlots.forEach((slot) => timeSlots.add(slot))
      }
    }
  }

  // Priority 6: Default (global) - try generating from location opening hours
  if (timeSlots.size === 0 && locationId && date) {
    const location = await prisma.location.findUnique({
      where: { id: locationId },
      select: { openingHours: true, slotInterval: true },
    })
    
    if (location?.openingHours) {
      const generatedSlots = generateLocationTimeSlots(
        location.openingHours as any,
        location.slotInterval || 60,
        date
      )
      generatedSlots.forEach((slot) => timeSlots.add(slot))
    }
  }
  
  // Priority 7: Fallback to database default time slots
  if (timeSlots.size === 0) {
    const slots = await prisma.timeSlot.findMany({
      where: {
        locationId: null,
        sectionId: null,
        date: null,
        isActive: true,
      },
      select: { sans: true },
    })
    slots.forEach((slot) => timeSlots.add(slot.sans))
  }

  // Filter out closed time slots (section closures)
  if (date && sectionId) {
    const closures = await prisma.sectionClosure.findMany({
      where: {
        sectionId,
        date: {
          gte: new Date(date.setHours(0, 0, 0, 0)),
          lt: new Date(date.setHours(23, 59, 59, 999)),
        },
      },
      select: { sans: true },
    })

    closures.forEach((closure) => {
      if (closure.sans === null) {
        // Entire day closed - clear all slots
        timeSlots.clear()
      } else {
        // Specific time slot closed
        timeSlots.delete(closure.sans)
      }
    })
  }

  // Sort time slots
  return Array.from(timeSlots).sort()
}

/**
 * Check if a time slot is available for a given date/section
 */
export async function isTimeSlotAvailable(
  sans: string,
  date: Date,
  sectionId: string
): Promise<boolean> {
  // Check section closure
  const closure = await prisma.sectionClosure.findFirst({
    where: {
      sectionId,
      date: {
        gte: new Date(date.setHours(0, 0, 0, 0)),
        lt: new Date(date.setHours(23, 59, 59, 999)),
      },
      OR: [
        { sans: null }, // Entire day closed
        { sans }, // Specific time slot closed
      ],
    },
  })

  if (closure) {
    return false
  }

  // Check if time slot exists and is active
  const timeSlot = await prisma.timeSlot.findFirst({
    where: {
      sans,
      isActive: true,
      OR: [
        // Specific date + section
        {
          sectionId,
          date: {
            gte: new Date(date.setHours(0, 0, 0, 0)),
            lt: new Date(date.setHours(23, 59, 59, 999)),
          },
        },
        // Default + section
        {
          sectionId,
          date: null,
        },
        // Default (global)
        {
          locationId: null,
          sectionId: null,
          date: null,
        },
      ],
    },
  })

  return !!timeSlot
}
