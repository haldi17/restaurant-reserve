"use client"

import { useState, useMemo, useEffect, useRef } from "react"
import { useParams } from "next/navigation"
import { useQuery, useMutation } from "@tanstack/react-query"
import axios from "axios"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import toast from "react-hot-toast"
import { ShoppingCart, Minus, Plus, Trash2, Sparkles } from "lucide-react"

type CartLine = {
  menuItemId: string
  menuItemVariantId?: string | null
  variantSnapshot?: { name: string; priceModifier: number } | null
  modifierSnapshot?: { name: string; priceModifier: number }[] | null
  quantity: number
  unitPrice: number
  lineNote?: string | null
  menuItemName?: string
}

export default function TableOrderPage() {
  const params = useParams()
  const tableId = params?.tableId as string
  const [cart, setCart] = useState<CartLine[]>([])
  const [orderNotes, setOrderNotes] = useState("")
  const [step, setStep] = useState<"menu" | "phone" | "code" | "success">("menu")
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [orderId, setOrderId] = useState<string | null>(null)
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const [isNavCompact, setIsNavCompact] = useState(false)
  const [indicatorStyle, setIndicatorStyle] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const categoryNavScrollRef = useRef<HTMLDivElement | null>(null)
  const isNavCompactRef = useRef(false)
  const SCROLL_DOWN_THRESHOLD = 140
  const SCROLL_UP_THRESHOLD = 70

  const updateCategoryIndicator = () => {
    const scrollEl = categoryNavScrollRef.current
    if (!scrollEl || !activeCategoryId) {
      setIndicatorStyle(null)
      return
    }
    const btn = scrollEl.querySelector(`[data-category-nav-id="${activeCategoryId}"]`) as HTMLElement | null
    if (!btn) return
    setIndicatorStyle({
      left: btn.offsetLeft,
      top: btn.offsetTop,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
    })
  }

  const { data: tableData, isLoading: isLoadingTable } = useQuery({
    queryKey: ["public", "table", tableId],
    queryFn: async () => {
      const res = await axios.get(`/api/order/tables/${tableId}`)
      return res.data.table
    },
    enabled: !!tableId,
  })

  const { data: menuData, isLoading: isLoadingMenu } = useQuery({
    queryKey: ["public", "menu"],
    queryFn: async () => {
      const res = await axios.get("/api/menu")
      return res.data.categories ?? []
    },
  })

  const createOrderMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post("/api/orders", {
        tableId,
        customerPhone: phone,
        items: cart.map((line) => ({
          menuItemId: line.menuItemId,
          menuItemVariantId: line.menuItemVariantId ?? null,
          variantSnapshot: line.variantSnapshot ?? null,
          modifierSnapshot: line.modifierSnapshot ?? null,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineNote: line.lineNote ?? null,
        })),
        notes: orderNotes.trim() || null,
      })
      return res.data
    },
    onSuccess: (data: { orderId?: string }) => {
      if (data?.orderId) setOrderId(data.orderId)
      setStep("code")
      toast.success("کد تایید ارسال شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در ثبت سفارش"),
  })

  const confirmOrderMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post("/api/orders/confirm", { orderId, phone, code })
      return res.data
    },
    onSuccess: () => {
      setStep("success")
      setCart([])
      toast.success("سفارش شما به آشپزخانه ارسال شد")
    },
    onError: () => toast.error("کد نامعتبر است"),
  })

  const categories = menuData ?? []
  const table = tableData
  const total = useMemo(() => cart.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0), [cart])
  const cartCount = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart])
  const isLoading = (!!tableId && isLoadingTable) || isLoadingMenu

  // Scroll-spy + compact nav: active category and shrink nav when scrolled
  useEffect(() => {
    if (categories.length === 0) return
    const navBottom = 200
    let rafId = 0
    const onScroll = () => {
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        const y = typeof window !== "undefined" ? window.scrollY : 0
        const compact = isNavCompactRef.current
        if (!compact && y > SCROLL_DOWN_THRESHOLD) {
          isNavCompactRef.current = true
          setIsNavCompact(true)
        } else if (compact && y < SCROLL_UP_THRESHOLD) {
          isNavCompactRef.current = false
          setIsNavCompact(false)
        }
        let activeId: string | null = null
        let bestTop = -Infinity
        for (let i = 0; i < categories.length; i++) {
          const cat = categories[i] as { id: string }
          const el = document.getElementById(`cat-${cat.id}`)
          if (!el) continue
          const top = el.getBoundingClientRect().top
          if (top <= navBottom + 60 && top > bestTop) {
            bestTop = top
            activeId = cat.id
          }
        }
        if (activeId != null) setActiveCategoryId(activeId)
        else if (categories.length > 0) setActiveCategoryId((categories[0] as { id: string }).id)
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    onScroll()
    const t = setTimeout(onScroll, 300)
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (rafId) cancelAnimationFrame(rafId)
      clearTimeout(t)
    }
  }, [categories])

  // Blur-in: when menu item cards scroll into view, animate from blur to sharp
  useEffect(() => {
    const container = document.querySelector('[data-client-menu="true"]')
    if (!container) return
    const cards = container.querySelectorAll(".menu-item-card")
    if (cards.length === 0) return
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement
          el.setAttribute("data-in-view", entry.isIntersecting ? "true" : "false")
        })
      },
      { root: null, rootMargin: "0px 0px -40px 0px", threshold: 0.1 }
    )
    cards.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [categories])

  // When active category changes, scroll the top nav and update sliding indicator position
  useEffect(() => {
    if (!activeCategoryId || !categoryNavScrollRef.current) return
    const btn = categoryNavScrollRef.current.querySelector(`[data-category-nav-id="${activeCategoryId}"]`) as HTMLElement | null
    if (btn) btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })
  }, [activeCategoryId])

  // Sliding category indicator: position and update on scroll/compact change (after layout)
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      updateCategoryIndicator()
    })
    const scrollEl = categoryNavScrollRef.current
    if (!scrollEl) return () => cancelAnimationFrame(raf)
    const onScroll = () => updateCategoryIndicator()
    scrollEl.addEventListener("scroll", onScroll)
    const t = setTimeout(updateCategoryIndicator, 450)
    return () => {
      cancelAnimationFrame(raf)
      scrollEl.removeEventListener("scroll", onScroll)
      clearTimeout(t)
    }
  }, [activeCategoryId, isNavCompact])

  const scrollToCategory = (catId: string) => {
    setActiveCategoryId(catId)
    const el = document.getElementById(`cat-${catId}`)
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY
      const navHeight = 200
      window.scrollTo({ top: y - navHeight, behavior: "smooth" })
    }
  }

  const addToCart = (item: { id: string; name: string; price: number }, variant?: { id: string; name: string; priceModifier: number }, lineNote?: string) => {
    const unitPrice = item.price + (variant?.priceModifier ?? 0)
    const variantSnapshot = variant ? { name: variant.name, priceModifier: variant.priceModifier } : null
    setCart((prev) => {
      const same = prev.find(
        (l) =>
          l.menuItemId === item.id &&
          l.menuItemVariantId === (variant?.id ?? null) &&
          (l.lineNote ?? "") === (lineNote ?? "")
      )
      if (same) {
        return prev.map((l) => (l === same ? { ...l, quantity: l.quantity + 1 } : l))
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          menuItemVariantId: variant?.id ?? null,
          variantSnapshot,
          modifierSnapshot: null,
          quantity: 1,
          unitPrice,
          lineNote: lineNote ?? null,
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

  const removeLine = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index))
  }

  if (!tableId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#06090f] text-slate-200" data-client-menu="true">
        <p className="text-slate-400">شناسه میز نامعتبر است.</p>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#06090f] text-slate-200" data-client-menu="true">
        <div className="w-8 h-8 rounded-full border-2 border-amber-500/30 border-t-amber-400 animate-spin" />
        <p className="mt-3 text-slate-500 text-sm">در حال بارگذاری منو...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen text-foreground menu-premium-bg" data-client-menu="true">
      <div className="max-w-4xl mx-auto px-3 sm:px-4 pb-32">
        {/* Table & header – minimal */}
        {table && (
          <header className="pt-4 pb-1">
            <div className="flex items-center gap-1.5 text-slate-500 text-xs tracking-wide">
              <span className="w-0.5 h-3 rounded-full bg-amber-500/50" />
              میز {table.displayName ?? table.name}
              {table.sectionName && <span className="text-slate-600">– {table.sectionName}</span>}
            </div>
          </header>
        )}

        {step === "success" ? (
          <div className="mt-8 max-w-sm mx-auto text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/25 mb-4">
              <Sparkles className="w-6 h-6 text-amber-400" />
            </div>
            <h2 className="text-base font-semibold text-slate-100 mb-1">سفارش شما ثبت شد</h2>
            <p className="text-slate-500 text-sm">می‌توانید از منو دوباره سفارش اضافه کنید یا منتظر سرو بمانید.</p>
          </div>
        ) : step === "phone" ? (
          <div className="mt-8 max-w-sm mx-auto">
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 shadow-lg">
              <Label className="text-slate-400 text-xs font-medium">شماره موبایل (برای ارسال کد تایید)</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09123456789"
                className="mt-1.5 h-9 bg-slate-800/80 border-slate-600 text-slate-100 text-sm placeholder:text-slate-500"
                maxLength={11}
              />
              <div className="flex gap-2 mt-4">
                <Button variant="outline" size="sm" className="border-slate-600 text-slate-400 text-xs h-9" onClick={() => setStep("menu")}>
                  بازگشت
                </Button>
                <Button
                  size="sm"
                  className="flex-1 h-9 bg-amber-600 hover:bg-amber-500 text-slate-900 font-medium text-xs shadow-md shadow-amber-500/15"
                  onClick={() => {
                    if (/^09\d{9}$/.test(phone)) createOrderMutation.mutate()
                    else toast.error("شماره موبایل معتبر وارد کنید")
                  }}
                  disabled={createOrderMutation.isPending}
                >
                  ارسال کد تایید
                </Button>
              </div>
            </div>
          </div>
        ) : step === "code" ? (
          <div className="mt-8 max-w-sm mx-auto">
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 shadow-lg">
              <Label className="text-slate-400 text-xs font-medium">کد تایید ارسال‌شده به {phone}</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="mt-1.5 h-9 bg-slate-800/80 border-slate-600 text-slate-100 text-sm"
                maxLength={6}
              />
              <div className="flex gap-2 mt-4">
                <Button variant="outline" size="sm" className="border-slate-600 text-slate-400 text-xs h-9" onClick={() => setStep("phone")}>
                  تغییر شماره
                </Button>
                <Button
                  size="sm"
                  className="flex-1 h-9 bg-amber-600 hover:bg-amber-500 text-slate-900 font-medium text-xs shadow-md shadow-amber-500/15"
                  onClick={() => confirmOrderMutation.mutate()}
                  disabled={confirmOrderMutation.isPending || code.length < 4}
                >
                  تایید سفارش
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Category nav – sticks to top, shrinks with animation when scrolled */}
            <nav
              className="menu-category-nav -mx-3 px-3 py-3 sm:mx-0 sm:px-0 sm:mb-1 z-10"
              aria-label="دسته‌های منو"
              data-nav-compact={isNavCompact}
            >
              <div ref={categoryNavScrollRef} className="menu-category-scroll flex flex-nowrap gap-5 overflow-x-auto overflow-y-hidden px-2 py-4 min-h-0 w-full relative">
                {indicatorStyle && (
                  <div
                    className="menu-category-indicator"
                    aria-hidden
                    style={{
                      left: indicatorStyle.left,
                      top: indicatorStyle.top,
                      width: indicatorStyle.width,
                      height: indicatorStyle.height,
                    }}
                  />
                )}
                {categories.map((cat: { id: string; name: string; imageUrl?: string | null }) => (
                  <button
                    key={cat.id}
                    type="button"
                    data-category-nav-id={cat.id}
                    onClick={() => scrollToCategory(cat.id)}
                    className={`menu-cat-card-btn shrink-0 ${activeCategoryId === cat.id ? "active" : ""}`}
                  >
                    <div className="menu-cat-card bg-slate-800">
                      {cat.imageUrl ? (
                        <>
                          <img src={cat.imageUrl} alt="" />
                          <div className="menu-cat-card-overlay">
                            <span className="menu-cat-card-label">{cat.name}</span>
                          </div>
                        </>
                      ) : (
                        <div className="menu-cat-card-overlay bg-slate-800/90">
                          <span className="menu-cat-card-label">{cat.name}</span>
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </nav>

            {/* Menu sections – extra top padding so first category clears sticky nav */}
            <div className="space-y-10 pt-14">
              {categories.map((cat: { id: string; name: string; items?: unknown[] }) => (
                <section
                  key={cat.id}
                  id={`cat-${cat.id}`}
                  ref={(el) => { sectionRefs.current[cat.id] = el }}
                  data-category-id={cat.id}
                  className="scroll-mt-[13rem]"
                >
                  <div className="flex items-center gap-3 mb-6">
                    <div className="h-px flex-1 bg-linear-to-l from-amber-500/30 to-transparent" />
                    <h2 className="menu-font-nastaliq text-sm font-semibold text-slate-200 tracking-wide">{cat.name}</h2>
                    <div className="h-px flex-1 bg-linear-to-r from-amber-500/30 to-transparent" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(cat.items ?? []).map((item: { id: string; name: string; description?: string | null; imageUrl?: string | null; price: number; badge?: string | null; variants?: { id: string; name: string; priceModifier: number }[] }) => (
                      <article
                        key={item.id}
                        className="menu-item-card rounded-xl border border-slate-700/40 bg-slate-900/30 overflow-hidden shadow-md h-full flex flex-col"
                      >
                        {item.imageUrl ? (
                          <div className="menu-item-image-wrap aspect-4/3 relative shrink-0 bg-slate-800">
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                            {item.badge && (
                              <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/25 text-amber-200 border border-amber-500/40 backdrop-blur-sm">
                                {item.badge}
                              </span>
                            )}
                          </div>
                        ) : (
                          item.badge && (
                            <div className="pt-2 pr-2 shrink-0">
                              <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/20 text-amber-200/90 border border-amber-500/30">
                                {item.badge}
                              </span>
                            </div>
                          )
                        )}
                        <div className="menu-item-content p-3 flex flex-col min-h-0 flex-1">
                          <div className="menu-item-body flex justify-between items-start gap-2 min-h-0">
                            <div className="min-w-0 flex-1">
                              <h3 className="menu-font-nastaliq font-medium text-slate-100 text-sm leading-snug line-clamp-2">{item.name}</h3>
                              {item.description && (
                                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">{item.description}</p>
                              )}
                            </div>
                            <span className="shrink-0 text-amber-400/90 font-medium text-sm tabular-nums" style={{ fontVariantNumeric: "tabular-nums" }}>
                              {item.price?.toLocaleString("fa-IR")}
                              <span className="text-[10px] font-normal text-slate-500 mr-0.5">تومان</span>
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1.5 shrink-0">
                            {(!item.variants || item.variants.length === 0) ? (
                              <Button
                                size="sm"
                                className="menu-add-btn h-8 rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-200/95 hover:bg-amber-500/20 text-xs font-medium px-2.5"
                                onClick={() => addToCart(item)}
                              >
                                افزودن به سبد
                              </Button>
                            ) : (
                              item.variants.map((v: { id: string; name: string; priceModifier: number }) => (
                                <Button
                                  key={v.id}
                                  size="sm"
                                  variant="outline"
                                  className="menu-add-btn h-8 rounded-lg border-slate-600/80 text-slate-400 hover:border-amber-500/35 hover:text-amber-200 hover:bg-amber-500/10 text-xs px-2.5"
                                  onClick={() => addToCart(item, v)}
                                >
                                  {v.name}
                                  {v.priceModifier !== 0 && (
                                    <span className="mr-0.5 text-[10px] opacity-85">
                                      ({v.priceModifier >= 0 ? "+" : ""}{v.priceModifier?.toLocaleString("fa-IR")})
                                    </span>
                                  )}
                                </Button>
                              ))
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Cart bar – slim */}
      {step === "menu" && cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 menu-cart-bar rounded-t-xl pt-3 px-3 sm:px-4" data-client-menu="true">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-slate-300 text-xs font-medium">
                <ShoppingCart className="w-4 h-4 text-amber-400/80" />
                {cartCount} قلم
              </span>
              <span className="text-amber-400 font-semibold text-sm tabular-nums">{total.toLocaleString("fa-IR")} تومان</span>
            </div>
            <div className="max-h-20 overflow-y-auto space-y-1 mb-2 scrollbar-thin">
              {cart.map((line, i) => (
                <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-slate-700/40 last:border-0">
                  <span className="text-slate-400 truncate flex-1 min-w-0">
                    {line.menuItemName}
                    {line.variantSnapshot && <span className="text-slate-600"> ({line.variantSnapshot.name})</span>}
                    <span className="text-slate-600 font-medium"> × {line.quantity}</span>
                  </span>
                  <div className="flex items-center gap-0 shrink-0">
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-500 hover:text-slate-300" onClick={() => updateQty(i, -1)}>
                      <Minus className="w-3 h-3" />
                    </Button>
                    <span className="w-5 text-center text-slate-400 text-xs font-medium">{line.quantity}</span>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-500 hover:text-slate-300" onClick={() => updateQty(i, 1)}>
                      <Plus className="w-3 h-3" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-red-400/70 hover:text-red-400" onClick={() => removeLine(i)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <Input
              placeholder="یادداشت سفارش (اختیاری)"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              className="mb-2 h-9 bg-slate-800/80 border-slate-600/80 text-slate-200 placeholder:text-slate-500 text-xs rounded-lg"
            />
            <Button
              className="w-full rounded-lg h-10 bg-amber-600 hover:bg-amber-500 text-slate-900 font-semibold text-sm shadow-md shadow-amber-500/20"
              onClick={() => setStep("phone")}
            >
              تکمیل سفارش
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
