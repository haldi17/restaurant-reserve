"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export default function AdminReportsPage() {
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().slice(0, 10)
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10))

  const { data: report, isLoading } = useQuery({
    queryKey: ["admin", "reports", dateFrom, dateTo],
    queryFn: async () => {
      const res = await axios.get(
        `/api/admin/reports?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`
      )
      return res.data
    },
  })

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">گزارش‌ها و آنالیز</h1>
        <p className="text-slate-400 mt-1">درآمد، نرخ لغو، عدم حضور و پرطرفدارترین سانس‌ها</p>
      </div>

      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">بازه زمانی</CardTitle>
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
        <div className="text-center py-12 text-slate-400">در حال بارگذاری گزارش...</div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card variant="outlined" className="border-slate-700/50">
              <CardContent className="pt-6">
                <p className="text-sm text-slate-400">کل درآمد</p>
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
              <CardTitle className="text-slate-100">درآمد به تفکیک سکشن و تاریخ</CardTitle>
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
                      <tr key={`${row.sectionId}-${row.date}`} className="border-b border-slate-800">
                        <td className="py-2 px-3 text-slate-200">{row.sectionName}</td>
                        <td className="py-2 px-3 text-slate-300">
                          {format(new Date(row.date), "d MMM yyyy", { locale: faIR })}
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
                          {format(new Date(row.date), "d MMM yyyy", { locale: faIR })}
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
    </div>
  )
}
