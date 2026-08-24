"use client"

import { Suspense, useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "next/navigation"
import axios from "axios"
import { useWebSocket } from "@/hooks/useWebSocket"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ReservationCard } from "@/components/staff/reservations/ReservationCard"
import { ReservationFilters } from "@/components/staff/reservations/ReservationFilters"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { LayoutGrid, List } from "lucide-react"
import toast from "react-hot-toast"

type ViewMode = "table" | "cards"

function AdminReservationsPageInner() {
  const searchParams = useSearchParams()
  const userIdFilter = searchParams.get("userId") || undefined
  const { isConnected } = useWebSocket()
  const queryClient = useQueryClient()
  const [viewMode, setViewMode] = useState<ViewMode>("table")
  const [dateFilter, setDateFilter] = useState<Date | null>(null)
  const [locationFilter, setLocationFilter] = useState<string | undefined>(undefined)
  const [sectionFilter, setSectionFilter] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<string>(
    () => searchParams.get("status") || "all"
  )

  useWebSocketQueryInvalidation()

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await axios.patch(`/api/reservations/${id}`, { status })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reservations"] })
      toast.success("وضعیت رزرو به‌روزرسانی شد")
    },
    onError: (error: { response?: { data?: { error?: string } } }) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی وضعیت")
    },
  })

  const handleStatusUpdate = (reservationId: string, newStatus: string) => {
    updateStatusMutation.mutate({ id: reservationId, status: newStatus })
  }

  const { data: reservationsData, isLoading: isLoadingReservations } = useQuery({
    queryKey: ["admin", "reservations", userIdFilter],
    queryFn: async () => {
      const url = userIdFilter ? `/api/reservations?userId=${encodeURIComponent(userIdFilter)}` : "/api/reservations"
      const response = await axios.get(url)
      return response.data.reservations || []
    },
  })

  const { data: sectionsData, isLoading: isLoadingSections } = useQuery({
    queryKey: ["sections"],
    queryFn: async () => {
      const response = await axios.get("/api/sections")
      return response.data.sections
    },
  })

  const { data: locationsData, isLoading: isLoadingLocations } = useQuery({
    queryKey: ["locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations?active=1")
      return response.data.locations || []
    },
  })

  // Sections with location for ReservationFilters (staff-style)
  const sectionsForFilter = useMemo(() => {
    if (!sectionsData) return []
    const locationsMap = new Map(
      (locationsData || []).map((l: { id: string; name: string }) => [l.id, l])
    )
    return sectionsData.map((section: { id: string; name: string; locationId?: string; location?: { id: string; name: string } }) => ({
      id: section.id,
      name: section.name,
      location: section.location ?? (section.locationId && locationsMap.get(section.locationId)
        ? { id: section.locationId, name: locationsMap.get(section.locationId)!.name }
        : undefined),
    }))
  }, [sectionsData, locationsData])

  // Client-side filtering (same logic as before, plus status and multi-section)
  const filteredReservations = useMemo(() => {
    let list = reservationsData || []
    if (dateFilter) {
      list = list.filter((r: { date: string }) => {
        const rDate = new Date(r.date)
        return (
          rDate.getFullYear() === dateFilter.getFullYear() &&
          rDate.getMonth() === dateFilter.getMonth() &&
          rDate.getDate() === dateFilter.getDate()
        )
      })
    }
    if (locationFilter) {
      list = list.filter((r: { section?: { locationId?: string } }) => r.section?.locationId === locationFilter)
    }
    if (sectionFilter.length > 0) {
      list = list.filter((r: { sectionId: string }) => sectionFilter.includes(r.sectionId))
    }
    if (statusFilter !== "all") {
      list = list.filter((r: { status: string }) => r.status === statusFilter)
    }
    return list
  }, [reservationsData, dateFilter, locationFilter, sectionFilter, statusFilter])

  const isLoading = isLoadingReservations || isLoadingSections || isLoadingLocations
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری رزروها...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">مدیریت رزروها</h1>
          <p className="body-large text-slate-400">لیست رزروها و به‌روزرسانی وضعیت</p>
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

      <ReservationFilters
        dateFilter={dateFilter}
        locationFilter={locationFilter}
        sectionFilter={sectionFilter}
        statusFilter={statusFilter}
        sections={sectionsForFilter}
        locations={locationsData}
        onDateChange={setDateFilter}
        onLocationChange={setLocationFilter}
        onSectionChange={setSectionFilter}
        onStatusChange={setStatusFilter}
        onClear={() => {
          setDateFilter(null)
          setLocationFilter(undefined)
          setSectionFilter([])
          setStatusFilter("all")
        }}
      />

      <Card variant="elevated" className="animate-fade-in">
        <CardHeader>
          <CardTitle className="h3-persian text-slate-100">
            رزروها
            <Badge variant="blue" size="sm" className="mr-3">
              {filteredReservations.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {filteredReservations.length === 0 ? (
              <div className="text-center py-12">
                <p className="body-large text-slate-400">رزروی یافت نشد</p>
              </div>
            ) : (
              filteredReservations.map((reservation: Record<string, unknown>) => (
                <ReservationCard
                  key={reservation.id as string}
                  reservation={reservation as Parameters<typeof ReservationCard>[0]["reservation"]}
                  onStatusUpdate={handleStatusUpdate}
                  isUpdating={updateStatusMutation.isPending}
                />
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function AdminReservationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-400">در حال بارگذاری...</div>}>
      <AdminReservationsPageInner />
    </Suspense>
  )
}
