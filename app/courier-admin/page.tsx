"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import toast from "react-hot-toast"

type OrderItem = {
  id: string
  orderType: string
  status: string
  deliveryStatus: string | null
  deliveryAddress: string | null
  deliveryRecipientName: string | null
  deliveryPhone: string | null
  locationId: string
  location?: { id: string; name: string }
  courierId: string | null
  courier?: { id: string; name: string; phone: string | null } | null
  items: Array<{
    id: string
    quantity: number
    unitPrice: number
    menuItem?: { id: string; name: string }
  }>
}

type CourierItem = {
  id: string
  name: string
  phone: string | null
  isActive: boolean
}

export default function CourierAdminPage() {
  const queryClient = useQueryClient()
  const [locationFilter, setLocationFilter] = useState<string>("")

  const { data: locationsData } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: async () => {
      const res = await axios.get("/api/locations?active=1")
      return res.data.locations ?? []
    },
  })

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["admin", "delivery-orders", locationFilter || "all"],
    queryFn: async () => {
      const params = locationFilter ? { locationId: locationFilter } : {}
      const res = await axios.get("/api/admin/delivery-orders", { params })
      return res.data.orders ?? []
    },
  })

  const assignMutation = useMutation({
    mutationFn: async ({ orderId, courierId }: { orderId: string; courierId: string }) => {
      await axios.post(`/api/admin/delivery-orders/${orderId}/assign`, { courierId })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "delivery-orders"] })
      toast.success("سفارش به پیک اختصاص داده شد")
    },
    onError: (e: unknown) => {
      const err = e as { response?: { data?: { error?: string } } }
      toast.error(err.response?.data?.error ?? "خطا در اختصاص")
    },
  })

  const orders = (ordersData ?? []) as OrderItem[]
  const locations = locationsData ?? []

  return (
    <div className="p-5 max-w-5xl mx-auto" dir="rtl">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-lg font-semibold text-slate-100">سفارشات آماده تحویل (پیک)</h2>
        <Select value={locationFilter || "all"} onValueChange={(v) => setLocationFilter(v === "all" ? "" : v)}>
          <SelectTrigger className="w-[200px] bg-dark-100 border-slate-600 text-slate-200">
            <SelectValue placeholder="همه مکان‌ها" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه مکان‌ها</SelectItem>
            {locations.map((loc: { id: string; name: string }) => (
              <SelectItem key={loc.id} value={loc.id}>
                {loc.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {ordersLoading ? (
        <p className="text-slate-400">در حال بارگذاری...</p>
      ) : orders.length === 0 ? (
        <Card className="bg-dark-100 border-slate-700">
          <CardContent className="py-10 text-center text-slate-400">
            سفارش تحویلی آماده‌ای در حال حاضر وجود ندارد.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderAssignCard
              key={order.id}
              order={order}
              locationId={order.locationId}
              onAssign={(courierId) => assignMutation.mutate({ orderId: order.id, courierId })}
              isAssigning={assignMutation.isPending}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function OrderAssignCard({
  order,
  locationId,
  onAssign,
  isAssigning,
}: {
  order: OrderItem
  locationId: string
  onAssign: (courierId: string) => void
  isAssigning: boolean
}) {
  const [selectedCourierId, setSelectedCourierId] = useState<string>("")

  const { data: couriersData } = useQuery({
    queryKey: ["admin", "couriers", locationId],
    queryFn: async () => {
      const res = await axios.get("/api/admin/couriers", { params: { locationId } })
      return res.data.couriers ?? []
    },
  })

  const couriers = (couriersData ?? []) as CourierItem[]
  const isAssigned = !!order.courierId

  return (
    <Card className="bg-dark-100 border-slate-700">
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
        {isAssigned ? (
          <p className="text-bronze-400 text-sm">پیک: {order.courier?.name ?? ""}</p>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={selectedCourierId} onValueChange={setSelectedCourierId}>
              <SelectTrigger className="w-[220px] bg-dark-50 border-slate-600 text-slate-200">
                <SelectValue placeholder="انتخاب پیک" />
              </SelectTrigger>
              <SelectContent>
                {couriers.filter((c) => c.isActive).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.phone ? `— ${c.phone}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              onClick={() => selectedCourierId && onAssign(selectedCourierId)}
              disabled={!selectedCourierId || isAssigning}
            >
              اختصاص به پیک
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
