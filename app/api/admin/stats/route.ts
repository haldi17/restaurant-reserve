import { NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth/middleware"
import { prisma } from "@/lib/db/prisma"

export const dynamic = "force-dynamic"

export const GET = requireAuth(async () => {
  const now = new Date()
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  const todayEnd = new Date(now)
  todayEnd.setHours(23, 59, 59, 999)

  // Start of current week (Saturday in Iran - jalali week can vary; we use simple Sunday-based for "this week")
  const weekStart = new Date(now)
  weekStart.setDate(now.getDate() - now.getDay())
  weekStart.setHours(0, 0, 0, 0)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekStart.getDate() + 7)
  weekEnd.setHours(23, 59, 59, 999)

  const [
    locationsCount,
    sectionsCount,
    tablesCount,
    eventsActiveCount,
    clientsCount,
    staffCount,
    promoActiveCount,
    reservationsTotal,
    reservationsToday,
    reservationsPendingTotal,
    reservationsThisWeek,
    reservationsWithPaymentToday,
    upcomingEvents,
  ] = await Promise.all([
    prisma.location.count({ where: { isActive: true } }),
    prisma.section.count({ where: { isActive: true } }),
    prisma.table.count({ where: { isActive: true } }),
    prisma.event.count({ where: { isActive: true } }),
    prisma.user.count({ where: { role: "client" } }),
    prisma.user.count({ where: { role: "staff" } }),
    prisma.promoCode.count({ where: { isActive: true } }),
    prisma.reservation.count(),
    prisma.reservation.count({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        status: { notIn: ["cancelled", "no_show"] },
      },
    }),
    prisma.reservation.count({
      where: { status: "pending" },
    }),
    prisma.reservation.count({
      where: {
        date: { gte: weekStart, lte: weekEnd },
        status: { notIn: ["cancelled", "no_show"] },
      },
    }),
    prisma.reservation.findMany({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        paymentStatus: "paid",
      },
      include: { payment: true },
    }),
    prisma.event.findMany({
      where: { isActive: true, date: { gte: todayStart } },
      orderBy: { date: "asc" },
      take: 5,
      select: {
        id: true,
        name: true,
        date: true,
        heroTitle: true,
      },
    }),
  ])

  const todayRevenue = reservationsWithPaymentToday.reduce(
    (sum, r) => sum + (r.payment?.amount ?? 0),
    0
  )
  const todayPaidCount = reservationsWithPaymentToday.length

  // Today's reservations by status (for breakdown)
  const [todayPending, todayConfirmed, todaySeated, todayPaymentCompleted] = await Promise.all([
    prisma.reservation.count({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        status: "pending",
      },
    }),
    prisma.reservation.count({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        status: "confirmed",
      },
    }),
    prisma.reservation.count({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        status: "seated",
      },
    }),
    prisma.reservation.count({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        status: "payment_completed",
      },
    }),
  ])

  return NextResponse.json({
    operations: {
      locations: locationsCount,
      sections: sectionsCount,
      tables: tablesCount,
    },
    content: {
      eventsActive: eventsActiveCount,
      upcomingEvents,
    },
    users: {
      clients: clientsCount,
      staff: staffCount,
    },
    promos: {
      active: promoActiveCount,
    },
    reservations: {
      total: reservationsTotal,
      today: reservationsToday,
      todayPending,
      todayConfirmed,
      todaySeated,
      todayPaymentCompleted,
      todayPaid: todayPaidCount,
      todayRevenue,
      pendingTotal: reservationsPendingTotal,
      thisWeek: reservationsThisWeek,
    },
  })
}, ["admin"])
