"use client"

import { use } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import apiClient from "@/lib/api/axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"

function ReservationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const queryClient = useQueryClient()

  const { data: reservationData, isLoading } = useQuery({
    queryKey: ["reservation", id],
    queryFn: async () => {
      const response = await apiClient.get(`/reservations/${id}`)
      return response.data as {
        reservation: Record<string, unknown>
        cancellation_hours?: number
        cancellation_policy?: string
      }
    },
  })

  const data = reservationData?.reservation
  const cancellationHours = reservationData?.cancellation_hours ?? 6
  const cancellationPolicy = reservationData?.cancellation_policy ?? ""

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/reservations/${id}/cancel`)
    },
    onSuccess: () => {
      toast.success("رزرو با موفقیت لغو شد")
      queryClient.invalidateQueries({ queryKey: ["reservation", id] })
      queryClient.invalidateQueries({ queryKey: ["my-reservations"] })
      router.refresh()
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در لغو رزرو")
    },
  })

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-dark">
        <div className="text-gold">در حال بارگذاری...</div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-dark">
        <div className="text-white">رزرو یافت نشد</div>
      </div>
    )
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-dark p-4">
        <div className="mx-auto max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle className="text-center text-2xl text-gold">
                جزئیات رزرو
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-400">وضعیت</span>
                  <span
                    className={`font-semibold ${
                      data.status === "confirmed" || data.status === "seated"
                        ? "text-green-400"
                        : data.status === "cancelled" || data.status === "no_show"
                        ? "text-red-400"
                        : data.status === "payment_completed"
                        ? "text-blue-400"
                        : "text-yellow-400"
                    }`}
                  >
                    {data.status === "confirmed"
                      ? "تایید شده"
                      : data.status === "cancelled"
                      ? "لغو شده"
                      : data.status === "no_show"
                      ? "عدم حضور"
                      : data.status === "seated"
                      ? "نشسته"
                      : data.status === "payment_completed"
                      ? "پرداخت انجام شده"
                      : "در انتظار پرداخت"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">تاریخ</span>
                  <span className="text-white">
                    {format(new Date(data.date), "EEEE، d MMMM yyyy", {
                      locale: faIR,
                    })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">سانس</span>
                  <span className="text-white">{data.sans}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">تعداد مهمان</span>
                  <span className="text-white">{data.guestCount} نفر</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">سکشن</span>
                  <span className="text-white">
                    {(data.section as { name?: string; viewType?: string })?.name}{" "}
                    – {(data.section as { name?: string; viewType?: string })?.viewType}
                  </span>
                </div>
                {data.guestNotes && (
                  <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
                    <p className="text-xs text-slate-400 mb-1">درخواست خاص</p>
                    <p className="text-sm text-slate-300">{(data as { guestNotes?: string }).guestNotes}</p>
                  </div>
                )}
                {cancellationPolicy && (
                  <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
                    <p className="text-xs text-slate-400 mb-1">سیاست لغو رزرو</p>
                    <p className="text-sm text-slate-300">{cancellationPolicy}</p>
                  </div>
                )}
                {data.payment && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-400">وضعیت پرداخت</span>
                      <span
                        className={`font-semibold ${
                          data.payment.status === "paid"
                            ? "text-green-400"
                            : "text-yellow-400"
                        }`}
                      >
                        {data.payment.status === "paid"
                          ? "پرداخت شده"
                          : "در انتظار پرداخت"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">مبلغ کل</span>
                      <span className="text-xl font-bold text-gold">
                        {data.payment.amount.toLocaleString()} تومان
                      </span>
                    </div>
                  </>
                )}
              </div>
              {data.status === "pending" && (data.payment as { status?: string })?.status === "unpaid" && (
                <Button
                  onClick={() => router.push(`/payment/${(data.payment as { id: string }).id}`)}
                  className="w-full"
                >
                  پرداخت
                </Button>
              )}
              {(data.status === "pending" || data.status === "confirmed") && (
                <Button
                  variant="outline"
                  onClick={() => cancelMutation.mutate()}
                  disabled={cancelMutation.isPending}
                  className="w-full border-red-500/50 text-red-400 hover:bg-red-500/10"
                >
                  {cancelMutation.isPending ? "در حال لغو..." : "لغو رزرو"}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ProtectedRoute>
  )
}

export default ReservationDetailPage
