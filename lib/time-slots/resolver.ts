import { prisma } from "@/lib/db/prisma"
import { generateLocationTimeSlots, getOpeningHoursForDay } from "./generator"
import { dayBounds } from "@/lib/reservations/occupancy"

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

  let timeZone = "Asia/Tehran"
  if (locationId) {
    const loc = await prisma.location.findUnique({
      where: { id: locationId },
      select: { timeZone: true },
    })
    if (loc?.timeZone) timeZone = loc.timeZone
  } else if (sectionId) {
    const sec = await prisma.section.findUnique({
      where: { id: sectionId },
      include: { location: { select: { timeZone: true } } },
    })
    if (sec?.location?.timeZone) timeZone = sec.location.timeZone
  }

  const { startOfDay, endOfDay } = dayBounds(date, timeZone)

  // Get closure information if we have a section
  const closures: Array<{ sans: string | null; reason: string | null }> = []
  if (sectionId) {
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
  
  // First, get ALL disabled database slots at all priority levels to exclude from generated slots
  // We need to check all scopes: section-specific, location-specific, and global
  const disabledSlotsQuery: any[] = []
  
  // Priority 1: Specific date + section
  if (sectionId) {
    disabledSlotsQuery.push({
      sectionId,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
    })
  }
  
  // Priority 2: Default + section
  if (sectionId) {
    disabledSlotsQuery.push({
      sectionId,
      date: null,
    })
  }
  
  // Priority 3: Specific date + location
  if (locationId) {
    disabledSlotsQuery.push({
      locationId,
      sectionId: null,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
    })
  }
  
  // Priority 4: Default + location
  if (locationId) {
    disabledSlotsQuery.push({
      locationId,
      sectionId: null,
      date: null,
    })
  }
  
  // Priority 5: Default (global)
  disabledSlotsQuery.push({
    locationId: null,
    sectionId: null,
    date: null,
  })
  
  const disabledDbSlots = await prisma.timeSlot.findMany({
    where: {
      isActive: false,
      OR: disabledSlotsQuery,
    },
    select: { sans: true },
  })
  
  // Create a set of disabled slots (to exclude from generated slots)
  const disabledSlotsSet = new Set<string>()
  disabledDbSlots.forEach(slot => {
    disabledSlotsSet.add(slot.sans)
  })
  
  // Generate slots from opening hours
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
      // Only add generated slots that are NOT disabled in database
      generatedSlots.forEach(s => {
        if (!disabledSlotsSet.has(s)) {
          allSlotsSet.add(s)
        }
      })
    }
  }
  
  // Add active database slots (using same priority logic as resolveTimeSlots)
  const activeDbSlots = await prisma.timeSlot.findMany({
    where: {
      isActive: true,
      ...(sectionId ? { sectionId } : {}),
      ...(locationId && !sectionId ? { locationId, sectionId: null } : {}),
      ...(date ? {
        OR: [
          {
            date: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
          { date: null },
        ],
      } : { date: null }),
    },
    select: { sans: true },
  })
  
  activeDbSlots.forEach(slot => allSlotsSet.add(slot.sans))
  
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

  let timeZone = "Asia/Tehran"
  if (locationId) {
    const loc = await prisma.location.findUnique({
      where: { id: locationId },
      select: { timeZone: true },
    })
    if (loc?.timeZone) timeZone = loc.timeZone
  } else if (sectionId) {
    const sec = await prisma.section.findUnique({
      where: { id: sectionId },
      include: { location: { select: { timeZone: true } } },
    })
    if (sec?.location?.timeZone) timeZone = sec.location.timeZone
  }

  const { startOfDay, endOfDay } = date
    ? dayBounds(date, timeZone)
    : { startOfDay: new Date(0), endOfDay: new Date(0) }

  // Priority 1: Specific date + section
  if (date && sectionId) {
    const slots = await prisma.timeSlot.findMany({
      where: {
        sectionId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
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
          gte: startOfDay,
          lte: endOfDay,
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
          gte: startOfDay,
          lte: endOfDay,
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
      // Get disabled slots for this location to exclude from generated slots
      const disabledSlots = await prisma.timeSlot.findMany({
        where: {
          locationId,
          sectionId: null,
          date: null,
          isActive: false,
        },
        select: { sans: true },
      })
      const disabledSlotsSet = new Set(disabledSlots.map(s => s.sans))
      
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
        // Only add generated slots that are NOT disabled
        generatedSlots.forEach((slot) => {
          if (!disabledSlotsSet.has(slot)) {
            timeSlots.add(slot)
          }
        })
      }
    }
  }

  // Priority 6: Default (global) - try generating from location opening hours
  if (timeSlots.size === 0 && locationId && date) {
    // Get disabled slots (all scopes) to exclude from generated slots
    const disabledSlots = await prisma.timeSlot.findMany({
      where: {
        isActive: false,
        OR: [
          { locationId, sectionId: null, date: null },
          { locationId: null, sectionId: null, date: null },
        ],
      },
      select: { sans: true },
    })
    const disabledSlotsSet = new Set(disabledSlots.map(s => s.sans))
    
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
      // Only add generated slots that are NOT disabled
      generatedSlots.forEach((slot) => {
        if (!disabledSlotsSet.has(slot)) {
          timeSlots.add(slot)
        }
      })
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
          gte: startOfDay,
          lte: endOfDay,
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
  sectionId: string,
  locationId?: string
): Promise<boolean> {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { location: { select: { id: true, timeZone: true } } },
  })
  const timeZone = section?.location?.timeZone || "Asia/Tehran"
  const { startOfDay, endOfDay } = dayBounds(date, timeZone)

  // Check section closure
  const closure = await prisma.sectionClosure.findFirst({
    where: {
      sectionId,
      date: {
        gte: startOfDay,
        lte: endOfDay,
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

  // Get section to find locationId if not provided
  let finalLocationId = locationId || section?.locationId || section?.location?.id
  if (!finalLocationId) {
    finalLocationId = section?.locationId || undefined
  }

  // Check if time slot exists and is active
  // Priority: specific date+section > default+section > specific date+location > default+location > default global
  const timeSlot = await prisma.timeSlot.findFirst({
    where: {
      sans,
      isActive: true,
      OR: [
        // Priority 1: Specific date + section
        {
          sectionId,
          date: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
        // Priority 2: Default + section
        {
          sectionId,
          date: null,
        },
        // Priority 3: Specific date + location
        ...(finalLocationId ? [{
          locationId: finalLocationId,
          sectionId: null,
          date: {
            gte: startOfDay,
            lte: endOfDay,
          },
        }] : []),
        // Priority 4: Default + location
        ...(finalLocationId ? [{
          locationId: finalLocationId,
          sectionId: null,
          date: null,
        }] : []),
        // Priority 5: Default (global)
        {
          locationId: null,
          sectionId: null,
          date: null,
        },
      ],
    },
  })

  // If time slot exists in database, it's available
  if (timeSlot) {
    return true
  }

  // If no database slot found, check if slot can be generated from opening hours
  // This matches the logic in resolveTimeSlotsWithAvailability
  if (finalLocationId && date) {
    try {
      // First check if this slot is disabled in database (check all priority levels)
      const disabledSlot = await prisma.timeSlot.findFirst({
        where: {
          sans,
          isActive: false,
          OR: [
            // Priority 1: Specific date + section
            ...(sectionId ? [{
              sectionId,
              date: {
                gte: startOfDay,
                lte: endOfDay,
              },
            }] : []),
            // Priority 2: Default + section
            ...(sectionId ? [{
              sectionId,
              date: null,
            }] : []),
            // Priority 3: Specific date + location
            {
              locationId: finalLocationId,
              sectionId: null,
              date: {
                gte: startOfDay,
                lte: endOfDay,
              },
            },
            // Priority 4: Default + location
            {
              locationId: finalLocationId,
              sectionId: null,
              date: null,
            },
            // Priority 5: Default (global)
            {
              locationId: null,
              sectionId: null,
              date: null,
            },
          ],
        },
      })

      // If slot is disabled at any priority level, it's not available
      if (disabledSlot) {
        console.log("Time slot disabled in database:", { sans, sectionId, locationId: finalLocationId })
        return false
      }

      const location = await prisma.location.findUnique({
        where: { id: finalLocationId },
        select: { openingHours: true, slotInterval: true },
      })

      if (location?.openingHours) {
        const { generateLocationTimeSlots } = await import("./generator")
        const generatedSlots = generateLocationTimeSlots(
          location.openingHours as any,
          location.slotInterval || 60,
          date
        )

        // If the slot can be generated from opening hours and is not disabled, it's available
        if (generatedSlots.includes(sans)) {
          console.log("Time slot available via opening hours:", { sans, locationId: finalLocationId, date: date.toISOString() })
          return true
        }
      }
    } catch (error) {
      console.error("Error checking opening hours for time slot:", error)
    }
  }

  console.log("Time slot not available:", { sans, sectionId, locationId: finalLocationId, date: date.toISOString() })
  return false
}
