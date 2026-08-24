"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import toast from "react-hot-toast"
import { Plus, Minus, Trash2, ShoppingCart, UtensilsCrossed, Table2, Sparkles, ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils/cn"
import Image from "next/image"

type CartLine = {
  menuItemId: string
  menuItemVariantId?: string | null
  variantSnapshot?: { name: string; priceModifier: number } | null
  quantity: number
  unitPrice: number
  lineNote?: string | null
  menuItemName?: string
}

export default function StaffOrderEntryPage() {
  const queryClient = useQueryClient()
  useWebSocketQueryInvalidation()
  const categoryScrollRef = useRef<HTMLDivElement>(null)
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [cart, setCart] = useState<CartLine[]>([])
  const [orderNotes, setOrderNotes] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [isPriority, setIsPriority] = useState(false)
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const [menuSearch, setMenuSearch] = useState("")
  const [priceListId, setPriceListId] = useState<string>("")

  const { data: tablesData, isLoading: isLoadingTables } = useQuery({
    queryKey: ["pos", "tables"],
    queryFn: async () => {
      const res = await axios.get("/api/pos/tables")
      return res.data.tables ?? []
    },
    refetchOnWindowFocus: true,
  })

  const { data: openOrdersData } = useQuery({
    queryKey: ["pos", "tables", selectedTableId, "orders"],
    queryFn: async () => {
      if (!selectedTableId) return []
      const res = await axios.get(`/api/pos/tables/${selectedTableId}/orders`)
      return res.data.orders ?? []
    },
    enabled: !!selectedTableId,
    refetchOnWindowFocus: true,
  })

  const { data: priceListsData } = useQuery({
    queryKey: ["admin", "price-lists"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/price-lists", { withCredentials: true })
      return res.data.priceLists ?? []
    },
  })
  const priceLists = priceListsData ?? []
  const defaultPriceListId = priceLists.find((p: { isDefault: boolean }) => p.isDefault)?.id ?? priceLists[0]?.id ?? ""

  const { data: menuData, isLoading: isLoadingMenu } = useQuery({
    queryKey: ["public", "menu", priceListId || "default"],
    queryFn: async () => {
      const url = priceListId ? `/api/menu?priceListId=${encodeURIComponent(priceListId)}` : "/api/menu"
      const res = await axios.get(url)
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

  const activeCategory = useMemo(() => {
    const first = categories[0]
    if (activeCategoryId) {
      const found = categories.find((c: any) => c.id === activeCategoryId)
      return found ?? first
    }
    return first
  }, [categories, activeCategoryId])

  const filteredItems = useMemo(() => {
    const items = activeCategory?.items ?? []
    if (!menuSearch.trim()) return items
    const q = menuSearch.trim().toLowerCase()
    return items.filter(
      (i: any) =>
        i.name?.toLowerCase().includes(q) ||
        i.description?.toLowerCase().includes(q)
    )
  }, [activeCategory, menuSearch])

  useEffect(() => {
    if (defaultPriceListId && !priceListId) setPriceListId(defaultPriceListId)
  }, [defaultPriceListId, priceListId])

  useEffect(() => {
    if (categories.length > 0 && !activeCategoryId) setActiveCategoryId(categories[0].id)
  }, [categories, activeCategoryId])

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
  const cartCount = cart.reduce((s, l) => s + l.quantity, 0)
  const isLoading = isLoadingTables || isLoadingMenu

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
        <div className="w-14 h-14 rounded-2xl border-2 border-bronze-500/30 border-t-bronze-400 animate-spin" />
        <p className="text-slate-400 font-medium">در حال بارگذاری منو و میزها...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-8rem)]">
      {/* Compact header + table strip */}
      <header className="shrink-0 flex flex-col gap-4 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-bronze-500/15 border border-bronze-500/30">
              <UtensilsCrossed className="h-6 w-6 text-bronze-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-50">ثبت سفارش</h1>
              <p className="text-slate-500 text-sm">انتخاب میز و آیتم‌های منو</p>
            </div>
          </div>
          {selectedTableId && (
            <div className="flex items-center gap-2 rounded-xl bg-slate-800/80 border border-bronze-500/30 px-4 py-2.5">
              <Table2 className="h-4 w-4 text-bronze-400" />
              <span className="text-slate-200 font-medium">
                {tables.find((t: any) => t.id === selectedTableId)?.displayName ?? tables.find((t: any) => t.id === selectedTableId)?.name ?? "—"}
              </span>
            </div>
          )}
        </div>

        {/* Table selector */}
        <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">انتخاب میز</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(tablesBySection).map(([sectionId, sectionTables]) => {
              const section = sectionTables[0]?.section
              return (
                <div key={sectionId} className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-500 text-xs ml-1">{section?.name ?? ""}</span>
                  {sectionTables.map((t: any) => {
                    const isSelected = selectedTableId === t.id
                    const isOccupied = t.status === "occupied"
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTableId(t.id)}
                        className={cn(
                          "rounded-lg px-3 py-1.5 text-sm font-medium transition-all border",
                          isSelected
                            ? "bg-bronze-500/25 border-bronze-500/50 text-bronze-200"
                            : "bg-slate-700/50 border-slate-600/50 text-slate-300 hover:bg-slate-600/50 hover:text-slate-100",
                          isOccupied && !isSelected && "border-amber-500/40 text-amber-200/90"
                        )}
                      >
                        {isOccupied && !isSelected && <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 ml-1.5" />}
                        {t.displayName ?? t.name}
                        {t.openOrderCount > 0 && <span className="text-slate-500 mr-1">({t.openOrderCount})</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })}
            {tables.length === 0 && <p className="text-slate-500 text-sm">میزی یافت نشد.</p>}
          </div>
        </div>

        {selectedTableId && openOrders.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <span>سفارشات باز این میز:</span>
            {openOrders.map((ord: any) => (
              <Badge key={ord.id} variant="slate" size="sm" style="subtle">{ord.status} – {ord.items?.length ?? 0} قلم</Badge>
            ))}
          </div>
        )}
      </header>

      {!selectedTableId ? (
        <Card variant="glass" className="flex-1 min-h-[280px] flex flex-col items-center justify-center border-slate-700/50">
          <div className="flex flex-col items-center gap-5 text-center px-8">
            <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-slate-700/50 border border-slate-600/50">
              <Table2 className="h-12 w-12 text-slate-500" />
            </div>
            <div>
              <p className="text-slate-200 font-semibold text-lg">یک میز انتخاب کنید</p>
              <p className="text-slate-500 text-sm mt-1">برای ثبت سفارش از بالا میز مورد نظر را انتخاب کنید.</p>
            </div>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
          {/* Menu area */}
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-slate-700/50 bg-slate-800/30 overflow-hidden shadow-elevation-4">
            {/* Category tabs + search */}
            <div className="shrink-0 border-b border-slate-700/50 bg-slate-800/50 p-3 space-y-3">
              {priceLists.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-sm">لیست قیمت:</span>
                  <Select value={priceListId || "default"} onValueChange={(v) => setPriceListId(v === "default" ? "" : v)}>
                    <SelectTrigger className="w-[160px] h-9 bg-slate-700/50 border-slate-600 text-slate-200 text-sm">
                      <SelectValue placeholder="پیش‌فرض" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">قیمت پایه</SelectItem>
                      {priceLists.map((pl: { id: string; name: string }) => (
                        <SelectItem key={pl.id} value={pl.id}>{pl.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin" ref={categoryScrollRef}>
                {categories.map((cat: any) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryId(cat.id)}
                    className={cn(
                      "shrink-0 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all border-2",
                      activeCategoryId === cat.id
                        ? "bg-bronze-500/20 border-bronze-500/60 text-bronze-200 shadow-bronze-glow"
                        : "border-slate-600/50 bg-slate-700/30 text-slate-400 hover:border-slate-500 hover:text-slate-200"
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
              <Input
                placeholder="جستجو در منو..."
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                className="bg-slate-700/50 border-slate-600 focus:border-bronze-500/50 rounded-xl max-w-xs"
              />
            </div>

            {/* Menu grid - premium item cards */}
            <div className="flex-1 overflow-y-auto p-4 md:p-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
                {filteredItems.map((item: any) =>
                  (!item.variants || item.variants.length === 0) ? (
                    <MenuItemCard
                      key={item.id}
                      name={item.name}
                      description={item.description}
                      price={item.price}
                      imageUrl={item.imageUrl}
                      onAdd={() => addToCart(item)}
                    />
                  ) : (
                    item.variants.map((v: any) => (
                      <MenuItemCard
                        key={v.id}
                        name={`${item.name} – ${v.name}`}
                        description={item.description}
                        price={item.price + (v.priceModifier ?? 0)}
                        imageUrl={item.imageUrl}
                        onAdd={() => addToCart(item, v)}
                      />
                    ))
                  )
                )}
              </div>
              {filteredItems.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-slate-500">
                  <p className="font-medium">آیتمی یافت نشد</p>
                  <p className="text-sm mt-1">عبارت جستجو را تغییر دهید.</p>
                </div>
              )}
            </div>
          </div>

          {/* Cart sidebar */}
          <aside className="lg:w-[380px] xl:w-[420px] shrink-0 flex flex-col rounded-2xl border border-slate-700/50 bg-linear-to-b from-slate-800/90 to-slate-900/90 shadow-bronze-glow-lg overflow-hidden">
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-700/50">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-bronze-400" />
                <span className="font-bold text-slate-100">سبد</span>
                <Badge variant="bronze" size="sm" style="solid">{cartCount}</Badge>
              </div>
              <span className="text-lg font-bold text-bronze-400 tabular-nums">
                {total.toLocaleString("fa-IR")}
                <span className="text-slate-500 text-sm font-normal mr-1">تومان</span>
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
              {cart.map((line, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-600/40 p-3"
                >
                  <span className="flex-1 min-w-0 text-sm text-slate-200 truncate">
                    {line.menuItemName}
                    {line.variantSnapshot && <span className="text-slate-500"> ({line.variantSnapshot.name})</span>}
                    <span className="text-slate-500"> × {line.quantity}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-lg" onClick={() => updateQty(i, -1)}>
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-8 text-center text-sm font-semibold text-slate-200">{line.quantity}</span>
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-lg" onClick={() => updateQty(i, 1)}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10"
                      onClick={() => updateQty(i, -line.quantity)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {cart.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                  <ShoppingCart className="h-10 w-10 mb-2 opacity-50" />
                  <p className="text-sm">سبد خالی است</p>
                  <p className="text-xs mt-0.5">از منو آیتم انتخاب کنید</p>
                </div>
              )}
            </div>

            <div className="shrink-0 p-4 pt-0 space-y-4 border-t border-slate-700/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-slate-400 text-xs">شماره مشتری</Label>
                  <Input
                    placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="bg-slate-700/50 border-slate-600 focus:border-bronze-500/50 rounded-xl h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-slate-400 text-xs">یادداشت</Label>
                  <Input
                    placeholder="درخواست ویژه..."
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="bg-slate-700/50 border-slate-600 focus:border-bronze-500/50 rounded-xl h-10"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-700/30 border border-slate-600/50 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <Label htmlFor="priority" className="text-slate-300 text-sm cursor-pointer">اولویت (عجله)</Label>
                </div>
                <Switch id="priority" checked={isPriority} onCheckedChange={setIsPriority} size="md" />
              </div>
              <Button
                size="lg"
                className="w-full rounded-xl h-14 text-base font-bold shadow-bronze-premium"
                disabled={cart.length === 0 || sendOrderMutation.isPending}
                onClick={() => sendOrderMutation.mutate()}
              >
                {sendOrderMutation.isPending ? "در حال ارسال..." : "ارسال به آشپزخانه"}
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

function MenuItemCard({
  name,
  description,
  price,
  imageUrl,
  onAdd,
}: {
  name: string
  description?: string | null
  price: number
  imageUrl?: string | null
  onAdd: () => void
}) {
  const [pressed, setPressed] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        setPressed(true)
        onAdd()
        setTimeout(() => setPressed(false), 150)
      }}
      onMouseDown={() => setPressed(true)}
      onMouseLeave={() => setPressed(false)}
      onMouseUp={() => setPressed(false)}
      className={cn(
        "group relative flex flex-col rounded-2xl border-2 overflow-hidden text-right transition-all duration-200",
        "bg-slate-800/60 border-slate-600/50 hover:border-bronze-500/40 hover:bg-slate-700/50 hover:shadow-bronze-glow",
        "active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-bronze-500/50",
        pressed && "scale-[0.98] border-bronze-500/50"
      )}
    >
      {/* Image or gradient placeholder */}
      <div className="relative aspect-4/3 w-full bg-linear-to-br from-slate-700 to-slate-800 overflow-hidden">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt=""
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        ) : (
          <div className="absolute inset-0 bg-linear-to-br from-bronze-500/10 via-slate-700 to-slate-800" />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute bottom-2 left-2 rounded-lg bg-black/50 px-2 py-1 backdrop-blur-sm">
          <span className="text-bronze-300 text-sm font-bold tabular-nums">{price.toLocaleString("fa-IR")}</span>
          <span className="text-slate-400 text-xs mr-1">تومان</span>
        </div>
        <div className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-xl bg-bronze-500/90 text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity group-active:opacity-100">
          <Plus className="h-5 w-5" />
        </div>
      </div>
      <div className="flex flex-col gap-0.5 p-3">
        <span className="font-semibold text-slate-100 text-sm leading-tight line-clamp-2 group-hover:text-bronze-100">
          {name}
        </span>
        {description && (
          <span className="text-slate-500 text-xs line-clamp-2">{description}</span>
        )}
        <div className="flex items-center justify-between mt-1">
          <span className="text-bronze-400/90 text-sm font-bold tabular-nums">{price.toLocaleString("fa-IR")}</span>
          <span className="text-slate-500 text-xs">تومان</span>
        </div>
      </div>
    </button>
  )
}
