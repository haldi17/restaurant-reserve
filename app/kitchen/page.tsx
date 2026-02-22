"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const ALERT_MINUTES = 15

export default function KitchenPage() {
  useWebSocketQueryInvalidation()
  const [station, setStation] = useState<string>("")

  const { data: stationsData } = useQuery({
    queryKey: ["kitchen", "stations"],
    queryFn: async () => {
      const res = await axios.get("/api/kitchen/stations")
      return res.data.stations ?? []
    },
  })
  const stations = stationsData ?? []

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["kitchen", "orders", station || "all"],
    queryFn: async () => {
      const url = station ? `/api/kitchen/orders?station=${encodeURIComponent(station)}` : "/api/kitchen/orders"
      const res = await axios.get(url)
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
      <div className="flex flex-wrap items-center gap-4">
        <label className="text-slate-400 text-sm">ایستگاه:</label>
        <Select value={station || "all"} onValueChange={(v) => setStation(v === "all" ? "" : v)}>
          <SelectTrigger className="w-[180px] bg-dark-900 border-slate-600">
            <SelectValue placeholder="همه" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            {stations.map((s: { id: string; name: string }) => (
              <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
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
                    onRecall={() => updateStatus(order.id, "confirmed")}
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
                    onRecall={() => updateStatus(order.id, "preparing")}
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
  onRecall,
}: {
  order: any
  onStartPreparing?: () => void
  onMarkReady?: () => void
  onBump?: () => void
  onRecall?: () => void
}) {
  const tableName = order.table?.displayName || order.table?.name || "—"
  const sectionName = order.section?.name || "—"
  const createdAt = order.createdAt
    ? new Date(order.createdAt).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
    : "—"
  const createdDate = order.createdAt ? new Date(order.createdAt).getTime() : 0
  const elapsedMinutes = createdDate ? Math.floor((Date.now() - createdDate) / 60000) : 0
  const isLate = elapsedMinutes >= ALERT_MINUTES

  return (
    <div className="rounded-lg border border-white/10 bg-dark-800/50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-200">میز {tableName}</span>
        <span className="text-xs text-slate-400">{sectionName} • {createdAt}</span>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {order.isPriority && (
          <Badge variant="destructive" className="text-xs">عجله</Badge>
        )}
        <span className={`text-xs ${isLate ? "text-red-400 font-medium" : "text-slate-500"}`}>
          {elapsedMinutes} دقیقه
        </span>
        {isLate && (
          <Badge variant="outline" className="text-xs border-red-500/50 text-red-400">دیر شده</Badge>
        )}
      </div>
      <ul className="text-sm text-slate-300 space-y-1">
        {(order.items ?? []).map((item: any) => (
          <li key={item.id}>
            {item.quantity}× {item.menuItem?.name ?? "—"}
            {item.variantSnapshot?.name && ` (${item.variantSnapshot.name})`}
            {item.lineNote && <span className="text-bronze-400"> — {item.lineNote}</span>}
          </li>
        ))}
      </ul>
      <div className="flex gap-2 pt-2 flex-wrap">
        {onStartPreparing && (
          <Button size="sm" onClick={onStartPreparing}>شروع پخت</Button>
        )}
        {onMarkReady && (
          <Button size="sm" variant="secondary" onClick={onMarkReady}>آماده</Button>
        )}
        {onRecall && (
          <Button size="sm" variant="ghost" className="text-slate-400" onClick={onRecall}>برگرداندن</Button>
        )}
        {onBump && (
          <Button size="sm" variant="outline" onClick={onBump}>حذف از تابلو</Button>
        )}
      </div>
    </div>
  )
}
