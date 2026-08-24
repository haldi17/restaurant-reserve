"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import toast from "react-hot-toast"

const STATUS_LABELS: Record<string, string> = {
  assigned: "اختصاص داده شده",
  picked_up: "تحویل گرفتم",
  on_the_way: "در راه",
  delivered: "تحویل دادم",
}

const NEXT_STATUS: Record<string, string | null> = {
  assigned: "picked_up",
  picked_up: "on_the_way",
  on_the_way: "delivered",
  delivered: null,
}

type OrderItem = {
  id: string
  status: string
  deliveryStatus: string | null
  deliveryAddress: string | null
  deliveryRecipientName: string | null
  deliveryPhone: string | null
  location?: { id: string; name: string }
  items: Array<{
    id: string
    quantity: number
    unitPrice: number
    menuItem?: { id: string; name: string }
  }>
}

export default function CourierPage() {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["courier", "my-orders"],
    queryFn: async () => {
      const res = await axios.get("/api/courier/my-orders")
      return res.data.orders ?? []
    },
  })

  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, deliveryStatus }: { orderId: string; deliveryStatus: string }) => {
      await axios.patch(`/api/courier/orders/${orderId}/status`, { deliveryStatus })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courier", "my-orders"] })
      toast.success("وضعیت به‌روز شد")
    },
    onError: (e: unknown) => {
      const err = e as { response?: { data?: { error?: string } } }
      toast.error(err.response?.data?.error ?? "خطا")
    },
  })

  const orders = (data ?? []) as OrderItem[]

  if (isLoading) {
    return (
      <div className="p-5" dir="rtl">
        <p className="text-slate-400">در حال بارگذاری...</p>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="p-5 max-w-2xl mx-auto" dir="rtl">
        <Card className="bg-dark-100 border-slate-700">
          <CardContent className="py-10 text-center text-slate-400">
            سفارشی به شما اختصاص داده نشده است.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-4" dir="rtl">
      <h2 className="text-lg font-semibold text-slate-100">سفارشات من</h2>
      {orders.map((order) => (
        <Card key={order.id} className="bg-dark-100 border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-slate-200">
              سفارش #{order.id.slice(-8)} — {order.location?.name ?? ""}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-slate-400 text-sm">
              <p>آدرس: {order.deliveryAddress || "—"}</p>
              {order.deliveryRecipientName && <p>گیرنده: {order.deliveryRecipientName}</p>}
              {order.deliveryPhone && <p>تلفن: {order.deliveryPhone}</p>}
            </div>
            <div className="text-slate-300 text-sm">
              {order.items.map((item) => (
                <span key={item.id} className="ml-2">
                  {item.menuItem?.name ?? "آیتم"} × {item.quantity}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap pt-2">
              <span className="text-slate-500 text-sm">
                وضعیت: {STATUS_LABELS[order.deliveryStatus ?? "assigned"] ?? order.deliveryStatus}
              </span>
              {order.status !== "completed" && (() => {
                const next = NEXT_STATUS[order.deliveryStatus ?? "assigned"]
                if (!next) return null
                const label = next === "picked_up" ? "تحویل گرفتم" : next === "on_the_way" ? "در راه" : "تحویل دادم"
                return (
                  <Button
                    size="sm"
                    onClick={() => updateStatusMutation.mutate({ orderId: order.id, deliveryStatus: next })}
                    disabled={updateStatusMutation.isPending}
                  >
                    {label}
                  </Button>
                )
              })()}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
