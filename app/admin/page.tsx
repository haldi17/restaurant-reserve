"use client"

import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"

export default function AdminDashboard() {
  useWebSocketQueryInvalidation()

  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/stats")
      return res.data
    },
  })

  const r = stats?.reservations ?? {}
  const pendingCount = r.pendingTotal ?? 0

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-10">
        <h1 className="h1-persian text-gradient-bronze mb-2">داشبورد مدیریت</h1>
        <p className="body-large text-slate-400">
          خلاصه وضعیت امروز
        </p>
      </div>

      {pendingCount > 0 && (
        <Link href="/admin/reservations?status=pending" className="block mb-8">
          <Card
            variant="outlined"
            className="border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/15 transition-colors cursor-pointer"
          >
            <CardContent className="py-4 flex items-center justify-between">
              <span className="text-lg font-medium text-slate-200">
                {pendingCount} رزرو در انتظار تایید
              </span>
              <span className="text-sm text-amber-400">مشاهده ←</span>
            </CardContent>
          </Card>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <Card variant="elevated" className="overflow-hidden">
          <CardContent className="p-8">
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-3">
              رزروهای امروز
            </p>
            <p className="text-4xl font-bold text-slate-100 tabular-nums">
              {r.today ?? 0}
            </p>
          </CardContent>
          <div className="h-1 w-full bg-linear-to-l from-blue-500 to-blue-600" />
        </Card>

        <Card variant="elevated" className="overflow-hidden">
          <CardContent className="p-8">
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-3">
              درآمد امروز
            </p>
            <p className="text-3xl font-bold text-bronze-400 tabular-nums">
              {(r.todayRevenue ?? 0).toLocaleString("fa-IR")}
            </p>
            <p className="text-sm text-slate-500 mt-1">تومان</p>
          </CardContent>
          <div className="h-1 w-full bg-linear-to-l from-bronze-500 to-amber-600" />
        </Card>

        <Card variant="elevated" className="overflow-hidden">
          <CardContent className="p-8">
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-3">
              در انتظار تایید
            </p>
            <p className="text-4xl font-bold text-amber-400 tabular-nums">
              {r.todayPending ?? 0}
            </p>
          </CardContent>
          <div className="h-1 w-full bg-amber-500/80" />
        </Card>

        <Card variant="elevated" className="overflow-hidden">
          <CardContent className="p-8">
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-3">
              پرداخت شده امروز
            </p>
            <p className="text-4xl font-bold text-emerald-400 tabular-nums">
              {r.todayPaid ?? 0}
            </p>
          </CardContent>
          <div className="h-1 w-full bg-emerald-500/80" />
        </Card>
      </div>

      <Link href="/admin/reports" className="block">
        <Card
          variant="outlined"
          hover
          className="border-slate-600 hover:border-bronze-500/50 transition-colors cursor-pointer"
        >
          <CardContent className="py-6 flex items-center justify-between">
            <div>
              <p className="font-semibold text-slate-200">گزارش‌ها و آمار کامل</p>
              <p className="text-sm text-slate-500 mt-0.5">
                درآمد، رزروها، سانس‌های پرطرفدار و آمار تفصیلی
              </p>
            </div>
            <span className="text-bronze-400 text-lg">←</span>
          </CardContent>
        </Card>
      </Link>
    </div>
  )
}
