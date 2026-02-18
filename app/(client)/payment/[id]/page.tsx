"use client"

import { use } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import axios from "axios"
import { useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"

function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)

  const { data: paymentData, isLoading } = useQuery({
    queryKey: ["payment", id],
    queryFn: async () => {
      const response = await axios.get(`/api/payments/${id}`)
      return response.data.payment
    },
  })

  const initiatePaymentMutation = useMutation({
    mutationFn: async () => {
      const response = await axios.post("/api/payments/initiate", {
        paymentId: id,
      })
      return response.data
    },
    onSuccess: (data) => {
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl
      }
    },
  })

  useEffect(() => {
    if (paymentData && paymentData.status === "unpaid" && !initiatePaymentMutation.isPending) {
      initiatePaymentMutation.mutate()
    }
  }, [paymentData])

  if (isLoading || initiatePaymentMutation.isPending) {
    return (
      <ProtectedRoute>
        <div className="flex min-h-screen items-center justify-center bg-dark">
          <Card className="w-full max-w-md">
            <CardContent className="p-8 text-center">
              <div className="text-gold">در حال هدایت به درگاه پرداخت...</div>
            </CardContent>
          </Card>
        </div>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen items-center justify-center bg-dark p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center text-gold">پرداخت</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {paymentData?.status === "paid" ? (
              <div className="text-center text-green-400">
                پرداخت با موفقیت انجام شد
              </div>
            ) : (
              <div className="text-center">
                <Button
                  onClick={() => initiatePaymentMutation.mutate()}
                  className="w-full"
                >
                  پرداخت {paymentData?.amount.toLocaleString()} تومان
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedRoute>
  )
}

export default PaymentPage
