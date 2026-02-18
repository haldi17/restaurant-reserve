"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Calendar, Clock, Users } from "lucide-react"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export function QuickReservationWidget() {
  const router = useRouter()
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedSans, setSelectedSans] = useState<string>("")
  const [guestCount, setGuestCount] = useState<number>(2)

  // Fetch available time slots dynamically with availability info
  const { data: timeSlotsData } = useQuery({
    queryKey: ["quick-time-slots", selectedDate],
    queryFn: async () => {
      if (!selectedDate) return { timeSlots: [], timeSlotsWithAvailability: [] }
      const params = new URLSearchParams()
      params.append("date", selectedDate.toISOString())
      const response = await axios.get(`/api/time-slots?${params.toString()}`)
      return {
        timeSlots: response.data.timeSlots || [],
        timeSlotsWithAvailability: response.data.timeSlotsWithAvailability || []
      }
    },
    enabled: !!selectedDate,
  })

  const timeSlots = timeSlotsData?.timeSlots || []
  const timeSlotsWithAvailability = timeSlotsData?.timeSlotsWithAvailability || []

  const handleReserve = () => {
    if (!selectedDate || !selectedSans) {
      return
    }

    // Redirect to reservation flow with query parameters
    const params = new URLSearchParams()
    params.append("date", selectedDate.toISOString())
    params.append("sans", selectedSans)
    params.append("guests", guestCount.toString())
    router.push(`/reservation?${params.toString()}`)
  }

  return (
    <Card variant="glass" className="glass-premium shadow-luxury border-2 border-bronze-500/20 p-8 md:p-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="space-y-2">
          <label className="label text-slate-300 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-bronze-400" />
            تاریخ
          </label>
          <PersianDatePicker
            value={selectedDate}
            onChange={setSelectedDate}
            placeholder="انتخاب تاریخ"
            className="w-full"
            minDate={new Date()}
          />
          {selectedDate && (
            <div className="glass-light rounded-xl border border-white/10 p-3 text-sm text-slate-300 mt-2">
              {format(selectedDate, "EEEE، d MMMM yyyy", { locale: faIR })}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="label text-slate-300 flex items-center gap-2">
            <Clock className="w-4 h-4 text-bronze-400" />
            زمان
          </label>
          <Select
            value={selectedSans}
            onValueChange={setSelectedSans}
            disabled={!selectedDate || timeSlots.length === 0}
          >
            <SelectTrigger className="bg-dark-200/50 border-white/10 text-slate-300">
              <SelectValue placeholder={!selectedDate ? "ابتدا تاریخ را انتخاب کنید" : timeSlots.length === 0 ? "سانسی در دسترس نیست" : "انتخاب زمان"} />
            </SelectTrigger>
            <SelectContent>
              {timeSlotsWithAvailability.length > 0 ? (
                timeSlotsWithAvailability.map((slot: any) => {
                  const isClosed = slot.isClosed || !slot.isAvailable
                  return (
                    <SelectItem 
                      key={slot.sans} 
                      value={slot.sans}
                      disabled={isClosed}
                      className={isClosed ? "opacity-50 text-red-400" : ""}
                    >
                      {slot.sans} {isClosed ? "(بسته)" : ""}
                    </SelectItem>
                  )
                })
              ) : (
                timeSlots.map((sans: string) => (
                  <SelectItem key={sans} value={sans}>
                    {sans}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="label text-slate-300 flex items-center gap-2">
            <Users className="w-4 h-4 text-bronze-400" />
            تعداد مهمان
          </label>
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
              className="w-12 h-12 rounded-xl text-xl"
            >
              −
            </Button>
            <div className="glass-light rounded-xl border border-white/10 p-4 flex-1 text-center">
              <span className="text-2xl font-heading font-bold text-slate-100">
                {guestCount}
              </span>
              <span className="text-slate-400 mr-2">نفر</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setGuestCount(guestCount + 1)}
              className="w-12 h-12 rounded-xl text-xl"
            >
              +
            </Button>
          </div>
        </div>
      </div>

      <Button
        onClick={handleReserve}
        disabled={!selectedDate || !selectedSans}
        size="xl"
        className="w-full h-16 text-lg shadow-bronze-glow-lg"
      >
        تایید رزرو
      </Button>
    </Card>
  )
}
