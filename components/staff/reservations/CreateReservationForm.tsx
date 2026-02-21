"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import toast from "react-hot-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { TableSelector } from "@/components/reservation/TableSelector"
import { useAuth } from "@/hooks/useAuth"

interface CreateReservationFormProps {
  onSuccess?: () => void
}

export function CreateReservationForm({ onSuccess }: CreateReservationFormProps) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [selectedLocationId, setSelectedLocationId] = useState<string>("")
  const [selectedSectionId, setSelectedSectionId] = useState<string>("")
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedSans, setSelectedSans] = useState<string>("")
  const [guestCount, setGuestCount] = useState<number>(2)
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [guestName, setGuestName] = useState<string>("")
  const [guestPhone, setGuestPhone] = useState<string>("")
  const [showTableSelector, setShowTableSelector] = useState(false)

  // Fetch staff's assigned sections
  const { data: sectionsData } = useQuery({
    queryKey: ["staff", "sections", user?.id],
    queryFn: async () => {
      const response = await axios.get("/api/staff/sections")
      return response.data.sections || []
    },
    enabled: !!user,
  })

  // Get unique locations from assigned sections
  const locationsData = sectionsData?.reduce((acc: any[], section: any) => {
    if (section.location && !acc.find((loc: any) => loc.id === section.location.id)) {
      acc.push({
        id: section.location.id,
        name: section.location.name,
      })
    }
    return acc
  }, []) || []

  // Filter sections based on selected location
  const filteredSections = selectedLocationId
    ? sectionsData?.filter((section: any) => section.location?.id === selectedLocationId) || []
    : sectionsData || []

  const selectedSection = filteredSections.find((s: any) => s.id === selectedSectionId)

  // Reset section when location changes
  const handleLocationChange = (locationId: string) => {
    setSelectedLocationId(locationId)
    setSelectedSectionId("") // Reset section when location changes
    setSelectedSans("") // Reset time slot when location changes
    setSelectedDate(null) // Reset date when location changes
  }

  // Fetch available time slots for selected section and date
  const { data: timeSlotsData } = useQuery({
    queryKey: ["time-slots", selectedDate?.toISOString(), selectedSectionId],
    queryFn: async () => {
      if (!selectedDate || !selectedSectionId || !selectedSection) {
        return { timeSlots: [], timeSlotsWithAvailability: [] }
      }
      const params = new URLSearchParams()
      params.append("date", selectedDate.toISOString())
      params.append("locationId", selectedSection.locationId)
      params.append("sectionId", selectedSectionId)
      const response = await axios.get(`/api/time-slots?${params.toString()}`)
      return {
        timeSlots: response.data.timeSlots || [],
        timeSlotsWithAvailability: response.data.timeSlotsWithAvailability || [],
      }
    },
    enabled: !!selectedDate && !!selectedSectionId && !!selectedSection,
  })

  // Get all time slots with availability info
  // Filter to only show available slots (not closed and available)
  const timeSlotsWithAvailability = (timeSlotsData?.timeSlotsWithAvailability || []).filter(
    (slot: any) => slot.isAvailable === true && slot.isClosed === false
  )

  const createReservationMutation = useMutation({
    mutationFn: async (data: {
      date: string
      sans: string
      guestCount: number
      locationId: string
      sectionId: string
      tableId?: string | null
      name: string
      phone?: string
    }) => {
      const response = await axios.post("/api/reservations", data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff", "reservations"] })
      toast.success("رزرو با موفقیت ایجاد شد")
      // Reset form
      setSelectedLocationId("")
      setSelectedSectionId("")
      setSelectedDate(null)
      setSelectedSans("")
      setGuestCount(2)
      setSelectedTableId(null)
      setGuestName("")
      setGuestPhone("")
      setShowTableSelector(false)
      onSuccess?.()
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ایجاد رزرو")
    },
  })

  const handleSubmit = () => {
    if (!selectedSectionId || !selectedDate || !selectedSans || !guestName.trim() || !guestPhone.trim()) {
      toast.error("لطفا تمام فیلدهای الزامی را پر کنید")
      return
    }

    if (!selectedSection) {
      toast.error("سکشن انتخاب نشده است")
      return
    }

    // Validate phone number format
    const phoneRegex = /^09\d{9}$/
    if (!phoneRegex.test(guestPhone.trim())) {
      toast.error("شماره موبایل باید 11 رقم و با 09 شروع شود")
      return
    }

    createReservationMutation.mutate({
      date: selectedDate.toISOString(),
      sans: selectedSans,
      guestCount,
      locationId: selectedSection.locationId,
      sectionId: selectedSectionId,
      tableId: selectedTableId,
      name: guestName.trim(),
      phone: guestPhone.trim(),
    })
  }

  const canProceedToTables = selectedSectionId && selectedDate && selectedSans && guestName.trim() && guestPhone.trim()

  return (
    <Card>
      <CardHeader>
        <CardTitle>ایجاد رزرو جدید</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Guest Name */}
        <div>
          <Label htmlFor="guest-name" className="text-slate-300">
            نام مهمان *
          </Label>
          <Input
            id="guest-name"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="نام مهمان"
            className="mt-2"
          />
        </div>

        {/* Guest Phone */}
        <div>
          <Label htmlFor="guest-phone" className="text-slate-300">
            شماره تماس *
          </Label>
          <Input
            id="guest-phone"
            type="tel"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value.replace(/\D/g, ""))}
            placeholder="09123456789"
            maxLength={11}
            dir="ltr"
            className="mt-2 text-left"
            required
          />
        </div>

        {/* Location Selector */}
        <div>
          <Label className="text-slate-300">مکان *</Label>
          <Select value={selectedLocationId} onValueChange={handleLocationChange}>
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="انتخاب مکان" />
            </SelectTrigger>
            <SelectContent>
              {locationsData.map((location: any) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Section Selector */}
        <div>
          <Label className="text-slate-300">سکشن *</Label>
          <Select 
            value={selectedSectionId} 
            onValueChange={setSelectedSectionId}
            disabled={!selectedLocationId}
          >
            <SelectTrigger className="mt-2">
              <SelectValue placeholder={selectedLocationId ? "انتخاب سکشن" : "ابتدا مکان را انتخاب کنید"} />
            </SelectTrigger>
            <SelectContent>
              {filteredSections.map((section: any) => (
                <SelectItem key={section.id} value={section.id}>
                  {section.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date Picker */}
        <div>
          <Label className="text-slate-300">تاریخ *</Label>
          <PersianDatePicker
            value={selectedDate}
            onChange={setSelectedDate}
            placeholder="انتخاب تاریخ"
            className="mt-2"
            minDate={new Date()}
          />
        </div>

        {/* Time Slot Selector */}
        {selectedDate && selectedSectionId && (
          <div>
            <Label className="text-slate-300">سانس *</Label>
            <Select
              value={selectedSans}
              onValueChange={setSelectedSans}
              disabled={!timeSlotsWithAvailability.length}
            >
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="انتخاب سانس" />
              </SelectTrigger>
              <SelectContent>
                {timeSlotsWithAvailability.length === 0 ? (
                  <SelectItem value="none" disabled>
                    سانسی در دسترس نیست
                  </SelectItem>
                ) : (
                  timeSlotsWithAvailability.map((slot: any) => (
                    <SelectItem 
                      key={slot.sans} 
                      value={slot.sans}
                    >
                      {slot.sans}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Guest Count */}
        <div>
          <Label htmlFor="guest-count" className="text-slate-300">
            تعداد مهمانان *
          </Label>
          <Input
            id="guest-count"
            type="number"
            min="1"
            value={guestCount}
            onChange={(e) => setGuestCount(parseInt(e.target.value) || 1)}
            className="mt-2"
          />
        </div>

        {/* Table Selector (optional) */}
        {canProceedToTables && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-slate-300">انتخاب میز (اختیاری)</Label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowTableSelector(!showTableSelector)}
              >
                {showTableSelector ? "مخفی کردن" : "نمایش نقشه"}
              </Button>
            </div>
            {showTableSelector && (
              <TableSelector
                sectionId={selectedSectionId}
                selectedDate={selectedDate!}
                selectedSans={selectedSans}
                guestCount={guestCount}
                selectedTableId={selectedTableId}
                onTableSelect={setSelectedTableId}
                onSkip={() => setSelectedTableId(null)}
              />
            )}
          </div>
        )}

        {/* Submit Button */}
        <Button
          onClick={handleSubmit}
          disabled={createReservationMutation.isPending || !canProceedToTables}
          isLoading={createReservationMutation.isPending}
          className="w-full"
        >
          ایجاد رزرو
        </Button>
      </CardContent>
    </Card>
  )
}
