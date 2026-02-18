import { prisma } from "@/lib/db/prisma"

export interface PriceCalculation {
  sectionId: string
  minReservePerPerson: number
  minOrderPerPerson: number
  basePerPerson: number // minReservePerPerson + minOrderPerPerson
  totalBase: number // basePerPerson * guestCount
  eventId?: string | null
  eventPricePerPerson?: number // Only if event exists
  eventTotal?: number // eventPricePerPerson * guestCount (only if event exists)
  finalAmount: number // totalBase + eventTotal (or just totalBase if no event)
  pricingRuleId: string
}

export async function calculatePrice(
  date: Date,
  guestCount: number,
  sectionId: string, // Required - pricing is section-based
  sans?: string | null, // Optional - time slot for sans-based pricing
  eventId?: string | null // Optional - for event price addition
): Promise<PriceCalculation> {
  // 1. Find Event (if exists for date)
  const event = eventId
    ? await prisma.event.findUnique({
        where: { id: eventId },
      })
    : await prisma.event.findFirst({
        where: {
          date: {
            gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
            lt: new Date(new Date(date).setHours(23, 59, 59, 999)),
          },
          isActive: true,
        },
      })

  // 2. Get day of week (0 = Sunday, 6 = Saturday)
  const dayOfWeek = date.getDay()

  // 3. Find Pricing Rule for section (priority order with sans support)
  // Priority: Specific Date + Sans > Specific Date > Day of Week + Sans > Day of Week > Default + Sans > Default

  let pricingRule = null

  // Priority 1: Specific Date + Sans (highest priority)
  if (sans) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        specificDate: {
          gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
          lt: new Date(new Date(date).setHours(23, 59, 59, 999)),
        },
        sans,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  // Priority 2: Specific Date (no sans)
  if (!pricingRule) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        specificDate: {
          gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
          lt: new Date(new Date(date).setHours(23, 59, 59, 999)),
        },
        sans: null, // Ensure no sans
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  // Priority 3: Day of Week + Sans
  if (!pricingRule && sans) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: {
          has: dayOfWeek,
        },
        specificDate: null, // Ensure no specificDate
        sans,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  // Priority 4: Day of Week (no sans)
  if (!pricingRule) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: {
          has: dayOfWeek,
        },
        specificDate: null, // Ensure no specificDate
        sans: null, // Ensure no sans
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  // Priority 5: Default + Sans
  if (!pricingRule && sans) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: [],
        specificDate: null,
        sans,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  // Priority 6: Default (no sans, no dayOfWeek, no specificDate)
  if (!pricingRule) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: [],
        specificDate: null,
        sans: null,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  // If no pricing rule exists, throw error (section must have pricing)
  if (!pricingRule) {
    throw new Error(`No pricing rule found for section ${sectionId}`)
  }

  // 4. Calculate pricing
  const minReservePerPerson = pricingRule.minReservePerPerson
  const minOrderPerPerson = pricingRule.minOrderPerPerson
  const basePerPerson = minReservePerPerson + minOrderPerPerson
  const totalBase = basePerPerson * guestCount

  // Event price is ADDITIVE (not replacement)
  let eventPricePerPerson: number | undefined
  let eventTotal: number | undefined

  if (event?.pricePerPerson) {
    eventPricePerPerson = event.pricePerPerson
    eventTotal = eventPricePerPerson * guestCount
  }

  // Final amount = base + event addition
  const finalAmount = totalBase + (eventTotal || 0)

  return {
    sectionId,
    minReservePerPerson,
    minOrderPerPerson,
    basePerPerson,
    totalBase,
    eventId: event?.id || null,
    eventPricePerPerson,
    eventTotal,
    finalAmount: Math.round(finalAmount),
    pricingRuleId: pricingRule.id,
  }
}
