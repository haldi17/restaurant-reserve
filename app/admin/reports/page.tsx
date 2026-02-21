"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export default function AdminReportsPage() {
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().slice(0, 10)
  })
  const [dateTo, setDateTo] = useState(() =>
    new Date().toISOString().slice(0, 10)
  )

  const { data: stats } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/stats")
      return res.data
    },
  })

  const { data: recentReservations } = useQuery({
    queryKey: ["admin", "recent-reservations"],
    queryFn: async () => {
      const res = await axios.get("/api/reservations")
      return res.data.reservations?.slice(0, 10) || []
    },
  })

  const { data: report, isLoading } = useQuery({
    queryKey: ["admin", "reports", dateFrom, dateTo],
    queryFn: async () => {
      const res = await axios.get(
        `/api/admin/reports?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`
      )
      return res.data
    },
  })

  const ops = stats?.operations ?? {}
  const content = stats?.content ?? {}
  const r = stats?.reservations ?? {}
  const users = stats?.users ?? {}
  const promos = stats?.promos ?? {}

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری گزارش...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1-persian text-gradient-bronze mb-2">گزارش‌ها و آنالیز</h1>
        <p className="body-large text-slate-400 mt-1">
          درآمد، نرخ لغو، عدم حضور، آمار کلی و پرطرفدارترین سانس‌ها
        </p>
      </div>

      {/* آمار کلی سیستم */}
      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">آمار کلی سیستم</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">مکان‌ها</p>
              <p className="text-xl font-semibold text-slate-200">{ops.locations ?? 0}</p>
              <Link href="/admin/locations" className="text-xs text-bronze-400 hover:underline">مدیریت</Link>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">سکشن‌ها</p>
              <p className="text-xl font-semibold text-slate-200">{ops.sections ?? 0}</p>
              <Link href="/admin/sections" className="text-xs text-bronze-400 hover:underline">مدیریت</Link>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">میزها</p>
              <p className="text-xl font-semibold text-slate-200">{ops.tables ?? 0}</p>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">رویدادهای فعال</p>
              <p className="text-xl font-semibold text-slate-200">{content.eventsActive ?? 0}</p>
              <Link href="/admin/events" className="text-xs text-bronze-400 hover:underline">مدیریت</Link>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">کل رزروها</p>
              <p className="text-xl font-semibold text-slate-200">{r.total ?? 0}</p>
              <Link href="/admin/reservations" className="text-xs text-bronze-400 hover:underline">مشاهده</Link>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">رزرو این هفته</p>
              <p className="text-xl font-semibold text-slate-200">{r.thisWeek ?? 0}</p>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">مشتریان</p>
              <p className="text-xl font-semibold text-slate-200">{users.clients ?? 0}</p>
              <Link href="/admin/clients" className="text-xs text-bronze-400 hover:underline">باشگاه مشتریان</Link>
            </div>
            <div className="rounded-lg bg-dark-200/80 px-4 py-3">
              <p className="text-xs text-slate-500">کد تخفیف فعال</p>
              <p className="text-xl font-semibold text-slate-200">{promos.active ?? 0}</p>
              <Link href="/admin/promo-codes" className="text-xs text-bronze-400 hover:underline">مدیریت</Link>
            </div>
          </div>
          {content.upcomingEvents?.length > 0 && (
            <div>
              <p className="text-sm text-slate-400 mb-2">رویدادهای پیش‌رو</p>
              <ul className="flex flex-wrap gap-2">
                {(content.upcomingEvents ?? []).slice(0, 5).map((ev: any) => (
                  <li key={ev.id} className="text-sm text-slate-300">
                    {ev.heroTitle || ev.name} — {format(new Date(ev.date), "d MMM", { locale: faIR })}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">بازه زمانی گزارش</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">از تاریخ</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-600 bg-dark-200 px-3 py-2 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">تا تاریخ</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-600 bg-dark-200 px-3 py-2 text-slate-100"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading && (
        <div className="text-center py-12 text-slate-400">
          در حال بارگذاری گزارش...
        </div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card variant="outlined" className="border-slate-700/50">
              <CardContent className="pt-6">
                <p className="text-sm text-slate-400">کل درآمد (بازه)</p>
                <p className="text-2xl font-bold text-bronze-400 mt-1">
                  {report.totalRevenue?.toLocaleString() ?? 0} تومان
                </p>
              </CardContent>
            </Card>
            <Card variant="outlined" className="border-slate-700/50">
              <CardContent className="pt-6">
                <p className="text-sm text-slate-400">تعداد رزرو</p>
                <p className="text-2xl font-bold text-slate-100 mt-1">
                  {report.totalReservations ?? 0}
                </p>
              </CardContent>
            </Card>
            <Card variant="outlined" className="border-slate-700/50">
              <CardContent className="pt-6">
                <p className="text-sm text-slate-400">نرخ لغو</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  {((report.cancellationRate ?? 0) * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {report.cancelledCount ?? 0} لغو شده
                </p>
              </CardContent>
            </Card>
            <Card variant="outlined" className="border-slate-700/50">
              <CardContent className="pt-6">
                <p className="text-sm text-slate-400">نرخ عدم حضور</p>
                <p className="text-2xl font-bold text-red-400/90 mt-1">
                  {((report.noShowRate ?? 0) * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {report.noShowCount ?? 0} عدم حضور
                </p>
              </CardContent>
            </Card>
          </div>

          <Card variant="outlined" className="border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-slate-100">
                درآمد به تفکیک سکشن و تاریخ
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="py-2 px-3 text-slate-400 font-medium">سکشن</th>
                      <th className="py-2 px-3 text-slate-400 font-medium">تاریخ</th>
                      <th className="py-2 px-3 text-slate-400 font-medium">تعداد رزرو</th>
                      <th className="py-2 px-3 text-slate-400 font-medium">درآمد (تومان)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.revenueBySectionDate ?? []).map((row: any) => (
                      <tr
                        key={`${row.sectionId}-${row.date}`}
                        className="border-b border-slate-800"
                      >
                        <td className="py-2 px-3 text-slate-200">{row.sectionName}</td>
                        <td className="py-2 px-3 text-slate-300">
                          {format(new Date(row.date), "d MMM yyyy", {
                            locale: faIR,
                          })}
                        </td>
                        <td className="py-2 px-3 text-slate-300">{row.count}</td>
                        <td className="py-2 px-3 text-bronze-400 font-medium">
                          {row.revenue.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card variant="outlined" className="border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-slate-100">پرطرفدارترین سانس‌ها</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="py-2 px-3 text-slate-400 font-medium">سکشن</th>
                      <th className="py-2 px-3 text-slate-400 font-medium">سانس</th>
                      <th className="py-2 px-3 text-slate-400 font-medium">تاریخ</th>
                      <th className="py-2 px-3 text-slate-400 font-medium">تعداد رزرو</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.popularSlots ?? []).map((row: any, i: number) => (
                      <tr key={i} className="border-b border-slate-800">
                        <td className="py-2 px-3 text-slate-200">{row.sectionName}</td>
                        <td className="py-2 px-3 text-slate-300">{row.sans}</td>
                        <td className="py-2 px-3 text-slate-300">
                          {format(new Date(row.date), "d MMM yyyy", {
                            locale: faIR,
                          })}
                        </td>
                        <td className="py-2 px-3 text-bronze-400 font-medium">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* آخرین رزروها */}
      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-slate-100">آخرین رزروها</CardTitle>
          <Link href="/admin/reservations" className="text-sm text-bronze-400 hover:underline">
            مشاهده همه
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="py-2 px-3 text-slate-400 font-medium">تاریخ</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">سانس</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">مهمان</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">سکشن</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">وضعیت</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">پرداخت</th>
                </tr>
              </thead>
              <tbody>
                {recentReservations?.map((reservation: any) => (
                  <tr key={reservation.id} className="border-b border-slate-800">
                    <td className="py-2 px-3 text-slate-200">
                      {format(new Date(reservation.date), "d MMM yyyy", {
                        locale: faIR,
                      })}
                    </td>
                    <td className="py-2 px-3 text-slate-300">{reservation.sans}</td>
                    <td className="py-2 px-3 text-slate-300">{reservation.guestCount} نفر</td>
                    <td className="py-2 px-3 text-slate-300">{reservation.section?.name}</td>
                    <td className="py-2 px-3">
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
                    <td className="py-2 px-3">
                      <Badge
                        variant={reservation.paymentStatus === "paid" ? "success" : "warning"}
                        size="sm"
                      >
                        {reservation.paymentStatus === "paid" ? "پرداخت شده" : "در انتظار"}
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
