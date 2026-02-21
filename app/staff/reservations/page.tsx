"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useWebSocket } from "@/hooks/useWebSocket"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { ReservationCard } from "@/components/staff/reservations/ReservationCard"
import { ReservationFilters } from "@/components/staff/reservations/ReservationFilters"
import { CreateReservationForm } from "@/components/staff/reservations/CreateReservationForm"
import { useAuth } from "@/hooks/useAuth"
import { useNotifications } from "@/hooks/useNotifications"
import { useSoundManager } from "@/components/staff/notifications/SoundManager"
import { NotificationBadge } from "@/components/staff/notifications/NotificationBadge"
import { NotificationCenter } from "@/components/staff/notifications/NotificationCenter"
import toast from "react-hot-toast"

export default function StaffReservationsPage() {
  const { socket, isConnected } = useWebSocket()
  const { user } = useAuth()
  const { addNotification } = useNotifications()
  const { isMuted } = useSoundManager(true)
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false)
  const queryClient = useQueryClient()
  const [reservations, setReservations] = useState<any[]>([])
  const [dateFilter, setDateFilter] = useState<Date | null>(null)
  const [locationFilter, setLocationFilter] = useState<string | undefined>(undefined)
  const [sectionFilter, setSectionFilter] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<string>("confirmed") // Default to confirmed
  const [activeTab, setActiveTab] = useState<"list" | "create">("list")

  // Use centralized WebSocket query invalidation
  useWebSocketQueryInvalidation()

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await axios.patch(`/api/reservations/${id}`, { status })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff", "reservations"] })
      toast.success("وضعیت رزرو به‌روزرسانی شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی وضعیت")
    },
  })

  const handleStatusUpdate = (reservationId: string, newStatus: string) => {
    updateStatusMutation.mutate({ id: reservationId, status: newStatus })
  }

  const { data: reservationsData, isLoading: isLoadingReservations } = useQuery({
    queryKey: ["staff", "reservations"],
    queryFn: async () => {
      const response = await axios.get("/api/reservations?staffSections=true")
      return response.data.reservations || []
    },
    refetchInterval: 5000, // Refetch every 5 seconds as fallback
  })

  // Get staff's assigned sections
  const { data: assignedSections, isLoading: isLoadingSections } = useQuery({
    queryKey: ["staff", "sections", user?.id],
    queryFn: async () => {
      const response = await axios.get("/api/staff/sections")
      return response.data.sections || []
    },
    enabled: !!user,
  })

  useEffect(() => {
    if (reservationsData) {
      setReservations(reservationsData)
    }
  }, [reservationsData])

  // Note: Query invalidation is handled by useWebSocketQueryInvalidation hook
  // React Query will automatically refetch when queries are invalidated

  // Filter reservations
  let filteredReservations = reservations

  // Filter by status
  if (statusFilter !== "all") {
    filteredReservations = filteredReservations.filter(
      (r: any) => r.status === statusFilter
    )
  }

  if (dateFilter) {
    filteredReservations = filteredReservations.filter((r: any) => {
      const rDate = new Date(r.date)
      return (
        rDate.getFullYear() === dateFilter.getFullYear() &&
        rDate.getMonth() === dateFilter.getMonth() &&
        rDate.getDate() === dateFilter.getDate()
      )
    })
  }

  if (locationFilter) {
    filteredReservations = filteredReservations.filter(
      (r: any) => r.section?.locationId === locationFilter
    )
  }

  if (sectionFilter.length > 0) {
    filteredReservations = filteredReservations.filter(
      (r: any) => sectionFilter.includes(r.sectionId)
    )
  }

  const isLoading = isLoadingReservations || (!!user && isLoadingSections)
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
          <p className="body-large text-slate-400">رزروها و به‌روزرسانی‌های لحظه‌ای</p>
        </div>
        <div className="flex items-center gap-3">
          <NotificationBadge onClick={() => setNotificationCenterOpen(true)} />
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
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-2 border-b border-slate-700">
        <button
          type="button"
          onClick={() => setActiveTab("list")}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === "list"
              ? "text-bronze-400 border-b-2 border-bronze-400"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          لیست رزروها
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("create")}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === "create"
              ? "text-bronze-400 border-b-2 border-bronze-400"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          رزرو جدید
        </button>
      </div>

      {activeTab === "list" ? (
        <>
          <ReservationFilters
            dateFilter={dateFilter}
            locationFilter={locationFilter}
            sectionFilter={sectionFilter}
            statusFilter={statusFilter}
            sections={assignedSections || []}
            onDateChange={setDateFilter}
            onLocationChange={setLocationFilter}
            onSectionChange={setSectionFilter}
            onStatusChange={setStatusFilter}
            onClear={() => {
              setDateFilter(null)
              setLocationFilter(undefined)
              setSectionFilter([])
              setStatusFilter("confirmed") // Reset to confirmed by default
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
                  filteredReservations.map((reservation) => (
                    <ReservationCard
                      key={reservation.id}
                      reservation={reservation}
                      onStatusUpdate={handleStatusUpdate}
                      isUpdating={updateStatusMutation.isPending}
                    />
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <CreateReservationForm
          onSuccess={() => {
            setActiveTab("list")
            queryClient.invalidateQueries({ queryKey: ["staff", "reservations"] })
          }}
        />
      )}

      <NotificationCenter
        open={notificationCenterOpen}
        onClose={() => setNotificationCenterOpen(false)}
      />
    </div>
  )
}
