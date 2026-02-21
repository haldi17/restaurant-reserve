"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import toast from "react-hot-toast"
import { Plus, Minus, Trash2, ShoppingCart } from "lucide-react"

type CartLine = {
  menuItemId: string
  menuItemVariantId?: string | null
  variantSnapshot?: { name: string; priceModifier: number } | null
  quantity: number
  unitPrice: number
  lineNote?: string | null
  menuItemName?: string
}

export default function POSPage() {
  const queryClient = useQueryClient()
  useWebSocketQueryInvalidation()

  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [cart, setCart] = useState<CartLine[]>([])
  const [orderNotes, setOrderNotes] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [isPriority, setIsPriority] = useState(false)

  const { data: tablesData, isLoading: isLoadingTables } = useQuery({
    queryKey: ["pos", "tables"],
    queryFn: async () => {
      const res = await axios.get("/api/pos/tables")
      return res.data.tables ?? []
    },
  })

  const { data: openOrdersData, isLoading: isLoadingOrders } = useQuery({
    queryKey: ["pos", "tables", selectedTableId, "orders"],
    queryFn: async () => {
      if (!selectedTableId) return []
      const res = await axios.get(`/api/pos/tables/${selectedTableId}/orders`)
      return res.data.orders ?? []
    },
    enabled: !!selectedTableId,
  })

  const { data: menuData, isLoading: isLoadingMenu } = useQuery({
    queryKey: ["public", "menu"],
    queryFn: async () => {
      const res = await axios.get("/api/menu")
      return res.data.categories ?? []
    },
  })

  const sendOrderMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post(
        "/api/orders",
        {
          tableId: selectedTableId,
          customerPhone: customerPhone.trim() || null,
          items: cart.map((line) => ({
            menuItemId: line.menuItemId,
            menuItemVariantId: line.menuItemVariantId ?? null,
            variantSnapshot: line.variantSnapshot ?? null,
            modifierSnapshot: null,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            lineNote: line.lineNote ?? null,
          })),
          notes: orderNotes.trim() || null,
          isPriority,
        },
        { withCredentials: true }
      )
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pos", "tables"] })
      queryClient.invalidateQueries({ queryKey: ["pos", "tables", selectedTableId!, "orders"] })
      setCart([])
      setOrderNotes("")
      toast.success("سفارش به آشپزخانه ارسال شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در ارسال"),
  })

  const tables = tablesData ?? []
  const openOrders = openOrdersData ?? []
  const categories = menuData ?? []
  const tablesBySection = useMemo(() => {
    const map: Record<string, typeof tables> = {}
    for (const t of tables) {
      const sid = t.section?.id ?? "other"
      if (!map[sid]) map[sid] = []
      map[sid].push(t)
    }
    return map
  }, [tables])

  const addToCart = (item: any, variant?: any) => {
    const unitPrice = item.price + (variant?.priceModifier ?? 0)
    const variantSnapshot = variant ? { name: variant.name, priceModifier: variant.priceModifier } : null
    setCart((prev) => {
      const same = prev.find((l) => l.menuItemId === item.id && l.menuItemVariantId === (variant?.id ?? null))
      if (same) return prev.map((l) => (l === same ? { ...l, quantity: l.quantity + 1 } : l))
      return [
        ...prev,
        {
          menuItemId: item.id,
          menuItemVariantId: variant?.id ?? null,
          variantSnapshot,
          quantity: 1,
          unitPrice,
          lineNote: null,
          menuItemName: item.name,
        },
      ]
    })
  }

  const updateQty = (index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev]
      const line = next[index]
      line.quantity = Math.max(0, line.quantity + delta)
      if (line.quantity === 0) next.splice(index, 1)
      return next
    })
  }

  const total = useMemo(() => cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0), [cart])
  const isLoading = isLoadingTables || isLoadingMenu

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">صندوق</h1>
        <p className="text-slate-400 mt-1">انتخاب میز و ثبت سفارش برای آشپزخانه</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <Card className="border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-slate-100">میزها</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(tablesBySection).map(([sectionId, sectionTables]) => {
                const section = sectionTables[0]?.section
                return (
                  <div key={sectionId}>
                    <p className="text-slate-400 text-sm font-medium mb-2">{section?.name ?? "سکشن"}</p>
                    <div className="flex flex-wrap gap-2">
                      {sectionTables.map((t: any) => (
                        <Button
                          key={t.id}
                          size="sm"
                          variant={selectedTableId === t.id ? "default" : "outline"}
                          className={t.status === "occupied" ? "border-amber-500/50 text-amber-200" : ""}
                          onClick={() => setSelectedTableId(t.id)}
                        >
                          {t.displayName ?? t.name}
                          {t.openOrderCount > 0 && ` (${t.openOrderCount})`}
                        </Button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {tables.length === 0 && <p className="text-slate-500 text-sm">میزی یافت نشد.</p>}
            </CardContent>
          </Card>

          {selectedTableId && openOrders.length > 0 && (
            <Card className="border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-slate-100 text-base">سفارشات باز این میز</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {openOrders.map((ord: any) => (
                    <li key={ord.id} className="text-sm text-slate-300 border-b border-slate-700 pb-2">
                      <span className="font-medium">{ord.status}</span> – {ord.items?.length ?? 0} قلم
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {!selectedTableId ? (
            <Card className="border-slate-700/50">
              <CardContent className="py-12 text-center text-slate-500">
                یک میز انتخاب کنید.
              </CardContent>
            </Card>
          ) : (
            <>
              <Card className="border-slate-700/50">
                <CardHeader>
                  <CardTitle className="text-slate-100">منو</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="max-h-64 overflow-y-auto space-y-4">
                    {categories.map((cat: any) => (
                      <div key={cat.id}>
                        <p className="text-slate-400 font-medium mb-2">{cat.name}</p>
                        <div className="flex flex-wrap gap-2">
                          {(cat.items ?? []).map((item: any) =>
                            (!item.variants || item.variants.length === 0) ? (
                              <Button
                                key={item.id}
                                size="sm"
                                variant="outline"
                                onClick={() => addToCart(item)}
                              >
                                {item.name} ({item.price?.toLocaleString("fa-IR")})
                              </Button>
                            ) : (
                              item.variants.map((v: any) => (
                                <Button
                                  key={v.id}
                                  size="sm"
                                  variant="outline"
                                  onClick={() => addToCart(item, v)}
                                >
                                  {item.name} – {v.name}
                                </Button>
                              ))
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-700/50">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-slate-100 flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5" /> سبد ({cart.reduce((s, l) => s + l.quantity, 0)} قلم)
                  </CardTitle>
                  <span className="text-bronze-400 font-bold">{total.toLocaleString("fa-IR")} تومان</span>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {cart.map((line, i) => (
                      <div key={i} className="flex items-center justify-between text-sm">
                        <span className="text-slate-300">
                          {line.menuItemName} {line.variantSnapshot && `(${line.variantSnapshot.name})`} × {line.quantity}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => updateQty(i, -1)}><Minus className="w-3 h-3" /></Button>
                          <span>{line.quantity}</span>
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => updateQty(i, 1)}><Plus className="w-3 h-3" /></Button>
                          <Button size="icon" variant="ghost" className="h-6 w-6 text-red-400" onClick={() => updateQty(i, -line.quantity)}><Trash2 className="w-3 h-3" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Input
                    placeholder="شماره مشتری (اختیاری)"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="bg-dark-900 border-slate-600"
                  />
                  <Input
                    placeholder="یادداشت سفارش"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="bg-dark-900 border-slate-600"
                  />
                  <label className="flex items-center gap-2 text-sm text-slate-400">
                    <input type="checkbox" checked={isPriority} onChange={(e) => setIsPriority(e.target.checked)} />
                    عجله (اولویت)
                  </label>
                  <Button
                    className="w-full"
                    disabled={cart.length === 0 || sendOrderMutation.isPending}
                    onClick={() => sendOrderMutation.mutate()}
                  >
                    ارسال به آشپزخانه
                  </Button>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
