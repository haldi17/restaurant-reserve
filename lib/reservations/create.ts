import { UserRole } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import {
  checkSectionCapacity,
  checkTotalHallCapacity,
  findAvailableTableForGuests,
} from "@/lib/capacity/calculator"
import { calculatePrice } from "@/lib/pricing/engine"
import { isTimeSlotAvailable } from "@/lib/time-slots/resolver"
import { dayBounds } from "@/lib/reservations/occupancy"
import {
  civilDateToUtcMidnight,
  getVenueTemporalConfig,
  toCivilDateInZone,
} from "@/lib/dates"
import { getIO } from "@/lib/websocket/server"
import { emitReservationInvalidations } from "@/lib/websocket/invalidation"
import { sendReservationConfirmation } from "@/lib/sms/dgtech24"

export class ReservationCreateError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message)
    this.name = "ReservationCreateError"
  }
}

export interface CreateReservationInput {
  date: string
  sans: string
  guestCount: number
  locationId: string
  sectionId: string
  tableId?: string | null
  name?: string
  phone?: string
  eventId?: string | null
  guestNotes?: string | null
  promoCode?: string | null
}

export interface CreateReservationActor {
  userId: string
  role: UserRole
}

export async function createReservationAtomic(
  input: CreateReservationInput,
  actor: CreateReservationActor
) {
  if (actor.role === "staff") {
    if (!input.name?.trim()) {
      throw new ReservationCreateError("نام مهمان الزامی است")
    }
    if (!input.phone?.trim()) {
      throw new ReservationCreateError("شماره تماس مهمان الزامی است")
    }
    if (!/^09\d{9}$/.test(input.phone.trim())) {
      throw new ReservationCreateError(
        "شماره موبایل باید 11 رقم و با 09 شروع شود"
      )
    }
  }

  const section = await prisma.section.findUnique({
    where: { id: input.sectionId },
    include: { location: true },
  })

  if (!section) {
    throw new ReservationCreateError("بخش یافت نشد", 404)
  }

  if (section.locationId !== input.locationId) {
    throw new ReservationCreateError("بخش متعلق به این مکان نیست")
  }

  const { timeZone } = getVenueTemporalConfig(section.location)
  const civilDayKey = toCivilDateInZone(input.date, timeZone)
  const reservationDate = civilDateToUtcMidnight(civilDayKey, timeZone)
  const { startOfDay, endOfDay } = dayBounds(civilDayKey, timeZone)

  if (actor.role === "staff") {
    const assignment = await prisma.staffSectionAssignment.findUnique({
      where: {
        staffId_sectionId: {
          staffId: actor.userId,
          sectionId: input.sectionId,
        },
      },
    })
    if (!assignment) {
      throw new ReservationCreateError("شما دسترسی به این بخش ندارید", 403)
    }
  }

  const timeSlotAvailable = await isTimeSlotAvailable(
    input.sans,
    reservationDate,
    input.sectionId,
    input.locationId
  )
  if (!timeSlotAvailable) {
    throw new ReservationCreateError(
      "این سانس در دسترس نیست یا بخش در این زمان بسته است"
    )
  }

  const sectionClosure = await prisma.sectionClosure.findFirst({
    where: {
      sectionId: input.sectionId,
      date: { gte: startOfDay, lte: endOfDay },
      OR: [{ sans: null }, { sans: input.sans }],
    },
  })
  if (sectionClosure) {
    throw new ReservationCreateError(
      sectionClosure.reason || "بخش در این زمان بسته است"
    )
  }

  const price = await calculatePrice(
    civilDayKey,
    input.guestCount,
    input.sectionId,
    input.sans,
    input.eventId || null,
    timeZone
  )

  let reservationStatus: "pending" | "confirmed" = "pending"
  if (actor.role === "staff") {
    reservationStatus = "confirmed"
  } else {
    const autoConfirmSetting = await prisma.appSettings.findUnique({
      where: { key: "auto_confirm_reservations" },
    })
    if (
      autoConfirmSetting &&
      typeof autoConfirmSetting.value === "boolean" &&
      autoConfirmSetting.value === true
    ) {
      reservationStatus = "confirmed"
    }
  }

  const result = await prisma.$transaction(
    async (tx) => {
      let tableId: string | null = input.tableId ?? null

      const provisionalLockKey = tableId
        ? `table:${tableId}:${civilDayKey}:${input.sans}`
        : `section:${input.sectionId}:${civilDayKey}:${input.sans}`

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${provisionalLockKey}))`

      if (!tableId) {
        tableId = await findAvailableTableForGuests(
          input.sectionId,
          reservationDate,
          input.sans,
          input.guestCount,
          tx
        )
      }

      if (tableId) {
        const tableLockKey = `table:${tableId}:${civilDayKey}:${input.sans}`
        if (tableLockKey !== provisionalLockKey) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tableLockKey}))`
        }

        const table = await tx.table.findUnique({ where: { id: tableId } })
        if (!table) {
          throw new ReservationCreateError("میز یافت نشد", 404)
        }
        if (table.sectionId !== input.sectionId) {
          throw new ReservationCreateError("میز متعلق به این بخش نیست")
        }
        const tableMaxCapacity = table.maxCapacity || table.capacity
        if (tableMaxCapacity < input.guestCount) {
          throw new ReservationCreateError("ظرفیت میز کافی نیست")
        }
      }

      const capacityCheck = await checkSectionCapacity(
        input.sectionId,
        reservationDate,
        input.sans,
        input.guestCount,
        tableId,
        tx
      )
      if (!capacityCheck.available) {
        throw new ReservationCreateError("ظرفیت کافی نیست", 409)
      }

      if (!tableId) {
        const hallCapacity = await checkTotalHallCapacity(
          reservationDate,
          input.sans,
          input.guestCount,
          tx
        )
        if (!hallCapacity.available) {
          throw new ReservationCreateError("ظرفیت کل سالن کافی نیست", 409)
        }
      }

      let discountAmount = 0
      let promoCodeId: string | null = null
      if (input.promoCode?.trim()) {
        const code = input.promoCode.trim()
        const promo = await tx.promoCode.findFirst({
          where: { code: { equals: code, mode: "insensitive" }, isActive: true },
        })
        if (!promo) {
          throw new ReservationCreateError(
            "کد تخفیف معتبر نیست یا منقضی شده است"
          )
        }
        const now = new Date()
        if (promo.validFrom && now < promo.validFrom) {
          throw new ReservationCreateError("کد تخفیف هنوز فعال نشده است")
        }
        if (promo.validTo && now > promo.validTo) {
          throw new ReservationCreateError("کد تخفیف منقضی شده است")
        }
        if (promo.sectionId && promo.sectionId !== input.sectionId) {
          throw new ReservationCreateError(
            "این کد تخفیف برای این سکشن قابل استفاده نیست"
          )
        }
        if (promo.eventId && input.eventId !== promo.eventId) {
          throw new ReservationCreateError(
            "این کد تخفیف برای این رویداد قابل استفاده نیست"
          )
        }
        if (promo.sans && promo.sans !== input.sans) {
          throw new ReservationCreateError(
            "این کد تخفیف برای این سانس قابل استفاده نیست"
          )
        }
        if (
          promo.minOrderAmount != null &&
          price.finalAmount < promo.minOrderAmount
        ) {
          throw new ReservationCreateError(
            `حداقل مبلغ سفارش برای استفاده از این کد ${promo.minOrderAmount.toLocaleString()} تومان است`
          )
        }
        const userIdForFirstBooking =
          actor.role === "staff" ? null : actor.userId
        if (promo.firstBookingOnly && userIdForFirstBooking) {
          const previousCount = await tx.reservation.count({
            where: { userId: userIdForFirstBooking },
          })
          if (previousCount > 0) {
            throw new ReservationCreateError(
              "این کد تخفیف فقط برای اولین رزرو قابل استفاده است"
            )
          }
        }

        if (promo.type === "percent") {
          discountAmount = Math.round((price.finalAmount * promo.value) / 100)
        } else {
          discountAmount = Math.min(promo.value, price.finalAmount)
        }
        discountAmount = Math.min(discountAmount, price.finalAmount)
        promoCodeId = promo.id

        const promoUpdate =
          promo.usageLimit == null
            ? await tx.promoCode.updateMany({
                where: { id: promo.id },
                data: { usedCount: { increment: 1 } },
              })
            : await tx.promoCode.updateMany({
                where: {
                  id: promo.id,
                  usedCount: { lt: promo.usageLimit },
                },
                data: { usedCount: { increment: 1 } },
              })

        if (promoUpdate.count === 0) {
          throw new ReservationCreateError(
            "ظرفیت استفاده از این کد تخفیف به پایان رسیده است",
            409
          )
        }
      }

      let finalUserId = actor.userId
      if (actor.role === "staff") {
        const phone = input.phone!.trim()
        const existingUser = await tx.user.findUnique({ where: { phone } })
        if (existingUser) {
          finalUserId = existingUser.id
          if (input.name !== undefined) {
            await tx.user.update({
              where: { id: existingUser.id },
              data: { name: input.name?.trim() || null },
            })
          }
        } else {
          const newUser = await tx.user.create({
            data: {
              phone,
              name: input.name?.trim() || null,
              role: "client",
            },
          })
          finalUserId = newUser.id
        }
      } else if (input.name !== undefined) {
        await tx.user.update({
          where: { id: actor.userId },
          data: { name: input.name?.trim() || null },
        })
      }

      const reservation = await tx.reservation.create({
        data: {
          userId: finalUserId,
          locationId: input.locationId,
          date: reservationDate,
          sans: input.sans,
          guestCount: input.guestCount,
          sectionId: input.sectionId,
          tableId: tableId || null,
          guestNotes: input.guestNotes?.trim() || null,
          promoCodeId: promoCodeId || null,
          status: reservationStatus,
          paymentStatus: "unpaid",
          pricingRuleId: price.pricingRuleId,
        },
        include: {
          location: true,
          section: true,
          table: true,
          user: true,
        },
      })

      const finalAmount = price.finalAmount - discountAmount
      const payment = await tx.payment.create({
        data: {
          reservationId: reservation.id,
          amount: finalAmount,
          discountAmount,
          coverCharge: price.minReservePerPerson * input.guestCount,
          minSpend: price.totalBase,
          status: "unpaid",
        },
      })

      return { reservation, payment, price }
    },
    { timeout: 15000 }
  )

  try {
    const io = getIO()
    emitReservationInvalidations(io, input.sectionId)
  } catch {
    // WebSocket may be unavailable in tests / cold start
  }

  if (actor.role === "staff" && result.reservation.user?.phone) {
    try {
      await sendReservationConfirmation(result.reservation.user.phone, {
        date: new Date(result.reservation.date).toLocaleDateString("fa-IR"),
        sans: result.reservation.sans,
        section: result.reservation.section?.name ?? "",
        guestCount: result.reservation.guestCount,
      })
    } catch (smsError) {
      console.error("Staff reservation SMS error:", smsError)
    }
  }

  return result
}
