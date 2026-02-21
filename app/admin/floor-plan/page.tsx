"use client"

import { useState, useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SectionFloorPlanViewer } from "@/components/reservation/SectionFloorPlanViewer"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { useWebSocket } from "@/hooks/useWebSocket"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import toast from "react-hot-toast"

// Helper function to check if a date is today
function isToday(date: Date | null): boolean {
  if (!date) return false
  const today = new Date()
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  )
}

// Helper function to get current time slot (HH:MM format)
function getCurrentTimeSlot(): string {
  const now = new Date()
  const hours = now.getHours().toString().padStart(2, "0")
  const minutes = Math.floor(now.getMinutes() / 30) * 30 // Round to nearest 30 minutes
  return `${hours}:${minutes.toString().padStart(2, "0")}`
}

// Helper function to find closest available time slot
function findClosestTimeSlot(availableSlots: string[], currentSlot: string): string | null {
  if (availableSlots.length === 0) return null
  
  // Find exact match or next available slot
  const currentTime = currentSlot.split(":").map(Number)
  const currentMinutes = currentTime[0] * 60 + currentTime[1]
  
  const sortedSlots = availableSlots
    .map(slot => {
      const [h, m] = slot.split(":").map(Number)
      return { slot, minutes: h * 60 + m }
    })
    .sort((a, b) => a.minutes - b.minutes)
  
  // Find first slot >= current time
  const nextSlot = sortedSlots.find(s => s.minutes >= currentMinutes)
  return nextSlot?.slot || sortedSlots[0]?.slot || null
}

export default function AdminFloorPlanPage() {
  const { isConnected } = useWebSocket()
  const [selectedLocationId, setSelectedLocationId] = useState<string>("")
  const [selectedSectionId, setSelectedSectionId] = useState<string>("")
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date())
  const [selectedSans, setSelectedSans] = useState<string>("")
  const [statusFilter, setStatusFilter] = useState<string>("active") // Default to active (non-cancelled)
  const autoSelectedSansRef = useRef(false) // Track if we've auto-selected sans

  // Use centralized WebSocket query invalidation
  useWebSocketQueryInvalidation()

  // Fetch all sections (admin can see all)
  const { data: sectionsData, isLoading: isLoadingSections } = useQuery({
    queryKey: ["sections"],
    queryFn: async () => {
      const response = await axios.get("/api/sections")
      return response.data.sections || []
    },
  })

  // Fetch all locations (admin can see all)
  const { data: locationsData, isLoading: isLoadingLocations } = useQuery({
    queryKey: ["locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations?active=1")
      return response.data.locations || []
    },
  })

  // Filter sections based on selected location
  const filteredSections = selectedLocationId
    ? sectionsData?.filter((section: any) => section.locationId === selectedLocationId) || []
    : sectionsData || []

  const selectedSection = filteredSections.find((s: any) => s.id === selectedSectionId)

  // Reset section when location changes
  const handleLocationChange = (locationId: string) => {
    setSelectedLocationId(locationId)
    setSelectedSectionId("") // Reset section when location changes
    setSelectedSans("") // Reset time slot when location changes
  }

  // Fetch section floor plan
  const { data: floorPlanData } = useQuery({
    queryKey: ["section-floor-plan", selectedSectionId],
    queryFn: async () => {
      if (!selectedSectionId) return null
      const response = await axios.get(`/api/sections/${selectedSectionId}/floor-plan`)
      return {
        sectionFloorPlan: response.data.sectionFloorPlan,
        tables: response.data.tables || [],
      }
    },
    enabled: !!selectedSectionId,
  })

  // Fetch available time slots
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

  const timeSlotsWithAvailability = (timeSlotsData?.timeSlotsWithAvailability || []).filter(
    (slot: any) => slot.isAvailable && !slot.isClosed
  )

  // Auto-select current time slot when on current date
  useEffect(() => {
    const availableSlotStrings = timeSlotsWithAvailability.map((s: any) => s.sans)
    
    // Reset auto-selection flag when date or section changes
    if (!selectedSectionId || !selectedDate || !isToday(selectedDate)) {
      if (autoSelectedSansRef.current) {
        // Clear sans if it was auto-selected and we're no longer on today
        setSelectedSans("")
      }
      autoSelectedSansRef.current = false
      return
    }
    
    // Auto-select current time slot when on current date
    // Only auto-select if user hasn't manually selected a sans
    if (
      selectedSectionId &&
      selectedDate &&
      isToday(selectedDate) &&
      availableSlotStrings.length > 0 &&
      !selectedSans &&
      !autoSelectedSansRef.current
    ) {
      const currentSlot = getCurrentTimeSlot()
      const closestSlot = findClosestTimeSlot(availableSlotStrings, currentSlot)
      if (closestSlot) {
        console.log("[Admin FloorPlan] Auto-selecting current time slot:", closestSlot)
        setSelectedSans(closestSlot)
        autoSelectedSansRef.current = true
      }
    }
    
    // If user manually changes sans, mark that auto-selection is no longer active
    if (selectedSans && autoSelectedSansRef.current && !availableSlotStrings.includes(selectedSans)) {
      // User manually selected a different sans
      autoSelectedSansRef.current = false
    }
  }, [selectedSectionId, selectedDate, timeSlotsWithAvailability, selectedSans])

  // Fetch reservations for selected date/time slot
  // Query key structure matches WebSocket invalidation pattern: ["reservations", "floor-plan", ...]
  // The WebSocket will invalidate ["reservations", "floor-plan"] which matches this query key prefix
  const { data: reservationsData, isLoading: isLoadingReservations } = useQuery({
    queryKey: ["reservations", "floor-plan", selectedSectionId, selectedDate?.toISOString(), selectedSans || "all", statusFilter],
    queryFn: async () => {
      if (!selectedSectionId || !selectedDate) return []
      
      console.log("[Admin FloorPlan] Fetching reservations for:", {
        sectionId: selectedSectionId,
        date: selectedDate.toISOString(),
        sans: selectedSans || "all",
        status: statusFilter,
      })
      
      // Build query params (admin doesn't need staffSections=true)
      const params = new URLSearchParams()
      params.append("sectionId", selectedSectionId)
      params.append("date", selectedDate.toISOString())
      if (selectedSans) {
        params.append("sans", selectedSans)
      }
      if (statusFilter) {
        params.append("status", statusFilter)
      }

      const response = await axios.get(`/api/reservations?${params.toString()}`)
      const reservations = response.data.reservations || []

      console.log("[Admin FloorPlan] Fetched reservations:", {
        total: reservations.length,
        statusFilter,
        sectionId: selectedSectionId,
        date: selectedDate.toISOString(),
        sans: selectedSans || "all",
      })
      return reservations
    },
    enabled: !!selectedSectionId && !!selectedDate,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0, // Always consider data stale to ensure fresh data on invalidation
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
  })

  // Debug: Log when reservations data changes
  useEffect(() => {
    console.log("[Admin FloorPlan] Reservations data updated:", {
      count: reservationsData?.length || 0,
      sectionId: selectedSectionId,
      date: selectedDate?.toISOString(),
      sans: selectedSans || "all",
    })
  }, [reservationsData, selectedSectionId, selectedDate, selectedSans])

  // Map reservations to table IDs for status indicators
  // Filter by status filter: if "active", only show non-cancelled reservations for table status
  const reservedTableIds = reservationsData
    ?.filter((r: any) => {
      if (!r.tableId) return false
      // For table status display, always exclude cancelled and no_show reservations regardless of filter
      if (r.status === "cancelled" || r.status === "no_show") return false
      return true
    })
    .map((r: any) => r.tableId) || []

  const tables = floorPlanData?.tables || []
  const sectionFloorPlan = floorPlanData?.sectionFloorPlan

  // Determine available/unavailable tables
  const unavailableTables = reservedTableIds
  const availableTables = tables
    .filter((t: any) => !unavailableTables.includes(t.id))
    .map((t: any) => t.id)

  // Note: Query invalidation is handled by useWebSocketQueryInvalidation hook
  // React Query will automatically refetch when queries are invalidated
  // The query key ["reservations", "floor-plan", ...] will be invalidated

  const handleTableClick = (tableId: string) => {
    const reservation = reservationsData?.find((r: any) => r.tableId === tableId)
    if (reservation) {
      toast.info(
        `رزرو: ${reservation.user?.name || reservation.user?.phone} - ${reservation.sans} - ${reservation.guestCount} نفر - وضعیت: ${reservation.status === "confirmed" ? "تایید شده" : reservation.status === "cancelled" ? "لغو شده" : reservation.status === "no_show" ? "عدم حضور" : reservation.status === "seated" ? "نشسته" : reservation.status === "payment_completed" ? "پرداخت انجام شده" : "در انتظار"}`,
        { duration: 4000 }
      )
    }
  }

  const isLoading = isLoadingSections || isLoadingLocations
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">نقشه سالن</h1>
          <p className="body-large text-slate-400">نمایش نقشه سکشن‌ها و وضعیت میزها (همه مکان‌ها)</p>
        </div>
        <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-dark-200 border border-slate-700">
          <div
            className={`h-3 w-3 rounded-full animate-pulse ${
              isConnected ? "bg-success-500 shadow-success-500/50 shadow-lg" : "bg-error-500"
            }`}
          />
          <span className="body-small font-heading font-medium text-slate-300">
            {isConnected ? "متصل" : "قطع"}
          </span>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>فیلترها</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <Label className="text-slate-300">مکان *</Label>
              <Select value={selectedLocationId} onValueChange={handleLocationChange}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="انتخاب مکان" />
                </SelectTrigger>
                <SelectContent>
                  {locationsData?.map((location: any) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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

            <div>
              <Label className="text-slate-300">تاریخ</Label>
              <PersianDatePicker
                value={selectedDate}
                onChange={setSelectedDate}
                placeholder="انتخاب تاریخ"
                className="mt-2"
              />
            </div>

            {selectedDate && selectedSectionId && (
              <>
                <div>
                  <Label className="text-slate-300">سانس (اختیاری)</Label>
                  <Select 
                    value={selectedSans || "all"} 
                    onValueChange={(value) => {
                      const newSans = value === "all" ? "" : value
                      setSelectedSans(newSans)
                      // Reset auto-selection flag when user manually changes sans
                      if (newSans) {
                        autoSelectedSansRef.current = false
                      }
                    }}
                  >
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="همه سانس‌ها" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">همه سانس‌ها</SelectItem>
                      {timeSlotsWithAvailability.map((slot: any) => (
                        <SelectItem key={slot.sans} value={slot.sans}>
                          {slot.sans}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-slate-300">وضعیت</Label>
                  <Select 
                    value={statusFilter} 
                    onValueChange={setStatusFilter}
                  >
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="وضعیت" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">فعال (غیر لغو شده)</SelectItem>
                      <SelectItem value="all">همه</SelectItem>
                      <SelectItem value="pending">در انتظار</SelectItem>
                      <SelectItem value="confirmed">تایید شده</SelectItem>
                      <SelectItem value="seated">نشسته</SelectItem>
                      <SelectItem value="payment_completed">پرداخت انجام شده</SelectItem>
                      <SelectItem value="cancelled">لغو شده</SelectItem>
                      <SelectItem value="no_show">عدم حضور</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Floor Plan Viewer */}
      {/* 
        Show map if:
        1. Section is selected AND sectionFloorPlan is loaded AND
        2. (sans is selected OR (we're on today's date AND auto-selection has happened))
      */}
      {selectedSectionId && sectionFloorPlan && (selectedSans || (isToday(selectedDate) && autoSelectedSansRef.current)) ? (
        <Card>
          <CardHeader>
            <CardTitle>
              نقشه {selectedSection?.name}
              {selectedDate && (
                <span className="text-sm font-normal text-slate-400 mr-2">
                  - {format(selectedDate, "d MMMM yyyy", { locale: faIR })}
                  {selectedSans && ` - ${selectedSans}`}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingReservations ? (
              <div className="flex items-center justify-center h-[600px]">
                <p className="text-slate-400">در حال بارگذاری رزروها...</p>
              </div>
            ) : (
              <SectionFloorPlanViewer
                sectionFloorPlan={sectionFloorPlan}
                tables={tables}
                selectedTableId={null}
                onTableSelect={handleTableClick}
                availableTables={availableTables}
                unavailableTables={unavailableTables}
                className="w-full h-[600px]"
              />
            )}
          </CardContent>
        </Card>
      ) : selectedSectionId && sectionFloorPlan && !isToday(selectedDate) && !selectedSans ? (
        <Card>
          <CardContent className="py-12">
            <p className="text-center text-slate-400">
              لطفا سانس را انتخاب کنید
            </p>
          </CardContent>
        </Card>
      ) : selectedSectionId && !sectionFloorPlan ? (
        <Card>
          <CardContent className="py-12">
            <p className="text-center text-slate-400">
              در حال بارگذاری نقشه...
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12">
            <p className="text-center text-slate-400">
              لطفا مکان و سکشن را انتخاب کنید
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
