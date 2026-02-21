"use client"

import { useQuery, useMutation } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils/cn"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { useAuth } from "@/hooks/useAuth"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { useState } from "react"
import toast from "react-hot-toast"

export default function CustomerClubPage() {
  const { user } = useAuth()
  const [feedback, setFeedback] = useState("")
  const [rating, setRating] = useState<number | null>(null)

  const { data: reservations } = useQuery({
    queryKey: ["customer-club", "reservations"],
    queryFn: async () => {
      const response = await axios.get("/api/reservations")
      return response.data.reservations || []
    },
    enabled: !!user,
  })

  const { data: customerClubData } = useQuery({
    queryKey: ["customer-club", "stats"],
    queryFn: async () => {
      // This would be a dedicated endpoint
      const response = await axios.get(`/api/customer-club/${user?.id}`)
      return response.data
    },
    enabled: !!user,
  })

  const submitFeedbackMutation = useMutation({
    mutationFn: async (data: { feedback: string; rating: number }) => {
      await axios.post("/api/customer-club/feedback", data)
    },
    onSuccess: () => {
      toast.success("نظر شما ثبت شد")
      setFeedback("")
      setRating(null)
    },
    onError: () => {
      toast.error("خطا در ثبت نظر")
    },
  })

  const handleSubmitFeedback = () => {
    if (!feedback || !rating) {
      toast.error("لطفا نظر و امتیاز را وارد کنید")
      return
    }
    submitFeedbackMutation.mutate({ feedback, rating })
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-dark-50 bg-gradient-luxury pt-24 pb-12 md:pt-28 lg:pb-16">
        <div className="page-frame content-canvas">
          <div className="container-content mx-auto max-w-5xl">
          <div className="mb-12 text-center">
            <h1 className="h1-persian text-gradient-bronze mb-2">باشگاه مشتریان</h1>
            <p className="body-large text-slate-400">تاریخچه رزروها و نظرات شما</p>
          </div>

          <div className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            <Card variant="elevated" hover className="animate-fade-in">
              <CardHeader>
                <div className="w-12 h-12 rounded-xl bg-gradient-bronze flex items-center justify-center mb-4 shadow-bronze-glow">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <CardTitle className="label text-slate-400 uppercase">تعداد رزروها</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="display-2 text-gradient-bronze font-heading font-bold">
                  {customerClubData?.bookingCount || reservations?.length || 0}
                </p>
              </CardContent>
            </Card>

            <Card variant="elevated" hover className="animate-fade-in" style={{ animationDelay: "100ms" }}>
              <CardHeader>
                <div className="w-12 h-12 rounded-xl bg-gradient-blue flex items-center justify-center mb-4 shadow-blue-glow">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <CardTitle className="label text-slate-400 uppercase">آخرین رزرو</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="h4 font-heading font-semibold text-slate-200">
                  {customerClubData?.lastBookingDate
                    ? format(
                        new Date(customerClubData.lastBookingDate),
                        "d MMMM yyyy",
                        { locale: faIR }
                      )
                    : "-"}
                </p>
              </CardContent>
            </Card>

            <Card variant="elevated" hover className="animate-fade-in" style={{ animationDelay: "200ms" }}>
              <CardHeader>
                <div className="w-12 h-12 rounded-xl bg-gradient-sunset flex items-center justify-center mb-4 shadow-bronze-glow">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <CardTitle className="label text-slate-400 uppercase">مجموع هزینه</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="display-2 text-gradient-bronze font-heading font-bold">
                  {customerClubData?.totalSpent?.toLocaleString() || 0}
                </p>
                <p className="body-small text-slate-400 mt-1">تومان</p>
              </CardContent>
            </Card>
          </div>

          <Card variant="elevated" className="mb-6 animate-fade-in" style={{ animationDelay: "300ms" }}>
            <CardHeader>
              <CardTitle className="h3-persian text-slate-100">تاریخچه رزروها</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {reservations?.map((reservation: any) => (
                  <Card
                    key={reservation.id}
                    variant="outlined"
                    hover
                    className="border-slate-700"
                  >
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="h4 font-heading font-semibold text-slate-100 mb-3">
                            {format(new Date(reservation.date), "EEEE، d MMMM yyyy", {
                              locale: faIR,
                            })}
                          </p>
                          <div className="flex items-center gap-4 flex-wrap">
                            <Badge variant="blue" style="subtle" size="sm">
                              سانس: {reservation.sans}
                            </Badge>
                            <Badge variant="bronze" style="subtle" size="sm">
                              سکشن: {reservation.section?.name}
                            </Badge>
                            <Badge variant="slate" style="subtle" size="sm">
                              {reservation.guestCount} نفر
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <Badge
                            variant={reservation.paymentStatus === "paid" ? "success" : "warning"}
                            size="sm"
                          >
                            {reservation.paymentStatus === "paid"
                              ? "پرداخت شده"
                              : "در انتظار پرداخت"}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card variant="elevated" className="animate-fade-in" style={{ animationDelay: "400ms" }}>
            <CardHeader>
              <CardTitle className="h3-persian text-slate-100">ارسال نظر و پیشنهاد</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <label className="label text-slate-300 block mb-3">امتیاز</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setRating(star)}
                      className={cn(
                        "text-3xl transition-all duration-200 hover:scale-110",
                        rating && star <= rating
                          ? "text-bronze-400 drop-shadow-bronze-glow"
                          : "text-slate-600 hover:text-slate-400"
                      )}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label text-slate-300 block mb-3">نظر</label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-700 bg-dark-200 p-4 text-slate-100 placeholder:text-slate-500 focus:border-bronze-500 focus:outline-none focus:ring-4 focus:ring-bronze-500/20 transition-all duration-200"
                  rows={4}
                  placeholder="نظر خود را بنویسید..."
                />
              </div>
              <Button
                onClick={handleSubmitFeedback}
                disabled={submitFeedbackMutation.isPending}
                isLoading={submitFeedbackMutation.isPending}
                size="lg"
                className="w-full"
              >
                ارسال نظر
              </Button>
            </CardContent>
          </Card>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  )
}
