import { prisma } from "@/lib/db/prisma"
import {
  civilDayBoundsForPrisma,
  DEFAULT_VENUE_TIME_ZONE,
  toCivilDateInZone,
  weekdayInZone,
} from "@/lib/dates"

export interface PriceCalculation {
  sectionId: string
  minReservePerPerson: number
  minOrderPerPerson: number
  basePerPerson: number
  totalBase: number
  eventId?: string | null
  eventPricePerPerson?: number
  eventTotal?: number
  finalAmount: number
  pricingRuleId: string
}

export async function calculatePrice(
  date: Date | string,
  guestCount: number,
  sectionId: string,
  sans?: string | null,
  eventId?: string | null,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): Promise<PriceCalculation> {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { location: { select: { timeZone: true } } },
  })
  const zone = section?.location?.timeZone || timeZone
  const civilDate = toCivilDateInZone(date, zone)
  const { startOfDay, endOfDay } = civilDayBoundsForPrisma(civilDate, zone)
  const dayOfWeek = weekdayInZone(civilDate, zone)

  const event = eventId
    ? await prisma.event.findUnique({
        where: { id: eventId },
      })
    : await prisma.event.findFirst({
        where: {
          date: {
            gte: startOfDay,
            lte: endOfDay,
          },
          isActive: true,
        },
      })

  let pricingRule = null

  if (sans) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        specificDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        sans,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  if (!pricingRule) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        specificDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        sans: null,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  if (!pricingRule && sans) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: {
          has: dayOfWeek,
        },
        specificDate: null,
        sans,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  if (!pricingRule) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: {
          has: dayOfWeek,
        },
        specificDate: null,
        sans: null,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  if (!pricingRule && sans) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: { equals: [] },
        specificDate: null,
        sans,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  if (!pricingRule) {
    pricingRule = await prisma.pricingRule.findFirst({
      where: {
        sectionId,
        dayOfWeek: { equals: [] },
        specificDate: null,
        sans: null,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  if (!pricingRule) {
    throw new Error(`No pricing rule found for section ${sectionId}`)
  }

  const minReservePerPerson = pricingRule.minReservePerPerson
  const minOrderPerPerson = pricingRule.minOrderPerPerson
  const basePerPerson = minReservePerPerson + minOrderPerPerson
  const totalBase = basePerPerson * guestCount

  let eventPricePerPerson: number | undefined
  let eventTotal: number | undefined

  if (event?.pricePerPerson) {
    eventPricePerPerson = event.pricePerPerson
    eventTotal = eventPricePerPerson * guestCount
  }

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
