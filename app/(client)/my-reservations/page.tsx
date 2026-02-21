"use client"

import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import Link from "next/link"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { Calendar, Users, Clock } from "lucide-react"

function statusLabel(status: string) {
  switch (status) {
    case "confirmed":
      return "تایید شده"
    case "cancelled":
      return "لغو شده"
    case "no_show":
      return "عدم حضور"
    case "seated":
      return "نشسته"
    case "payment_completed":
      return "پرداخت انجام شده"
    case "pending":
    default:
      return "در انتظار"
  }
}

function statusColor(status: string) {
  switch (status) {
    case "confirmed":
    case "seated":
      return "text-emerald-400"
    case "cancelled":
    case "no_show":
      return "text-red-400"
    case "payment_completed":
      return "text-blue-400"
    default:
      return "text-amber-400"
  }
}

export default function MyReservationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-reservations"],
    queryFn: async () => {
      const res = await axios.get("/api/reservations", { withCredentials: true })
      return (res.data.reservations || []) as Array<{
        id: string
        date: string
        sans: string
        guestCount: number
        status: string
        section?: { name?: string; viewType?: string }
        location?: { name?: string }
      }>
    },
  })

  const reservations = data ?? []

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-dark-50 pt-24 pb-12 px-4">
        <div className="page-frame max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h1 className="h1-persian text-gradient-bronze mb-2">رزروهای من</h1>
            <p className="text-slate-400">لیست رزروهای شما و امکان مشاهده یا لغو</p>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-16">
              <span className="text-slate-400 animate-pulse">در حال بارگذاری...</span>
            </div>
          ) : reservations.length === 0 ? (
            <Card variant="glass" className="border-slate-700/80">
              <CardContent className="py-12 text-center">
                <p className="text-slate-400 mb-6">هنوز رزروی ثبت نشده است.</p>
                <Link href="/reservation">
                  <Button className="shadow-bronze-premium">رزرو میز</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <ul className="space-y-4">
              {reservations.map((r) => (
                <li key={r.id}>
                  <Card variant="glass" className="border-slate-700/80 overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-lg text-slate-100 font-semibold">
                          {r.section?.name ?? "—"} {r.section?.viewType && `(${r.section.viewType})`}
                        </CardTitle>
                        <span className={statusColor(r.status)}>{statusLabel(r.status)}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center gap-2 text-slate-300">
                        <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
                        <span>
                          {format(new Date(r.date), "EEEE، d MMMM yyyy", { locale: faIR })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-300">
                        <Clock className="h-4 w-4 text-slate-500 shrink-0" />
                        <span>{r.sans}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-300">
                        <Users className="h-4 w-4 text-slate-500 shrink-0" />
                        <span>{r.guestCount} نفر</span>
                      </div>
                      {(r.status === "pending" || r.status === "confirmed") && (
                        <div className="flex gap-2 pt-2">
                          <Link href={`/reservation/${r.id}`} className="flex-1">
                            <Button variant="outline" className="w-full">
                              مشاهده و لغو
                            </Button>
                          </Link>
                        </div>
                      )}
                      {(r.status === "cancelled" || r.status === "no_show" || r.status === "seated" || r.status === "payment_completed") && (
                        <Link href={`/reservation/${r.id}`} className="block pt-2">
                          <Button variant="ghost" size="sm" className="w-full text-slate-400">
                            مشاهده جزئیات
                          </Button>
                        </Link>
                      )}
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ProtectedRoute>
  )
}
