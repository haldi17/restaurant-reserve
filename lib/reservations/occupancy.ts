import { ReservationStatus } from "@prisma/client"
import type { PrismaClient, Prisma } from "@prisma/client"
import {
  civilDayBoundsForPrisma,
  DEFAULT_VENUE_TIME_ZONE,
  toCivilDateInZone,
} from "@/lib/dates"

/** Statuses that occupy a table/section capacity slot. */
export const OCCUPYING_RESERVATION_STATUSES: ReservationStatus[] = [
  "pending",
  "confirmed",
  "seated",
  "payment_completed",
]

export type DbClient = PrismaClient | Prisma.TransactionClient

/** Day bounds in venue timezone (UTC-backed). Prefer passing explicit civil ISO + timeZone. */
export function dayBounds(
  date: Date | string,
  timeZone: string = DEFAULT_VENUE_TIME_ZONE
): { startOfDay: Date; endOfDay: Date; civilDate: string } {
  const civilDate = toCivilDateInZone(date, timeZone)
  const bounds = civilDayBoundsForPrisma(civilDate, timeZone)
  return { ...bounds, civilDate }
}
