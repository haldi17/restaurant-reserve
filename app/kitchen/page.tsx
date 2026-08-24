"use client"

import { useState, useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core"
import { CSS } from "@dnd-kit/utilities"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils/cn"
import toast from "react-hot-toast"
import {
  ChefHat,
  Clock,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Zap,
  UtensilsCrossed,
  GripVertical,
  Loader2,
  Package,
} from "lucide-react"

const DEFAULT_ALERT_MINUTES = 15
const COLUMN_IDS = ["confirmed", "preparing", "ready"] as const
type ColumnId = (typeof COLUMN_IDS)[number]

type OrderWithPending = { order: any; isPending: boolean }

function getDisplayOrders(
  confirmed: any[],
  preparing: any[],
  ready: any[],
  optimisticMoves: Record<string, { to: ColumnId }>
): { confirmed: OrderWithPending[]; preparing: OrderWithPending[]; ready: OrderWithPending[] } {
  const opt = (id: string) => optimisticMoves[id]?.to
  return {
    confirmed: [
      ...confirmed.filter((o) => opt(o.id) !== "preparing" && opt(o.id) !== "ready"),
      ...preparing.filter((o) => opt(o.id) === "confirmed"),
      ...ready.filter((o) => opt(o.id) === "confirmed"),
    ].map((o) => ({ order: o, isPending: o.status !== "confirmed" })),
    preparing: [
      ...preparing.filter((o) => opt(o.id) !== "confirmed" && opt(o.id) !== "ready"),
      ...confirmed.filter((o) => opt(o.id) === "preparing"),
      ...ready.filter((o) => opt(o.id) === "preparing"),
    ].map((o) => ({ order: o, isPending: o.status !== "preparing" })),
    ready: [
      ...ready.filter((o) => opt(o.id) !== "confirmed" && opt(o.id) !== "preparing"),
      ...confirmed.filter((o) => opt(o.id) === "ready"),
      ...preparing.filter((o) => opt(o.id) === "ready"),
    ].map((o) => ({ order: o, isPending: o.status !== "ready" })),
  }
}

export default function KitchenPage() {
  const queryClient = useQueryClient()
  useWebSocketQueryInvalidation()
  const [station, setStation] = useState<string>("")
  const [activeOrder, setActiveOrder] = useState<{ order: any; variant: ColumnId } | null>(null)
  const [optimisticMoves, setOptimisticMoves] = useState<Record<string, { to: ColumnId }>>({})

  const { data: stationsData } = useQuery({
    queryKey: ["kitchen", "stations"],
    queryFn: async () => {
      const res = await axios.get("/api/kitchen/stations")
      return res.data.stations ?? []
    },
  })
  const stations = stationsData ?? []

  const { data: kdsSettingsData } = useQuery({
    queryKey: ["kitchen", "settings"],
    queryFn: async () => {
      const res = await axios.get("/api/kitchen/settings", { withCredentials: true })
      return res.data.kds_settings ?? { alertMinutes: 15, defaultPrepMinutes: 10, busynessFactor: 1.0 }
    },
  })
  const kdsSettings = kdsSettingsData ?? { alertMinutes: 15, defaultPrepMinutes: 10, busynessFactor: 1.0 }

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["kitchen", "orders", station || "all"],
    queryFn: async () => {
      const url = station
        ? `/api/kitchen/orders?station=${encodeURIComponent(station)}`
        : "/api/kitchen/orders"
      const res = await axios.get(url)
      return res.data.orders ?? []
    },
    refetchInterval: 60000,
  })

  const updateStatus = (orderId: string, status: string) =>
    axios.patch(`/api/kitchen/orders/${orderId}`, { status })

  const confirmed = orders.filter((o: any) => o.status === "confirmed")
  const preparing = orders.filter((o: any) => o.status === "preparing")
  const ready = orders.filter((o: any) => o.status === "ready")

  const display = getDisplayOrders(confirmed, preparing, ready, optimisticMoves)

  // Clear optimistic state only when server data (or WS-driven refetch) confirms the order is in the target column.
  // This avoids the order jumping back to the start column while refetch is in flight (e.g. slow dev compile).
  useEffect(() => {
    setOptimisticMoves((prev) => {
      let changed = false
      const next = { ...prev }
      for (const orderId of Object.keys(next)) {
        const order = orders.find((o: any) => o.id === orderId)
        if (order && order.status === next[orderId].to) {
          delete next[orderId]
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [orders])

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const order = orders.find((o: any) => o.id === active.id)
    if (order) setActiveOrder({ order, variant: order.status as ColumnId })
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveOrder(null)
    if (!over || over.id === active.id) return
    const orderId = String(active.id)
    const newStatus = String(over.id) as ColumnId
    if (!COLUMN_IDS.includes(newStatus)) return
    const order = orders.find((o: any) => o.id === orderId)
    if (!order || order.status === newStatus) return

    setOptimisticMoves((prev) => ({ ...prev, [orderId]: { to: newStatus } }))

    updateStatus(orderId, newStatus)
      .then(() => {
        // Invalidate so React Query refetches; WS may also emit and trigger refetch.
        // Do NOT clear optimistic state here — clear only in useEffect when `orders` has the new status,
        // so the ticket stays in the target column until server data is in (no jump back in slow dev).
        queryClient.invalidateQueries({ queryKey: ["kitchen", "orders"] })
      })
      .catch(() => {
        toast.error("تغییر وضعیت سفارش انجام نشد. دوباره تلاش کنید.")
        setOptimisticMoves((prev) => {
          const next = { ...prev }
          delete next[orderId]
          return next
        })
      })
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 p-8">
        <div className="h-14 w-14 rounded-2xl border-2 border-bronze-500/30 border-t-bronze-400 animate-spin" />
        <p className="text-slate-400 font-medium">در حال بارگذاری سفارشات...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-5.5rem)] p-5">
      {/* Station filter - app theme pills */}
      <div className="shrink-0 mb-5">
        <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">ایستگاه</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStation("")}
            className={cn(
              "rounded-xl px-5 py-2.5 text-sm font-semibold transition-all border-2",
              !station
                ? "bg-bronze-500/20 border-bronze-500/60 text-bronze-200 shadow-bronze-glow"
                : "border-slate-600/50 bg-slate-700/30 text-slate-400 hover:border-slate-500 hover:text-slate-200"
            )}
          >
            همه
          </button>
          {stations.map((s: { id: string; name: string }) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStation(s.name)}
              className={cn(
                "rounded-xl px-5 py-2.5 text-sm font-semibold transition-all border-2",
                station === s.name
                  ? "bg-bronze-500/20 border-bronze-500/60 text-bronze-200 shadow-bronze-glow"
                  : "border-slate-600/50 bg-slate-700/30 text-slate-400 hover:border-slate-500 hover:text-slate-200"
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        {/* Three columns - Card + app theme */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 min-h-0">
          <StatusColumn
            id="confirmed"
            title="جدید"
            count={display.confirmed.length}
            icon={UtensilsCrossed}
            accent="bronze"
            ordersWithPending={display.confirmed}
            kdsSettings={kdsSettings}
            preparingCount={display.preparing.length}
            onStartPreparing={(id) => updateStatus(id, "preparing").then(() => queryClient.invalidateQueries({ queryKey: ["kitchen", "orders"] }))}
          />
          <StatusColumn
            id="preparing"
            title="در حال پخت"
            count={display.preparing.length}
            icon={ChefHat}
            accent="blue"
            ordersWithPending={display.preparing}
            kdsSettings={kdsSettings}
            preparingCount={display.preparing.length}
            onMarkReady={(id) => updateStatus(id, "ready").then(() => queryClient.invalidateQueries({ queryKey: ["kitchen", "orders"] }))}
            onRecall={(id) => updateStatus(id, "confirmed").then(() => queryClient.invalidateQueries({ queryKey: ["kitchen", "orders"] }))}
          />
          <StatusColumn
            id="ready"
            title="آماده"
            count={display.ready.length}
            icon={CheckCircle2}
            accent="success"
            ordersWithPending={display.ready}
            kdsSettings={kdsSettings}
            preparingCount={display.preparing.length}
            onBump={(id) => updateStatus(id, "completed").then(() => queryClient.invalidateQueries({ queryKey: ["kitchen", "orders"] }))}
            onRecall={(id) => updateStatus(id, "preparing").then(() => queryClient.invalidateQueries({ queryKey: ["kitchen", "orders"] }))}
          />
        </div>

        <DragOverlay dropAnimation={null}>
          {activeOrder ? (
            <OrderTicketCard
              order={activeOrder.order}
              variant={activeOrder.variant}
              isOverlay
              kdsSettings={kdsSettings}
              preparingCount={0}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

type KdsSettings = { alertMinutes: number; defaultPrepMinutes: number; busynessFactor: number }

function StatusColumn({
  id,
  title,
  count,
  icon: Icon,
  accent,
  ordersWithPending,
  kdsSettings,
  preparingCount,
  onStartPreparing,
  onMarkReady,
  onBump,
  onRecall,
}: {
  id: ColumnId
  title: string
  count: number
  icon: React.ComponentType<{ className?: string }>
  accent: "bronze" | "blue" | "success"
  ordersWithPending: OrderWithPending[]
  kdsSettings: KdsSettings
  preparingCount: number
  onStartPreparing?: (orderId: string) => void
  onMarkReady?: (orderId: string) => void
  onBump?: (orderId: string) => void
  onRecall?: (orderId: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <Card
      variant="default"
      className={cn(
        "flex flex-col overflow-hidden min-h-0 transition-colors relative",
        "border border-slate-700",
        // Accent: right-side bar (RTL) instead of full border
        "border-r-4",
        accent === "bronze" && "border-r-bronze-500",
        accent === "blue" && "border-r-blue-500",
        accent === "success" && "border-r-success-500",
        isOver && accent === "bronze" && "border-r-bronze-400 shadow-bronze-glow",
        isOver && accent === "blue" && "border-r-blue-400",
        isOver && accent === "success" && "border-r-success-500"
      )}
    >
      <CardHeader
        className={cn(
          "shrink-0 px-5 py-4 border-b border-slate-700/50",
          accent === "bronze" && "bg-bronze-500/5",
          accent === "blue" && "bg-blue-500/5",
          accent === "success" && "bg-success-500/5"
        )}
      >
        <div className="flex items-center gap-2">
          <Icon
            className={cn(
              "h-5 w-5",
              accent === "bronze" && "text-bronze-400",
              accent === "blue" && "text-blue-400",
              accent === "success" && "text-success-500"
            )}
          />
          <span className="font-bold text-slate-100">{title}</span>
          <Badge variant={accent} size="sm" style="solid">
            {count}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto p-4 min-h-0">
        <div
          ref={setNodeRef}
          className={cn(
            "min-h-[120px] rounded-xl border border-dashed transition-colors",
            isOver ? "border-bronze-500/50 bg-bronze-500/5" : "border-slate-600/40 bg-slate-800/20"
          )}
        >
          <div className="p-3 space-y-4">
            {ordersWithPending.length === 0 ? (
              <EmptyColumn message={id === "confirmed" ? "سفارشی در صف نیست" : id === "preparing" ? "سفارشی در حال پخت نیست" : "سفارشی آماده تحویل نیست"} icon={Icon} />
            ) : (
              ordersWithPending.map(({ order, isPending }) =>
                isPending ? (
                  <OrderTicketCard
                    key={order.id}
                    order={order}
                    variant={id}
                    isPending
                    kdsSettings={kdsSettings}
                    preparingCount={preparingCount}
                    onStartPreparing={undefined}
                    onMarkReady={undefined}
                    onBump={undefined}
                    onRecall={undefined}
                  />
                ) : (
                  <DraggableOrderTicket
                    key={order.id}
                    order={order}
                    variant={id}
                    kdsSettings={kdsSettings}
                    preparingCount={preparingCount}
                    onStartPreparing={onStartPreparing}
                    onMarkReady={onMarkReady}
                    onBump={onBump}
                    onRecall={onRecall}
                  />
                )
              )
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function DraggableOrderTicket({
  order,
  variant,
  kdsSettings,
  preparingCount,
  onStartPreparing,
  onMarkReady,
  onBump,
  onRecall,
}: {
  order: any
  variant: ColumnId
  kdsSettings: KdsSettings
  preparingCount: number
  onStartPreparing?: (orderId: string) => void
  onMarkReady?: (orderId: string) => void
  onBump?: (orderId: string) => void
  onRecall?: (orderId: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: order.id,
    data: { orderId: order.id, currentStatus: variant },
  })

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined

  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging && "opacity-50")}>
      <OrderTicketCard
        order={order}
        variant={variant}
        kdsSettings={kdsSettings}
        preparingCount={preparingCount}
        dragListeners={listeners}
        dragAttributes={attributes}
        onStartPreparing={onStartPreparing ? () => onStartPreparing(order.id) : undefined}
        onMarkReady={onMarkReady ? () => onMarkReady(order.id) : undefined}
        onBump={onBump ? () => onBump(order.id) : undefined}
        onRecall={onRecall ? () => onRecall(order.id) : undefined}
      />
    </div>
  )
}

function OrderTicketCard({
  order,
  variant,
  isOverlay,
  isPending,
  kdsSettings,
  preparingCount,
  dragListeners,
  dragAttributes,
  onStartPreparing,
  onMarkReady,
  onBump,
  onRecall,
}: {
  order: any
  variant: ColumnId
  isOverlay?: boolean
  isPending?: boolean
  kdsSettings?: KdsSettings
  preparingCount?: number
  dragListeners?: Record<string, any>
  dragAttributes?: Record<string, any>
  onStartPreparing?: () => void
  onMarkReady?: () => void
  onBump?: () => void
  onRecall?: () => void
}) {
  const isDelivery = !order.tableId || !order.table || order.orderType === "delivery"
  const tableName = isDelivery ? null : (order.table?.displayName || order.table?.name || "—")
  const sectionName = order.section?.name || "—"
  const createdAt = order.createdAt
    ? new Date(order.createdAt).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
    : "—"
  const createdDate = order.createdAt ? new Date(order.createdAt).getTime() : 0
  const elapsedMinutes = createdDate ? Math.floor((Date.now() - createdDate) / 60000) : 0
  const alertMinutes = kdsSettings?.alertMinutes ?? DEFAULT_ALERT_MINUTES
  const isLate = elapsedMinutes >= alertMinutes
  const defaultPrep = kdsSettings?.defaultPrepMinutes ?? 10
  const busyness = kdsSettings?.busynessFactor ?? 1.0
  const queueFactor = 1 + 0.05 * Math.min(preparingCount ?? 0, 10)
  const estimatedMinutes = Math.round(defaultPrep * busyness * queueFactor)

  return (
    <article
      className={cn(
        "rounded-xl border bg-dark-200 border-slate-600/50 p-4 space-y-3 transition-colors relative",
        variant === "confirmed" && "border-bronze-500/25 hover:border-bronze-500/40",
        variant === "preparing" && "border-blue-500/25 hover:border-blue-500/40",
        variant === "ready" && "border-success-500/25 hover:border-success-500/40",
        isDelivery && "border-l-4 border-l-emerald-500 bg-emerald-950/20 border-slate-600/50",
        isOverlay && "shadow-bronze-glow-lg cursor-grabbing scale-105",
        isPending && "opacity-70 pointer-events-none"
      )}
    >
      {isPending && (
        <div className="absolute inset-0 rounded-xl bg-slate-900/60 flex items-center justify-center z-10">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 text-bronze-400 animate-spin" />
            <span className="text-sm font-medium text-slate-200">در حال ثبت...</span>
          </div>
        </div>
      )}
      {/* Drag handle + header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!isOverlay && !isPending && dragListeners && dragAttributes ? (
            <button
              type="button"
              className="cursor-grab active:cursor-grabbing touch-none p-1 rounded-lg text-slate-500 hover:text-bronze-400 hover:bg-bronze-500/10 border border-slate-600/50 shrink-0"
              aria-label="جابجایی"
              {...dragListeners}
              {...dragAttributes}
            >
              <GripVertical className="h-4 w-4" />
            </button>
          ) : null}
          <div className="min-w-0">
            {isDelivery ? (
              <p className="font-bold text-emerald-400 text-base flex items-center gap-2">
                <Package className="h-4 w-4 shrink-0" />
                پیک / تحویل
              </p>
            ) : (
              <p className="font-bold text-slate-100 text-base">میز {tableName}</p>
            )}
            <p className="text-slate-500 text-xs mt-0.5">{sectionName} • {createdAt}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {isDelivery && (
            <Badge className="gap-1 bg-emerald-600/20 text-emerald-400 border border-emerald-500/40" size="sm">
              <Package className="h-3 w-3" />
              پیک
            </Badge>
          )}
          {order.isPriority && (
            <Badge variant="warning" size="sm" style="solid" className="gap-1">
              <Zap className="h-3 w-3" />
              عجله
            </Badge>
          )}
          <div
            className={cn(
              "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-bold tabular-nums",
              isLate
                ? "bg-error-500/15 text-error-400 border border-error-500/30"
                : "bg-slate-700/50 text-slate-300 border border-slate-600/50"
            )}
          >
            {isLate ? <AlertCircle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
            {elapsedMinutes} دقیقه
          </div>
          {isLate && (
            <Badge variant="error" size="sm" style="outline">
              دیر شده
            </Badge>
          )}
        </div>
      </div>
      {(variant === "confirmed" || variant === "preparing") && (
        <p className="text-xs text-slate-500">
          تقریبی آماده: <span className="font-semibold text-bronze-400/90 tabular-nums">{estimatedMinutes}</span> دقیقه
          {(preparingCount ?? 0) > 0 && (
            <span className="text-slate-600 mr-1"> (شلوغی: {preparingCount} سفارش)</span>
          )}
        </p>
      )}

      {/* Items */}
      <ul className="space-y-1.5">
        {(order.items ?? []).map((item: any) => (
          <li key={item.id} className="flex items-baseline gap-2 text-sm">
            <span className="text-bronze-400 font-semibold tabular-nums shrink-0">{item.quantity}×</span>
            <span className="text-slate-200">
              {item.menuItem?.name ?? "—"}
              {item.variantSnapshot?.name && (
                <span className="text-slate-500"> ({item.variantSnapshot.name})</span>
              )}
            </span>
            {item.lineNote && (
              <span className="text-bronze-400/90 text-xs truncate" title={item.lineNote}>
                — {item.lineNote}
              </span>
            )}
          </li>
        ))}
      </ul>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 pt-1">
        {onStartPreparing && (
          <Button
            size="sm"
            className="bg-gradient-bronze hover:opacity-95 text-slate-900 font-bold rounded-xl shadow-bronze-premium"
            onClick={onStartPreparing}
          >
            <ChefHat className="h-4 w-4 ml-1.5" />
            شروع پخت
          </Button>
        )}
        {onMarkReady && (
          <Button
            size="sm"
            className="bg-success-600 hover:bg-success-700 text-white font-bold rounded-xl"
            onClick={onMarkReady}
          >
            <CheckCircle2 className="h-4 w-4 ml-1.5" />
            آماده
          </Button>
        )}
        {onRecall && (
          <Button
            size="sm"
            variant="ghost"
            className="text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 rounded-xl border border-slate-600/50"
            onClick={onRecall}
          >
            <RotateCcw className="h-4 w-4 ml-1.5" />
            برگرداندن
          </Button>
        )}
        {onBump && (
          <Button
            size="sm"
            variant="outline"
            className="border-slate-600 text-slate-300 hover:bg-slate-700/50 rounded-xl"
            onClick={onBump}
          >
            <Trash2 className="h-4 w-4 ml-1.5" />
            حذف از تابلو
          </Button>
        )}
      </div>
    </article>
  )
}

function EmptyColumn({
  message,
  icon: Icon,
}: {
  message: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-500">
      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-700/30 border border-slate-600/40 mb-2">
        <Icon className="h-7 w-7" />
      </div>
      <p className="font-medium text-sm">{message}</p>
      <p className="text-xs mt-0.5 text-slate-600">سفارش را اینجا بکشید</p>
    </div>
  )
}
