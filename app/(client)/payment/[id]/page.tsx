"use client"

import { use } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import axios from "axios"
import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"

type PaymentMethodOption = {
  id: string
  name: string
  type: string
  gatewaySlug: string | null
  gatewayName: string | null
}

function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null)

  const { data: paymentData, isLoading: paymentLoading } = useQuery({
    queryKey: ["payment", id],
    queryFn: async () => {
      const response = await axios.get(`/api/payments/${id}`)
      return response.data.payment
    },
  })

  const { data: methodsData } = useQuery({
    queryKey: ["payment-methods", "reservation"],
    queryFn: async () => {
      const response = await axios.get("/api/payments/methods?feature=reservation")
      return response.data.methods as PaymentMethodOption[]
    },
  })

  const methods: PaymentMethodOption[] = methodsData ?? []
  const onlineMethods = methods.filter((m) => m.type === "online")

  const initiatePaymentMutation = useMutation({
    mutationFn: async (paymentMethodId?: string) => {
      const response = await axios.post("/api/payments/initiate", {
        paymentId: id,
        ...(paymentMethodId && { paymentMethodId }),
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
    if (
      paymentData?.status === "unpaid" &&
      onlineMethods.length === 1 &&
      !initiatePaymentMutation.isPending &&
      !selectedMethodId
    ) {
      initiatePaymentMutation.mutate(onlineMethods[0].id)
    }
  }, [paymentData, onlineMethods.length, initiatePaymentMutation.isPending])

  const handlePay = () => {
    if (onlineMethods.length === 1) {
      initiatePaymentMutation.mutate(onlineMethods[0].id)
      return
    }
    if (selectedMethodId) {
      initiatePaymentMutation.mutate(selectedMethodId)
    }
  }

  if (paymentLoading || initiatePaymentMutation.isPending) {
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
            ) : onlineMethods.length === 0 ? (
              <div className="text-center text-slate-400">
                در حال حاضر هیچ روش پرداخت آنلاینی برای رزرو فعال نیست.
              </div>
            ) : (
              <div className="space-y-3">
                {onlineMethods.length > 1 && (
                  <div className="space-y-2">
                    <p className="text-slate-300 text-sm">روش پرداخت را انتخاب کنید:</p>
                    {onlineMethods.map((m) => (
                      <label
                        key={m.id}
                        className="flex items-center gap-2 cursor-pointer rounded border border-slate-600 p-3 hover:bg-slate-800/50"
                      >
                        <input
                          type="radio"
                          name="method"
                          checked={selectedMethodId === m.id}
                          onChange={() => setSelectedMethodId(m.id)}
                          className="rounded"
                        />
                        <span className="text-slate-200">{m.name}</span>
                      </label>
                    ))}
                  </div>
                )}
                <Button
                  onClick={handlePay}
                  className="w-full"
                  disabled={onlineMethods.length > 1 && !selectedMethodId}
                >
                  پرداخت {paymentData?.amount?.toLocaleString()} تومان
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
