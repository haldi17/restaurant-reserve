/**
 * Generate time slots based on opening hours
 */

import {
  DEFAULT_VENUE_TIME_ZONE,
  toCivilDateInZone,
  weekdayInZone,
} from "@/lib/dates"

export interface TimeRange {
  open: string // e.g., "08:00"
  close: string // e.g., "22:00"
}

export interface OpeningHours {
  default?: TimeRange[] // Array of time ranges for default hours
  days?: {
    [dayOfWeek: number]: TimeRange[] // Array of time ranges for each day
    // 0 = Sunday, 6 = Saturday
  }
  dates?: {
    [dateKey: string]: TimeRange[] // Array of time ranges for specific dates
    // YYYY-MM-DD format
  }
}

/**
 * Generate time slots between open and close times
 */
export function generateTimeSlots(
  openTime: string,
  closeTime: string,
  intervalMinutes: number = 60
): string[] {
  const slots: string[] = []
  
  // Parse times
  const [openHour, openMin] = openTime.split(":").map(Number)
  const [closeHour, closeMin] = closeTime.split(":").map(Number)
  
  let currentHour = openHour
  let currentMin = openMin
  
  // Handle next-day closing (e.g., close at 02:00 means 2 AM next day)
  const closeIsNextDay = closeHour < openHour || (closeHour === openHour && closeMin < openMin)
  
  while (true) {
    const currentHour24 = currentHour % 24
    const timeString = `${String(currentHour24).padStart(2, "0")}:${String(currentMin).padStart(2, "0")}`
    
    // Check if we've passed the closing time BEFORE adding the slot
    const currentTotalMinutes = currentHour24 * 60 + currentMin
    const closeTotalMinutes = closeHour * 60 + closeMin
    
    // For next-day closing, we need to check differently
    if (closeIsNextDay) {
      // If we've passed midnight (currentHour24 < openHour means we're past midnight)
      // and reached or passed the closing time, stop
      if (currentHour24 < openHour) {
        // We've passed midnight, check if we've reached closing time
        if (currentHour24 > closeHour || (currentHour24 === closeHour && currentMin >= closeMin)) {
          break
        }
      }
      // If still on same day (currentHour24 >= openHour), continue
    } else {
      // Normal same-day closing - check if current time exceeds close time
      // Also check if we've wrapped around to next day (which shouldn't happen for same-day)
      if (currentHour24 < openHour || currentTotalMinutes >= closeTotalMinutes) {
        break
      }
    }
    
    // Add the slot if it's within range
    slots.push(timeString)
    
    // Add interval
    currentMin += intervalMinutes
    if (currentMin >= 60) {
      currentHour += Math.floor(currentMin / 60)
      currentMin = currentMin % 60
    }
    
    // Prevent infinite loop
    if (slots.length > 50) break
    
    // Safety check: if we've gone way past the close time, stop
    if (!closeIsNextDay && currentHour24 < openHour) {
      // Wrapped around to next day for same-day range - shouldn't happen
      break
    }
  }
  
  return slots
}

/**
 * Generate time slots from multiple time ranges
 */
export function generateTimeSlotsFromRanges(
  ranges: TimeRange[],
  intervalMinutes: number = 60
): string[] {
  const allSlots: string[] = []
  
  for (const range of ranges) {
    const slots = generateTimeSlots(range.open, range.close, intervalMinutes)
    allSlots.push(...slots)
  }
  
  // Remove duplicates and sort
  return [...new Set(allSlots)].sort((a, b) => {
    const [aHour, aMin] = a.split(":").map(Number)
    const [bHour, bMin] = b.split(":").map(Number)
    return aHour * 60 + aMin - (bHour * 60 + bMin)
  })
}

/**
 * Get opening hours for a specific day
 */
export function getOpeningHoursForDay(
  openingHours: OpeningHours | null | undefined,
  dayOfWeek: number // 0 = Sunday, 6 = Saturday
): TimeRange[] | null {
  if (!openingHours) return null
  
  // Check if there's a specific day override
  if (openingHours.days && openingHours.days[dayOfWeek]) {
    return openingHours.days[dayOfWeek]
  }
  
  // Use default
  if (openingHours.default) {
    return openingHours.default
  }
  
  return null
}

function normalizeRanges(
  value: TimeRange[] | TimeRange | null | undefined
): TimeRange[] | null {
  if (!value) return null
  if (Array.isArray(value)) return value.length ? value : null
  if (typeof value === "object" && "open" in value && "close" in value) {
    return [value as TimeRange]
  }
  return null
}

/**
 * Get opening hours for a specific date (venue timezone civil day + weekday).
 */
export function getOpeningHoursForDate(
  openingHours: OpeningHours | null | undefined,
  date: Date,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): TimeRange[] | null {
  if (!openingHours) return null

  const dateKey = toCivilDateInZone(date, timeZone)

  if (openingHours.dates && openingHours.dates[dateKey]) {
    return normalizeRanges(openingHours.dates[dateKey] as any)
  }

  const dayOfWeek = weekdayInZone(dateKey, timeZone)
  if (openingHours.days && openingHours.days[dayOfWeek]) {
    return normalizeRanges(openingHours.days[dayOfWeek] as any)
  }

  if (openingHours.default) {
    return normalizeRanges(openingHours.default as any)
  }

  return null
}

/**
 * Generate all time slots for a location based on opening hours
 */
export function generateLocationTimeSlots(
  openingHours: OpeningHours | null | undefined,
  intervalMinutes: number = 60,
  date?: Date,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): string[] {
  if (!openingHours) return []

  let ranges: TimeRange[] | null = null

  if (date) {
    ranges = getOpeningHoursForDate(openingHours, date, timeZone)
  } else {
    ranges = normalizeRanges(openingHours.default as any)
  }

  if (!ranges || ranges.length === 0) return []

  return generateTimeSlotsFromRanges(ranges, intervalMinutes)
}
