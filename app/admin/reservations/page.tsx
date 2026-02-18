"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import { Button } from "@/components/ui/button"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export default function AdminReservationsPage() {
  const [dateFilter, setDateFilter] = useState<Date | null>(null)
  const [sectionFilter, setSectionFilter] = useState<string | undefined>(undefined)

  const { data: reservationsData } = useQuery({
    queryKey: ["admin", "reservations", dateFilter, sectionFilter],
    queryFn: async () => {
      const response = await axios.get("/api/reservations")
      let reservations = response.data.reservations || []

      if (dateFilter) {
        const filterDate = dateFilter
        reservations = reservations.filter((r: any) => {
          const rDate = new Date(r.date)
          return (
            rDate.getFullYear() === filterDate.getFullYear() &&
            rDate.getMonth() === filterDate.getMonth() &&
            rDate.getDate() === filterDate.getDate()
          )
        })
      }

      if (sectionFilter) {
        reservations = reservations.filter(
          (r: any) => r.sectionId === sectionFilter
        )
      }

      return reservations
    },
  })

  const { data: sectionsData } = useQuery({
    queryKey: ["sections"],
    queryFn: async () => {
      const response = await axios.get("/api/sections")
      return response.data.sections
    },
  })

  return (
    <div className="p-6">
      <h1 className="mb-6 text-3xl font-bold text-gold">مدیریت رزروها</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>فیلترها</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <PersianDatePicker
                value={dateFilter}
                onChange={setDateFilter}
                placeholder="فیلتر بر اساس تاریخ"
              />
            </div>
            <Select
              value={sectionFilter || undefined}
              onValueChange={(value) => setSectionFilter(value === "all" ? undefined : value)}
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="همه سکشن‌ها" />
              </SelectTrigger>
              <SelectContent>
                {sectionsData?.map((section: any) => (
                  <SelectItem key={section.id} value={section.id}>
                    سکشن {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={() => {
                setDateFilter(null)
                setSectionFilter(undefined)
              }}
            >
              پاک کردن فیلترها
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>لیست رزروها</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-lighter">
                  <th className="p-2 text-right text-sm text-gray-400">تاریخ</th>
                  <th className="p-2 text-right text-sm text-gray-400">سانس</th>
                  <th className="p-2 text-right text-sm text-gray-400">نام</th>
                  <th className="p-2 text-right text-sm text-gray-400">تلفن</th>
                  <th className="p-2 text-right text-sm text-gray-400">مهمان</th>
                  <th className="p-2 text-right text-sm text-gray-400">سکشن</th>
                  <th className="p-2 text-right text-sm text-gray-400">وضعیت</th>
                  <th className="p-2 text-right text-sm text-gray-400">پرداخت</th>
                  <th className="p-2 text-right text-sm text-gray-400">مبلغ</th>
                </tr>
              </thead>
              <tbody>
                {reservationsData?.map((reservation: any) => (
                  <tr
                    key={reservation.id}
                    className="border-b border-dark-lighter hover:bg-dark-lighter"
                  >
                    <td className="p-2 text-sm text-white">
                    {format(new Date(reservation.date), "d MMM yyyy", {
                      locale: faIR,
                    })}
                    </td>
                    <td className="p-2 text-sm text-white">{reservation.sans}</td>
                    <td className="p-2 text-sm text-white">
                      {reservation.user?.name || "-"}
                    </td>
                    <td className="p-2 text-sm text-white">
                      {reservation.user?.phone}
                    </td>
                    <td className="p-2 text-sm text-white">
                      {reservation.guestCount} نفر
                    </td>
                    <td className="p-2 text-sm text-white">
                      {reservation.section?.name}
                    </td>
                    <td className="p-2 text-sm text-white">
                      <span
                        className={`${
                          reservation.status === "confirmed"
                            ? "text-green-400"
                            : reservation.status === "cancelled"
                            ? "text-red-400"
                            : "text-yellow-400"
                        }`}
                      >
                        {reservation.status === "confirmed"
                          ? "تایید شده"
                          : reservation.status === "cancelled"
                          ? "لغو شده"
                          : "در انتظار"}
                      </span>
                    </td>
                    <td className="p-2 text-sm text-white">
                      <span
                        className={`${
                          reservation.paymentStatus === "paid"
                            ? "text-green-400"
                            : "text-yellow-400"
                        }`}
                      >
                        {reservation.paymentStatus === "paid"
                          ? "پرداخت شده"
                          : "در انتظار"}
                      </span>
                    </td>
                    <td className="p-2 text-sm text-white">
                      {reservation.payment?.amount?.toLocaleString() || "-"} تومان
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
