"use client"

import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useWebSocket } from "@/hooks/useWebSocket"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export default function AdminDashboard() {
  const { socket } = useWebSocket()
  const queryClient = useQueryClient()

  // Use centralized WebSocket query invalidation
  useWebSocketQueryInvalidation()

  const { data: stats } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      
      const reservationsResponse = await axios.get("/api/reservations")
      const allReservations = reservationsResponse.data.reservations || []
      
      const todayReservations = allReservations.filter((r: any) => {
        const rDate = new Date(r.date)
        rDate.setHours(0, 0, 0, 0)
        return rDate.getTime() === today.getTime()
      })

      const paidReservations = todayReservations.filter(
        (r: any) => r.paymentStatus === "paid"
      )

      const totalRevenue = paidReservations.reduce(
        (sum: number, r: any) => sum + (r.payment?.amount || 0),
        0
      )

      return {
        totalReservations: allReservations.length,
        todayReservations: todayReservations.length,
        paidReservations: paidReservations.length,
        totalRevenue,
      }
    },
  })

  const { data: recentReservations } = useQuery({
    queryKey: ["admin", "recent-reservations"],
    queryFn: async () => {
      const response = await axios.get("/api/reservations")
      return response.data.reservations?.slice(0, 10) || []
    },
  })

  const statCards = [
    {
      title: "کل رزروها",
      value: stats?.totalReservations || 0,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      gradient: "bg-gradient-bronze",
      glow: "shadow-bronze-glow",
    },
    {
      title: "رزروهای امروز",
      value: stats?.todayReservations || 0,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      gradient: "bg-gradient-blue",
      glow: "shadow-blue-glow",
    },
    {
      title: "پرداخت شده",
      value: stats?.paidReservations || 0,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      gradient: "bg-gradient-to-r from-success-500 to-success-600",
      glow: "shadow-elevation-4",
    },
    {
      title: "درآمد امروز",
      value: `${stats?.totalRevenue?.toLocaleString() || 0} تومان`,
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      gradient: "bg-gradient-sunset",
      glow: "shadow-bronze-glow-lg",
    },
  ]

  // Note: Query invalidation is handled by useWebSocketQueryInvalidation hook
  // React Query will automatically refetch when queries are invalidated

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-12">
        <h1 className="h1-persian text-gradient-bronze mb-2">داشبورد مدیریت</h1>
        <p className="body-large text-slate-400">نمای کلی از وضعیت رزروها و درآمد</p>
      </div>

      <div className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card
            key={stat.title}
            variant="elevated"
            hover
            className="animate-fade-in"
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <CardHeader>
              <div className={`w-16 h-16 rounded-2xl ${stat.gradient} flex items-center justify-center mb-4 ${stat.glow}`}>
                <div className="text-white">
                  {stat.icon}
                </div>
              </div>
              <CardTitle className="label text-slate-400 uppercase">{stat.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="display-2 text-gradient-bronze font-heading font-bold">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card variant="elevated" className="animate-fade-in" style={{ animationDelay: "400ms" }}>
        <CardHeader>
          <CardTitle className="h3-persian text-slate-100">آخرین رزروها</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700 bg-dark-300">
                  <th className="p-4 text-right label text-slate-300">تاریخ</th>
                  <th className="p-4 text-right label text-slate-300">سانس</th>
                  <th className="p-4 text-right label text-slate-300">مهمان</th>
                  <th className="p-4 text-right label text-slate-300">سکشن</th>
                  <th className="p-4 text-right label text-slate-300">وضعیت</th>
                  <th className="p-4 text-right label text-slate-300">پرداخت</th>
                </tr>
              </thead>
              <tbody>
                {recentReservations?.map((reservation: any, index: number) => (
                  <tr
                    key={reservation.id}
                    className="border-b border-slate-800 bg-dark-200/50 hover:bg-dark-300 hover:border-r-4 hover:border-r-bronze-500 transition-all duration-200"
                  >
                    <td className="p-4 body text-slate-200">
                      {format(new Date(reservation.date), "d MMMM yyyy", {
                        locale: faIR,
                      })}
                    </td>
                    <td className="p-4 body text-slate-200">{reservation.sans}</td>
                    <td className="p-4 body text-slate-200">
                      {reservation.guestCount} نفر
                    </td>
                    <td className="p-4 body text-slate-200">
                      {reservation.section?.name}
                    </td>
                    <td className="p-4">
                      <Badge
                        variant={
                          reservation.status === "confirmed" || reservation.status === "seated"
                            ? "success"
                            : reservation.status === "cancelled"
                            ? "error"
                            : reservation.status === "payment_completed"
                            ? "blue"
                            : "warning"
                        }
                        size="sm"
                      >
                        {reservation.status === "confirmed"
                          ? "تایید شده"
                          : reservation.status === "cancelled"
                          ? "لغو شده"
                          : reservation.status === "seated"
                          ? "نشسته"
                          : reservation.status === "payment_completed"
                          ? "پرداخت انجام شده"
                          : "در انتظار"}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <Badge
                        variant={reservation.paymentStatus === "paid" ? "success" : "warning"}
                        size="sm"
                      >
                        {reservation.paymentStatus === "paid"
                          ? "پرداخت شده"
                          : "در انتظار"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
