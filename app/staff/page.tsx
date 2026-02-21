"use client"

import { useEffect, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useWebSocket } from "@/hooks/useWebSocket"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { useNotifications } from "@/hooks/useNotifications"
import { useSoundManager } from "@/components/staff/notifications/SoundManager"
import { NotificationBadge } from "@/components/staff/notifications/NotificationBadge"
import { NotificationCenter } from "@/components/staff/notifications/NotificationCenter"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import toast from "react-hot-toast"
import { CheckCircle2, XCircle, Clock } from "lucide-react"

export default function StaffDashboard() {
  const { socket, isConnected } = useWebSocket()
  const { addNotification } = useNotifications()
  const { isMuted } = useSoundManager(true)
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false)
  const queryClient = useQueryClient()
  const [reservations, setReservations] = useState<any[]>([])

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

  const { data: reservationsData, isLoading } = useQuery({
    queryKey: ["staff", "reservations"],
    queryFn: async () => {
      const response = await axios.get("/api/reservations?staffSections=true")
      return response.data.reservations || []
    },
    refetchInterval: 5000, // Refetch every 5 seconds
  })

  useEffect(() => {
    if (reservationsData) {
      setReservations(reservationsData)
    }
  }, [reservationsData])

  // Note: Query invalidation is handled by useWebSocketQueryInvalidation hook
  // React Query will automatically refetch when queries are invalidated

  const todayReservations = reservations.filter((r) => {
    const rDate = new Date(r.date)
    const today = new Date()
    return (
      rDate.getFullYear() === today.getFullYear() &&
      rDate.getMonth() === today.getMonth() &&
      rDate.getDate() === today.getDate()
    )
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری رزروها...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-12 flex items-center justify-between">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">داشبورد کارکنان</h1>
          <p className="body-large text-slate-400">رزروهای امروز و به‌روزرسانی‌های لحظه‌ای</p>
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

      <Card variant="elevated" className="animate-fade-in">
        <CardHeader>
          <CardTitle className="h3-persian text-slate-100">
            رزروهای امروز
            <Badge variant="blue" size="sm" className="mr-3">
              {todayReservations.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {todayReservations.length === 0 ? (
              <div className="text-center py-12">
                <p className="body-large text-slate-400">رزروی برای امروز وجود ندارد</p>
              </div>
            ) : (
              todayReservations.map((reservation) => (
                <Card
                  key={reservation.id}
                  variant="outlined"
                  hover
                  className="border-slate-700 animate-fade-in"
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="h4 font-heading font-semibold text-slate-100 mb-2">
                          {reservation.user?.name || reservation.user?.phone}
                        </p>
                        <div className="flex items-center gap-4 flex-wrap">
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span className="body-small text-slate-400">
                              {format(new Date(reservation.date), "d MMMM yyyy", {
                                locale: faIR,
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span className="body-small text-slate-400">{reservation.sans}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <span className="body-small text-slate-400">
                              سکشن {reservation.section?.name} - {reservation.guestCount} نفر
                              {reservation.table && ` - میز ${reservation.table.name}`}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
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
                        {reservation.paymentStatus === "paid" && reservation.status !== "payment_completed" && (
                          <Badge variant="success" style="subtle" size="sm">
                            پرداخت شده
                          </Badge>
                        )}
                        {reservation.status === "pending" && (
                          <div className="flex gap-1 mt-2">
                            <Button
                              variant="success"
                              size="xs"
                              onClick={() => handleStatusUpdate(reservation.id, "confirmed")}
                              disabled={updateStatusMutation.isPending}
                            >
                              <CheckCircle2 className="w-3 h-3 ml-1" />
                              تایید
                            </Button>
                            <Button
                              variant="danger"
                              size="xs"
                              onClick={() => handleStatusUpdate(reservation.id, "cancelled")}
                              disabled={updateStatusMutation.isPending}
                            >
                              <XCircle className="w-3 h-3 ml-1" />
                              لغو
                            </Button>
                          </div>
                        )}
                        {reservation.status === "confirmed" && (
                          <div className="flex gap-1 mt-2">
                            <Button
                              variant="success"
                              size="xs"
                              onClick={() => handleStatusUpdate(reservation.id, "seated")}
                              disabled={updateStatusMutation.isPending}
                            >
                              تایید نشسته
                            </Button>
                            <Button
                              variant="danger"
                              size="xs"
                              onClick={() => handleStatusUpdate(reservation.id, "cancelled")}
                              disabled={updateStatusMutation.isPending}
                            >
                              <XCircle className="w-3 h-3 ml-1" />
                              لغو
                            </Button>
                          </div>
                        )}
                        {reservation.status === "seated" && (
                          <Button
                            variant="success"
                            size="xs"
                            onClick={() => handleStatusUpdate(reservation.id, "payment_completed")}
                            disabled={updateStatusMutation.isPending}
                            className="mt-2"
                          >
                            پرداخت انجام شد
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <NotificationCenter
        open={notificationCenterOpen}
        onClose={() => setNotificationCenterOpen(false)}
      />
    </div>
  )
}
