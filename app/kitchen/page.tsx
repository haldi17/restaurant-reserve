"use client"

import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default function KitchenPage() {
  useWebSocketQueryInvalidation()

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["kitchen", "orders"],
    queryFn: async () => {
      const res = await axios.get("/api/kitchen/orders")
      return res.data.orders ?? []
    },
    refetchInterval: 60000,
  })

  const updateStatus = async (orderId: string, status: string) => {
    await axios.patch(`/api/kitchen/orders/${orderId}`, { status })
  }

  const confirmed = orders.filter((o: any) => o.status === "confirmed")
  const preparing = orders.filter((o: any) => o.status === "preparing")
  const ready = orders.filter((o: any) => o.status === "ready")

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-slate-400">در حال بارگذاری سفارشات...</div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-bronze-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">جدید</CardTitle>
          </CardHeader>
          <CardContent>
            {confirmed.length === 0 ? (
              <p className="text-slate-500 text-sm">بدون سفارش</p>
            ) : (
              <div className="space-y-3">
                {confirmed.map((order: any) => (
                  <OrderTicket
                    key={order.id}
                    order={order}
                    onStartPreparing={() => updateStatus(order.id, "preparing")}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="border-blue-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">در حال پخت</CardTitle>
          </CardHeader>
          <CardContent>
            {preparing.length === 0 ? (
              <p className="text-slate-500 text-sm">بدون سفارش</p>
            ) : (
              <div className="space-y-3">
                {preparing.map((order: any) => (
                  <OrderTicket
                    key={order.id}
                    order={order}
                    onMarkReady={() => updateStatus(order.id, "ready")}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="border-green-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">آماده</CardTitle>
          </CardHeader>
          <CardContent>
            {ready.length === 0 ? (
              <p className="text-slate-500 text-sm">بدون سفارش</p>
            ) : (
              <div className="space-y-3">
                {ready.map((order: any) => (
                  <OrderTicket
                    key={order.id}
                    order={order}
                    onBump={() => updateStatus(order.id, "completed")}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function OrderTicket({
  order,
  onStartPreparing,
  onMarkReady,
  onBump,
}: {
  order: any
  onStartPreparing?: () => void
  onMarkReady?: () => void
  onBump?: () => void
}) {
  const tableName = order.table?.displayName || order.table?.name || "—"
  const sectionName = order.section?.name || "—"
  const createdAt = order.createdAt
    ? new Date(order.createdAt).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
    : "—"

  return (
    <div className="rounded-lg border border-white/10 bg-dark-800/50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-200">میز {tableName}</span>
        <span className="text-xs text-slate-400">{sectionName} • {createdAt}</span>
      </div>
      {order.isPriority && (
        <Badge variant="destructive" className="text-xs">عجله</Badge>
      )}
      <ul className="text-sm text-slate-300 space-y-1">
        {(order.items ?? []).map((item: any) => (
          <li key={item.id}>
            {item.quantity}× {item.menuItem?.name ?? "—"}
            {item.variantSnapshot?.name && ` (${item.variantSnapshot.name})`}
            {item.lineNote && <span className="text-bronze-400"> — {item.lineNote}</span>}
          </li>
        ))}
      </ul>
      <div className="flex gap-2 pt-2">
        {onStartPreparing && (
          <Button size="sm" onClick={onStartPreparing}>شروع پخت</Button>
        )}
        {onMarkReady && (
          <Button size="sm" variant="secondary" onClick={onMarkReady}>آماده</Button>
        )}
        {onBump && (
          <Button size="sm" variant="outline" onClick={onBump}>حذف از تابلو</Button>
        )}
      </div>
    </div>
  )
}
