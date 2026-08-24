"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import { useAuth } from "@/hooks/useAuth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CustomerAddressForm, type CustomerAddressFormValues } from "@/components/admin/customers/CustomerAddressForm"
import toast from "react-hot-toast"
import { Receipt, Banknote, ShoppingCart, Plus, Minus, Trash2, LayoutGrid, CreditCard, Table2, Printer } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils/cn"
import Image from "next/image"

const VENUE_NAME = "کاوو لانژ"

type CartLine = {
  menuItemId: string
  menuItemVariantId?: string | null
  variantSnapshot?: { name: string; priceModifier: number } | null
  quantity: number
  unitPrice: number
  lineNote?: string | null
  menuItemName?: string
}

type BillOrder = {
  id: string
  createdAt: string
  discountAmount: number
  items: { menuItemName: string; variantSnapshot: { name?: string } | null; quantity: number; unitPrice: number; lineTotal: number }[]
  orderSubtotal: number
  orderTotal: number
}

type BillData = {
  table: { id: string; name: string; section: string; location: string }
  orders: BillOrder[]
  subtotal: number
  discountTotal: number
  total: number
}

export default function POSPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  useWebSocketQueryInvalidation()

  const [mode, setMode] = useState<"payTable" | "newSale">("payTable")
  const [locationId, setLocationId] = useState<string>("")
  const [sectionId, setSectionId] = useState<string>("")
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [amountReceived, setAmountReceived] = useState<string>("")
  const [paymentMethodId, setPaymentMethodId] = useState<string>("")
  const [tipAmount, setTipAmount] = useState<string>("")
  const [tipMethodId, setTipMethodId] = useState<string>("")
  const receiptRef = useRef<HTMLDivElement>(null)

  // New-sale state
  const [newSaleOrderType, setNewSaleOrderType] = useState<"dine_in" | "delivery">("dine_in")
  const [cart, setCart] = useState<CartLine[]>([])
  const [orderNotes, setOrderNotes] = useState("")
  const [discountAmount, setDiscountAmount] = useState<string>("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const [menuSearch, setMenuSearch] = useState("")
  const [priceListId, setPriceListId] = useState<string>("")
  const [deliveryLocationId, setDeliveryLocationId] = useState<string>("")
  const [clientLookupLoading, setClientLookupLoading] = useState(false)
  const [clientLookupResult, setClientLookupResult] = useState<{
    client: { id: string; name: string | null; phone: string; imageUrl: string | null; gender: string | null; createdAt: string }
    customer: { id: string; name: string | null; userId: string }
    phones: { id: string; phone: string; label: string | null; isDefault: boolean }[]
    addresses: { id: string; address: string; label: string | null; phone: string | null; isDefault: boolean }[]
  } | null>(null)
  const [selectedDeliveryAddressId, setSelectedDeliveryAddressId] = useState<string | null>(null)
  const [deliveryAddressText, setDeliveryAddressText] = useState("")
  const [deliveryRecipientName, setDeliveryRecipientName] = useState("")
  const [deliveryPhone, setDeliveryPhone] = useState("")
  const [newAddressDialogOpen, setNewAddressDialogOpen] = useState(false)
  const [addAddressLoading, setAddAddressLoading] = useState(false)

  const isAdmin = user?.role === "admin"

  const { data: priceListsData } = useQuery({
    queryKey: ["admin", "price-lists"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/price-lists", { withCredentials: true })
      return res.data.priceLists ?? []
    },
    enabled: mode === "newSale",
  })
  const priceLists = priceListsData ?? []
  const defaultPriceListId = priceLists.find((p: { isDefault: boolean }) => p.isDefault)?.id ?? priceLists[0]?.id ?? ""

  const { data: paymentMethodsData } = useQuery({
    queryKey: ["pos", "payment-methods"],
    queryFn: async () => {
      const res = await axios.get("/api/pos/payment-methods", { withCredentials: true })
      return res.data.paymentMethods ?? []
    },
  })
  const paymentMethods = paymentMethodsData ?? []

  const { data: menuData } = useQuery({
    queryKey: ["public", "menu", priceListId || "default"],
    queryFn: async () => {
      const url = priceListId ? `/api/menu?priceListId=${encodeURIComponent(priceListId)}` : "/api/menu"
      const res = await axios.get(url)
      return res.data.categories ?? []
    },
    enabled: mode === "newSale",
  })
  const categories = menuData ?? []

  useEffect(() => {
    if (defaultPriceListId && !priceListId) setPriceListId(defaultPriceListId)
  }, [defaultPriceListId, priceListId])

  const tablesQueryKey = useMemo(
    () => ["pos", "tables", ...(locationId ? [locationId] : []), ...(sectionId ? [sectionId] : [])],
    [locationId, sectionId]
  )

  const { data: locationsData } = useQuery({
    queryKey: ["locations"],
    queryFn: async () => {
      const res = await axios.get("/api/locations?active=1")
      return res.data.locations ?? []
    },
    enabled: isAdmin || mode === "newSale",
  })

  const { data: sectionsData } = useQuery({
    queryKey: ["sections", locationId],
    queryFn: async () => {
      const res = await axios.get(`/api/sections?locationId=${locationId}`)
      return res.data.sections ?? []
    },
    enabled: isAdmin && !!locationId,
  })

  const { data: tablesData, isLoading: isLoadingTables } = useQuery({
    queryKey: tablesQueryKey,
    queryFn: async () => {
      const params = new URLSearchParams()
      if (locationId) params.set("locationId", locationId)
      if (sectionId) params.set("sectionId", sectionId)
      const res = await axios.get(`/api/pos/tables?${params.toString()}`)
      return res.data.tables ?? []
    },
  })

  const { data: billData, isLoading: isLoadingBill } = useQuery({
    queryKey: ["pos", "checkout", "tables", selectedTableId, "bill"],
    queryFn: async () => {
      const res = await axios.get(`/api/pos/checkout/tables/${selectedTableId}/bill`)
      return res.data as BillData
    },
    enabled: !!selectedTableId,
  })

  const payMutation = useMutation({
    mutationFn: async () => {
      if (!billData?.orders?.length) throw new Error("سفارشی برای پرداخت نیست")
      const orderIds = billData.orders.map((o) => o.id)
      const body: { orderIds: string[]; paymentMethod?: string; tipAmount?: number; tipMethod?: string } = { orderIds }
      if (paymentMethodId) body.paymentMethod = paymentMethodId
      const tipNum = parseFloat(tipAmount)
      if (!Number.isNaN(tipNum) && tipNum > 0) {
        body.tipAmount = tipNum
        if (tipMethodId) body.tipMethod = tipMethodId
      }
      const res = await axios.post("/api/pos/checkout/pay", body, { withCredentials: true })
      return res.data as { ok: boolean; paidCount: number; factorNumbers?: string[] }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["pos"] })
      const factorNumbers = data?.factorNumbers ?? []
      if (billData && factorNumbers.length > 0) {
        printFactor({
          factorNumber: factorNumbers[0],
          tableName: billData.table?.name ?? "",
          tableSection: billData.table?.section,
          tableLocation: billData.table?.location,
          lines: billData.orders.flatMap((o) =>
            o.items.map((line) => ({
              name: line.menuItemName + (line.variantSnapshot?.name ? ` (${line.variantSnapshot.name})` : ""),
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              lineTotal: line.lineTotal,
            }))
          ),
          subtotal: billData.subtotal,
          discountTotal: billData.discountTotal,
          total: billData.total,
          paymentMethodLabel: paymentMethods.find((m: { id: string }) => m.id === paymentMethodId)?.name ?? "",
          amountReceived: parseFloat(amountReceived) || 0,
          change: totalNum > 0 ? Math.max(0, amountNum - totalNum) : 0,
          tipAmount: parseFloat(tipAmount) || 0,
          tipMethodLabel: paymentMethods.find((m: { id: string }) => m.id === tipMethodId)?.name ?? "",
        })
      }
      setSelectedTableId(null)
      setAmountReceived("")
      setPaymentMethodId("")
      setTipAmount("")
      setTipMethodId("")
      toast.success("پرداخت ثبت شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در پرداخت"),
  })

  const tables = tablesData ?? []
  const locations = locationsData ?? []
  const sections = sectionsData ?? []
  const tablesWithUnpaid = tables.filter((t: any) => (t.unpaidOrderCount ?? 0) > 0)

  const amountNum = parseFloat(amountReceived) || 0
  const totalNum = billData?.total ?? 0
  const change = totalNum > 0 ? Math.max(0, amountNum - totalNum) : 0

  type FactorPrintData = {
    factorNumber: string
    tableName: string
    tableSection?: string
    tableLocation?: string
    customerName?: string
    customerPhone?: string
    lines: { name: string; quantity: number; unitPrice: number; lineTotal: number }[]
    subtotal: number
    discountTotal: number
    total: number
    paymentMethodLabel: string
    amountReceived: number
    change: number
    tipAmount?: number
    tipMethodLabel?: string
  }

  const printFactor = (data: FactorPrintData) => {
    const win = window.open("", "_blank")
    if (!win) {
      toast.error("پاپ‌آپ مسدود است؛ اجازهٔ چاپ را بدهید")
      return
    }
    const dateStr = new Date().toLocaleDateString("fa-IR")
    const timeStr = new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
    const linesRows = data.lines
      .map(
        (l) =>
          `<tr class="border-b border-slate-700/50"><td class="py-1 text-slate-300">${l.name} × ${l.quantity}</td><td class="py-1 text-left text-slate-400">${l.lineTotal.toLocaleString("fa-IR")}</td></tr>`
      )
      .join("")
    const tipLine =
      data.tipAmount && data.tipAmount > 0
        ? `<p class="text-slate-400 text-sm">انعام: ${data.tipAmount.toLocaleString("fa-IR")} تومان${data.tipMethodLabel ? ` (${data.tipMethodLabel})` : ""}</p>`
        : ""
    const customerLine =
      data.customerName || data.customerPhone
        ? `<p class="text-slate-400 text-sm">مشتری: ${[data.customerName, data.customerPhone].filter(Boolean).join(" – ")}</p>`
        : ""
    win.document.write(`
      <!DOCTYPE html><html dir="rtl"><head>
        <meta charset="utf-8">
        <title>فاکتور ${data.factorNumber}</title>
        <style>
          body { font-family: Shabnam, Vazirmatn, sans-serif; padding: 16px; max-width: 320px; margin: 0 auto; }
          h1 { text-align: center; font-size: 18px; margin: 0 0 4px 0; }
          h2 { text-align: center; font-size: 14px; color: #666; margin: 0 0 8px 0; }
          .meta { text-align: center; color: #666; font-size: 12px; margin-bottom: 12px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 4px 8px; text-align: right; border-bottom: 1px solid #eee; }
          .total { font-weight: bold; margin-top: 8px; }
          .footer { text-align: center; margin-top: 12px; font-size: 12px; color: #666; }
        </style>
      </head><body>
        <h1>${VENUE_NAME}</h1>
        <h2>فاکتور</h2>
        <p class="meta">شماره فاکتور: ${data.factorNumber} | ${dateStr} – ${timeStr}</p>
        <p class="text-slate-600 text-sm">میز: ${data.tableName}${data.tableSection || data.tableLocation ? ` | ${[data.tableSection, data.tableLocation].filter(Boolean).join(" – ")}` : ""}</p>
        ${customerLine}
        <table class="w-full text-sm"><tbody>${linesRows}</tbody></table>
        ${data.discountTotal > 0 ? `<p class="text-slate-500 text-sm">تخفیف: ${data.discountTotal.toLocaleString("fa-IR")} تومان</p>` : ""}
        <p class="total">جمع کل: ${data.total.toLocaleString("fa-IR")} تومان</p>
        ${tipLine}
        <p class="text-slate-600 text-sm">پرداخت: ${data.paymentMethodLabel || "—"} | دریافتی: ${data.amountReceived.toLocaleString("fa-IR")} | باقیمانده: ${data.change.toLocaleString("fa-IR")}</p>
        <p class="footer">پرداخت شده</p>
      </body></html>
    `)
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
      win.close()
    }, 250)
  }

  const printReceipt = () => {
    if (!receiptRef.current) return
    const win = window.open("", "_blank")
    if (!win) {
      toast.error("پاپ‌آپ مسدود است؛ اجازهٔ چاپ را بدهید")
      return
    }
    win.document.write(`
      <!DOCTYPE html><html dir="rtl"><head>
        <meta charset="utf-8">
        <title>رسید - ${billData?.table?.name ?? ""}</title>
        <style>
          body { font-family: Shabnam, Vazirmatn, sans-serif; padding: 16px; max-width: 320px; margin: 0 auto; }
          h2 { text-align: center; margin: 0 0 8px 0; }
          .meta { text-align: center; color: #666; font-size: 12px; margin-bottom: 12px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 4px 8px; text-align: right; border-bottom: 1px solid #eee; }
          .total { font-weight: bold; margin-top: 8px; }
          .line { font-size: 13px; }
        </style>
      </head><body>
        ${receiptRef.current.innerHTML}
      </body></html>
    `)
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
      win.close()
    }, 250)
  }

  const tablesBySection = useMemo(() => {
    const map: Record<string, typeof tables> = {}
    for (const t of tables) {
      const sid = (t as any).section?.id ?? "other"
      if (!map[sid]) map[sid] = []
      map[sid].push(t)
    }
    return map
  }, [tables])

  const activeCategory = useMemo(() => {
    if (!categories.length) return null
    if (activeCategoryId) {
      const found = categories.find((c: any) => c.id === activeCategoryId)
      return found ?? categories[0]
    }
    return categories[0]
  }, [categories, activeCategoryId])

  const filteredMenuItems = useMemo(() => {
    const items = activeCategory?.items ?? []
    if (!menuSearch.trim()) return items
    const q = menuSearch.trim().toLowerCase()
    return items.filter(
      (i: any) =>
        i.name?.toLowerCase().includes(q) ||
        (i.description && String(i.description).toLowerCase().includes(q))
    )
  }, [activeCategory, menuSearch])

  useEffect(() => {
    if (mode === "newSale" && categories.length > 0 && !activeCategoryId) setActiveCategoryId(categories[0].id)
  }, [mode, categories, activeCategoryId])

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

  const updateCartQty = (index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev]
      const line = next[index]
      line.quantity = Math.max(0, line.quantity + delta)
      if (line.quantity === 0) next.splice(index, 1)
      return next
    })
  }

  const newSaleTotal = useMemo(() => cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0), [cart])
  const discountNum = parseFloat(discountAmount) || 0
  const newSaleTotalAfterDiscount = Math.max(0, newSaleTotal - discountNum)

  const createOrderAndPayMutation = useMutation({
    mutationFn: async () => {
      if (cart.length === 0) throw new Error("حداقل یک آیتم در سبد لازم است")
      const isDelivery = newSaleOrderType === "delivery"
      if (isDelivery) {
        if (!deliveryLocationId) throw new Error("برای سفارش پیک مکان را انتخاب کنید")
        if (!deliveryAddressText.trim()) throw new Error("آدرس تحویل الزامی است")
      } else {
        if (!selectedTableId) throw new Error("میز را انتخاب کنید")
      }
      const payload: Record<string, unknown> = {
        orderType: isDelivery ? "delivery" : "dine_in",
        tableId: isDelivery ? null : selectedTableId,
        customerPhone: customerPhone.trim() || null,
        customerName: (clientLookupResult?.customer?.name ?? deliveryRecipientName.trim()) || null,
        customerId: clientLookupResult?.customer?.id ?? null,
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
        discountAmount: discountNum,
        discountReason: discountNum > 0 ? "تخفیف" : null,
      }
      if (isDelivery) {
        payload.locationId = deliveryLocationId
        payload.deliveryAddress = deliveryAddressText.trim()
        payload.deliveryRecipientName = deliveryRecipientName.trim() || null
        payload.deliveryPhone = deliveryPhone.trim() || null
        payload.deliveryAddressId = selectedDeliveryAddressId || null
      }
      const res = await axios.post("/api/orders", payload, { withCredentials: true })
      const orderId = (res.data as { orderId?: string }).orderId
      if (!orderId) throw new Error("سفارش ایجاد نشد")
      const payBody: { orderIds: string[]; paymentMethod?: string; tipAmount?: number; tipMethod?: string } = { orderIds: [orderId] }
      if (paymentMethodId) payBody.paymentMethod = paymentMethodId
      const tipNum = parseFloat(tipAmount)
      if (!Number.isNaN(tipNum) && tipNum > 0) {
        payBody.tipAmount = tipNum
        if (tipMethodId) payBody.tipMethod = tipMethodId
      }
      const payRes = await axios.post("/api/pos/checkout/pay", payBody, { withCredentials: true })
      return {
        orderId,
        factorNumbers: (payRes.data as { factorNumbers?: string[] }).factorNumbers ?? [],
        isDelivery,
        tableName: isDelivery ? "پیک / تحویل" : (tables.find((t: any) => t.id === selectedTableId)?.displayName ?? tables.find((t: any) => t.id === selectedTableId)?.name ?? ""),
        tableSection: isDelivery ? undefined : (tables.find((t: any) => t.id === selectedTableId) as any)?.section?.name,
        tableLocation: isDelivery ? (locations.find((l: any) => l.id === deliveryLocationId)?.name) : (tables.find((t: any) => t.id === selectedTableId) as any)?.section?.location?.name,
        customerName: isDelivery ? (deliveryRecipientName.trim() || clientLookupResult?.customer?.name) : undefined,
        customerPhone: isDelivery ? (deliveryPhone.trim() || customerPhone.trim()) : undefined,
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["pos"] })
      if (data.factorNumbers.length > 0) {
        printFactor({
          factorNumber: data.factorNumbers[0],
          tableName: data.tableName ?? "",
          tableSection: data.tableSection,
          tableLocation: data.tableLocation,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          lines: cart.map((l) => ({
            name: (l.menuItemName ?? "") + (l.variantSnapshot ? ` (${l.variantSnapshot.name})` : ""),
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            lineTotal: l.unitPrice * l.quantity,
          })),
          subtotal: newSaleTotal,
          discountTotal: discountNum,
          total: newSaleTotalAfterDiscount,
          paymentMethodLabel: paymentMethods.find((m: { id: string }) => m.id === paymentMethodId)?.name ?? "",
          amountReceived: parseFloat(amountReceived) || newSaleTotalAfterDiscount,
          change: Math.max(0, (parseFloat(amountReceived) || newSaleTotalAfterDiscount) - newSaleTotalAfterDiscount),
          tipAmount: parseFloat(tipAmount) || 0,
          tipMethodLabel: paymentMethods.find((m: { id: string }) => m.id === tipMethodId)?.name ?? "",
        })
      }
      setCart([])
      setOrderNotes("")
      setDiscountAmount("")
      setCustomerPhone("")
      setAmountReceived("")
      setPaymentMethodId("")
      setTipAmount("")
      setTipMethodId("")
      setSelectedTableId(null)
      setClientLookupResult(null)
      setSelectedDeliveryAddressId(null)
      setDeliveryAddressText("")
      setDeliveryRecipientName("")
      setDeliveryPhone("")
      setNewAddressDialogOpen(false)
      toast.success("سفارش ثبت و پرداخت شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const lookupClientByPhone = async () => {
    const phone = customerPhone.trim().replace(/\s/g, "")
    if (!/^09\d{9}$/.test(phone)) {
      toast.error("شماره موبایل معتبر وارد کنید")
      return
    }
    setClientLookupLoading(true)
    setClientLookupResult(null)
    setSelectedDeliveryAddressId(null)
    setDeliveryAddressText("")
    try {
      const res = await axios.get(`/api/pos/client-by-phone?phone=${encodeURIComponent(phone)}`, { withCredentials: true })
      if (res.data.found && res.data.customer) {
        setClientLookupResult({
          client: res.data.client,
          customer: res.data.customer,
          phones: res.data.phones ?? [],
          addresses: res.data.addresses ?? [],
        })
        const first = res.data.addresses?.[0]
        if (first) {
          setSelectedDeliveryAddressId(first.id)
          setDeliveryAddressText(first.address)
          if (first.phone) setDeliveryPhone(first.phone)
        }
      }
    } catch (e: any) {
      if (e.response?.status === 404) {
        setClientLookupResult(null)
        setDeliveryAddressText("")
        toast.success("مشتری با این شماره در سیستم نیست؛ آدرس را دستی وارد کنید")
      } else {
        toast.error(e.response?.data?.error || "خطا در جستجو")
      }
    } finally {
      setClientLookupLoading(false)
    }
  }

  const handleSubmitNewAddress = async (values: CustomerAddressFormValues) => {
    if (!clientLookupResult?.customer?.id) return
    setAddAddressLoading(true)
    try {
      const res = await axios.post(
        `/api/pos/customers/${clientLookupResult.customer.id}/addresses`,
        {
          address: values.address.trim(),
          label: values.label?.trim() || null,
          phone: values.phone?.trim() || null,
          latitude: values.latitude ?? null,
          longitude: values.longitude ?? null,
          isDefault: values.isDefault ?? false,
        },
        { withCredentials: true }
      )
      const addr = res.data?.address
      if (addr) {
        setClientLookupResult((prev) =>
          prev ? { ...prev, addresses: [...prev.addresses, addr] } : null
        )
        setSelectedDeliveryAddressId(addr.id)
        setDeliveryAddressText(addr.address)
        if (addr.phone) setDeliveryPhone(addr.phone)
        setNewAddressDialogOpen(false)
        toast.success("آدرس اضافه شد")
      }
    } catch (e: any) {
      toast.error(e.response?.data?.error || "خطا")
    } finally {
      setAddAddressLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      {/* Header: mode switcher + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div
            role="tablist"
            className="inline-flex rounded-lg bg-slate-800/80 p-1 border border-slate-700/80"
            aria-label="حالت صندوق"
          >
            <button
              role="tab"
              aria-selected={mode === "payTable"}
              onClick={() => setMode("payTable")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "payTable"
                  ? "bg-slate-700 text-slate-100 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <CreditCard className="w-4 h-4" />
              پرداخت میز
            </button>
            <button
              role="tab"
              aria-selected={mode === "newSale"}
              onClick={() => setMode("newSale")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "newSale"
                  ? "bg-slate-700 text-slate-100 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              فروش جدید
            </button>
          </div>
        </div>
        {isAdmin && (locations.length > 0 || sections.length > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={locationId || "all"} onValueChange={(v) => { setLocationId(v === "all" ? "" : v); setSectionId("") }}>
              <SelectTrigger className="min-w-[140px] h-9 bg-slate-800/60 border-slate-600 text-slate-200 text-sm">
                <SelectValue placeholder="همه مکان‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه مکان‌ها</SelectItem>
                {locations.map((loc: any) => (
                  <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sectionId || "all"} onValueChange={(v) => setSectionId(v === "all" ? "" : v)}>
              <SelectTrigger className="min-w-[120px] h-9 bg-slate-800/60 border-slate-600 text-slate-200 text-sm">
                <SelectValue placeholder="همه سکشن‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه سکشن‌ها</SelectItem>
                {sections.map((sec: any) => (
                  <SelectItem key={sec.id} value={sec.id}>{sec.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Pay table mode */}
      {mode === "payTable" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
          {/* Tables column - wider so cards are larger */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-slate-400 mb-4">میزهای با صورتحساب</p>
            {isLoadingTables ? (
              <div className="rounded-xl border border-slate-700/60 bg-slate-800/40 p-8 text-center text-slate-500">در حال بارگذاری...</div>
            ) : tablesWithUnpaid.length === 0 ? (
              <div className="rounded-xl border border-slate-700/60 bg-slate-800/40 p-8 text-center text-slate-500 text-sm">میزی با سفارش پرداخت‌نشده نیست.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {tablesWithUnpaid.map((t: any) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTableId(t.id)}
                    className={`rounded-xl border p-5 text-right transition-all min-w-0 ${
                      selectedTableId === t.id
                        ? "border-bronze-500/80 bg-slate-800/80 shadow-lg shadow-bronze-500/5"
                        : "border-slate-700/60 bg-slate-800/40 hover:border-slate-600 hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-semibold text-slate-100 text-base break-words min-w-0">{t.displayName ?? t.name}</span>
                      {(t.unpaidOrderCount ?? 0) > 0 && (
                        <Badge variant="secondary" className="bg-slate-700 text-slate-200 text-xs shrink-0">
                          {t.unpaidOrderCount}
                        </Badge>
                      )}
                    </div>
                    <p className="text-bronze-400 font-semibold tabular-nums text-base">
                      {Number(t.unpaidTotal ?? 0).toLocaleString("fa-IR")} تومان
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bill + payment column */}
          <div className="lg:col-span-7 w-full min-w-0">
            {!selectedTableId ? (
              <div className="rounded-xl border border-slate-700/60 bg-slate-800/40 border-dashed p-16 text-center w-full">
                <Receipt className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-500">یک میز از لیست انتخاب کنید</p>
              </div>
            ) : (
              <div className="space-y-6 w-full">
                <Card className="w-full border-slate-700/60 bg-slate-800/40 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-700/60 flex items-center justify-between">
                    <h2 className="pos-receipt-title text-lg font-bold text-slate-100 flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-slate-400 shrink-0" />
                      صورتحساب
                    </h2>
                    {billData && (
                      <span className="text-lg font-bold text-bronze-400 tabular-nums">
                        {billData.total.toLocaleString("fa-IR")} تومان
                      </span>
                    )}
                  </div>
                  <CardContent className="p-5">
                    {isLoadingBill ? (
                      <p className="text-slate-500 py-8 text-center">در حال بارگذاری...</p>
                    ) : billData ? (
                      <>
                        <div ref={receiptRef} className="rounded-lg bg-slate-900/60 p-4 border border-slate-700/50 space-y-3 print:block" id="receipt-content">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-slate-100">{billData.table?.name}</p>
                              <p className="text-slate-500 text-sm">{billData.table?.location} – {billData.table?.section}</p>
                            </div>
                            <p className="text-slate-500 text-xs">{new Date().toLocaleDateString("fa-IR")} – {new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}</p>
                          </div>
                          <div className="border-t border-slate-700/50 pt-3">
                            <table className="w-full text-sm">
                              <tbody>
                                {billData.orders.flatMap((o) =>
                                  o.items.map((line, i) => (
                                    <tr key={`${o.id}-${i}`} className="border-b border-slate-700/30">
                                      <td className="py-2 text-slate-300">
                                        {line.menuItemName}
                                        {line.variantSnapshot?.name ? ` (${line.variantSnapshot.name})` : ""} × {line.quantity}
                                      </td>
                                      <td className="py-2 text-left text-slate-400 tabular-nums w-24">{line.lineTotal.toLocaleString("fa-IR")}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                          {billData.discountTotal > 0 && (
                            <p className="text-slate-400 text-sm">تخفیف: {billData.discountTotal.toLocaleString("fa-IR")} تومان</p>
                          )}
                          <p className="font-bold text-slate-100 pt-1">جمع کل: {billData.total.toLocaleString("fa-IR")} تومان</p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mt-6">
                          <div>
                            <label className="text-xs font-medium text-slate-500 block mb-1.5">روش پرداخت</label>
                            <Select value={paymentMethodId} onValueChange={setPaymentMethodId}>
                              <SelectTrigger className="bg-slate-900/80 border-slate-600 h-10">
                                <SelectValue placeholder="انتخاب" />
                              </SelectTrigger>
                              <SelectContent>
                                {paymentMethods.map((m: { id: string; name: string }) => (
                                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-xs font-medium text-slate-500 block mb-1.5">انعام (مبلغ)</label>
                            <Input
                              type="text"
                              inputMode="numeric"
                              placeholder="0"
                              value={tipAmount}
                              onChange={(e) => setTipAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                              className="bg-slate-900/80 border-slate-600 h-10"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-medium text-slate-500 block mb-1.5">روش انعام</label>
                            <Select value={tipMethodId} onValueChange={setTipMethodId}>
                              <SelectTrigger className="bg-slate-900/80 border-slate-600 h-10">
                                <SelectValue placeholder="انتخاب" />
                              </SelectTrigger>
                              <SelectContent>
                                {paymentMethods.map((m: { id: string; name: string }) => (
                                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-xs font-medium text-slate-500 block mb-1.5">مبلغ دریافتی</label>
                            <Input
                              type="text"
                              inputMode="numeric"
                              placeholder="0"
                              value={amountReceived}
                              onChange={(e) => setAmountReceived(e.target.value.replace(/[^0-9.]/g, ""))}
                              className="bg-slate-900/80 border-slate-600 h-10"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-medium text-slate-500 block mb-1.5">باقیمانده</label>
                            <div className="h-10 rounded-md border border-slate-600 bg-slate-900/50 px-3 flex items-center text-slate-100 font-medium tabular-nums">
                              {change.toLocaleString("fa-IR")} تومان
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3 mt-6 pt-4 border-t border-slate-700/60">
                          <Button onClick={printReceipt} variant="outline" size="md">
                            <Printer className="w-4 h-4 ml-2" />
                            چاپ رسید
                          </Button>
                          <Button
                            onClick={() => payMutation.mutate()}
                            disabled={payMutation.isPending}
                            variant="primary"
                            size="md"
                          >
                            <Banknote className="w-4 h-4 ml-2" />
                            ثبت پرداخت
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-slate-500 py-8 text-center">صورتحسابی یافت نشد.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New sale mode – premium order-entry style */}
      {mode === "newSale" && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Order type: dine-in vs delivery */}
          <div className="shrink-0 flex gap-2 mb-4">
            <button
              type="button"
              onClick={() => {
                setNewSaleOrderType("dine_in")
                setSelectedDeliveryAddressId(null)
                setDeliveryAddressText("")
                setClientLookupResult(null)
              }}
              className={cn(
                "rounded-xl px-4 py-2.5 text-sm font-semibold border transition-all",
                newSaleOrderType === "dine_in"
                  ? "bg-bronze-500/25 border-bronze-500/50 text-bronze-200"
                  : "border-slate-600/50 bg-slate-700/30 text-slate-400 hover:text-slate-200"
              )}
            >
              <Table2 className="inline-block w-4 h-4 ml-2" />
              سفارش در میز
            </button>
            <button
              type="button"
              onClick={() => {
                setNewSaleOrderType("delivery")
                setSelectedTableId(null)
              }}
              className={cn(
                "rounded-xl px-4 py-2.5 text-sm font-semibold border transition-all",
                newSaleOrderType === "delivery"
                  ? "bg-bronze-500/25 border-bronze-500/50 text-bronze-200"
                  : "border-slate-600/50 bg-slate-700/30 text-slate-400 hover:text-slate-200"
              )}
            >
              پیک / تحویل
            </button>
          </div>

          {newSaleOrderType === "dine_in" && (
          <div className="shrink-0 rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 mb-4">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">انتخاب میز</p>
            {tables.length === 0 && !isLoadingTables ? (
              <p className="text-slate-500 text-sm">میزی یافت نشد.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {Object.entries(tablesBySection).map(([secId, sectionTables]) => {
                  const section = (sectionTables as any[])[0]?.section
                  return (
                    <div key={secId} className="flex flex-wrap items-center gap-2">
                      <span className="text-slate-500 text-xs ml-1">{section?.name ?? ""}</span>
                      {(sectionTables as any[]).map((t: any) => {
                        const isSelected = selectedTableId === t.id
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTableId(t.id)}
                            className={cn(
                              "rounded-lg px-3 py-1.5 text-sm font-medium transition-all border",
                              isSelected
                                ? "bg-bronze-500/25 border-bronze-500/50 text-bronze-200"
                                : "bg-slate-700/50 border-slate-600/50 text-slate-300 hover:bg-slate-600/50 hover:text-slate-100"
                            )}
                          >
                            {t.displayName ?? t.name}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          )}

          {newSaleOrderType === "delivery" && (
          <div className="shrink-0 rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 mb-4 space-y-4">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">سفارش پیک / تحویل</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-400 text-xs">مکان</Label>
                <Select value={deliveryLocationId} onValueChange={setDeliveryLocationId}>
                  <SelectTrigger className="mt-1.5 bg-slate-700/50 border-slate-600 h-10">
                    <SelectValue placeholder="انتخاب مکان" />
                  </SelectTrigger>
                  <SelectContent>
                    {(locations as any[]).map((loc: any) => (
                      <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <Label className="text-slate-400 text-xs">شماره مشتری</Label>
                  <Input
                    placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="mt-1.5 bg-slate-700/50 border-slate-600 h-10"
                  />
                </div>
                <Button type="button" variant="outline" size="sm" onClick={lookupClientByPhone} disabled={clientLookupLoading} className="h-10">
                  {clientLookupLoading ? "…" : "جستجو"}
                </Button>
              </div>
            </div>
            {clientLookupResult && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-600/50 bg-slate-700/30 p-3 flex items-start gap-3">
                  <div className="h-12 w-12 shrink-0 rounded-full overflow-hidden border border-slate-600 bg-slate-700">
                    {clientLookupResult.client.imageUrl ? (
                      <img src={clientLookupResult.client.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-slate-400 text-lg font-semibold">
                        {(clientLookupResult.client.name || clientLookupResult.client.phone).slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-100 truncate">
                      {clientLookupResult.client.name || "—"}
                    </p>
                    <p className="text-slate-400 text-sm font-medium tabular-nums">
                      {clientLookupResult.client.phone}
                    </p>
                    {clientLookupResult.client.gender && (
                      <p className="text-slate-500 text-xs mt-0.5">
                        {clientLookupResult.client.gender === "male" ? "مرد" : clientLookupResult.client.gender === "female" ? "زن" : clientLookupResult.client.gender}
                      </p>
                    )}
                    {clientLookupResult.phones.length > 0 && (
                      <p className="text-slate-500 text-xs mt-1">
                        شماره‌ها: {clientLookupResult.phones.map((p) => p.phone).join("، ")}
                      </p>
                    )}
                    <p className="text-slate-500 text-xs mt-0.5">
                      {clientLookupResult.addresses.length} آدرس ثبت‌شده
                    </p>
                  </div>
                </div>
                <p className="text-slate-400 text-xs">آدرس‌های ثبت‌شده</p>
                <div className="flex flex-wrap gap-2">
                  {clientLookupResult.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setSelectedDeliveryAddressId(addr.id)
                        setDeliveryAddressText(addr.address)
                        if (addr.phone) setDeliveryPhone(addr.phone)
                      }}
                      className={cn(
                        "rounded-lg px-3 py-2 text-sm text-right border",
                        selectedDeliveryAddressId === addr.id
                          ? "border-bronze-500/60 bg-bronze-500/15 text-slate-100"
                          : "border-slate-600/50 bg-slate-700/30 text-slate-300 hover:border-slate-500"
                      )}
                    >
                      {addr.label ? `${addr.label}: ` : ""}{addr.address}
                    </button>
                  ))}
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setNewAddressDialogOpen(true)} className="text-slate-400">
                  + افزودن آدرس جدید
                </Button>
              </div>
            )}
            <Dialog open={newAddressDialogOpen} onOpenChange={setNewAddressDialogOpen}>
              <DialogContent className="bg-slate-900 border-slate-700 max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>افزودن آدرس</DialogTitle>
                </DialogHeader>
                <CustomerAddressForm
                  onSubmit={handleSubmitNewAddress}
                  onCancel={() => setNewAddressDialogOpen(false)}
                  isSubmitting={addAddressLoading}
                />
              </DialogContent>
            </Dialog>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label className="text-slate-400 text-xs">آدرس تحویل</Label>
                <Input
                  placeholder="آدرس کامل تحویل"
                  value={deliveryAddressText}
                  onChange={(e) => setDeliveryAddressText(e.target.value)}
                  className="mt-1.5 bg-slate-700/50 border-slate-600"
                />
              </div>
              <div>
                <Label className="text-slate-400 text-xs">نام تحویل‌گیرنده</Label>
                <Input placeholder="اختیاری" value={deliveryRecipientName} onChange={(e) => setDeliveryRecipientName(e.target.value)} className="mt-1.5 bg-slate-700/50 border-slate-600 h-10" />
              </div>
              <div>
                <Label className="text-slate-400 text-xs">تلفن تحویل</Label>
                <Input placeholder="۰۹۱۲۳۴۵۶۷۸۹" value={deliveryPhone} onChange={(e) => setDeliveryPhone(e.target.value)} className="mt-1.5 bg-slate-700/50 border-slate-600 h-10" />
              </div>
            </div>
          </div>
          )}

          {(newSaleOrderType === "dine_in" && !selectedTableId) || (newSaleOrderType === "delivery" && !deliveryLocationId) ? (
            <Card variant="glass" className="flex-1 min-h-[280px] flex flex-col items-center justify-center border-slate-700/50">
              <div className="flex flex-col items-center gap-5 text-center px-8">
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-slate-700/50 border border-slate-600/50">
                  <Table2 className="h-12 w-12 text-slate-500" />
                </div>
                <div>
                  <p className="text-slate-200 font-semibold text-lg">
                    {newSaleOrderType === "dine_in" ? "یک میز انتخاب کنید" : "مکان را انتخاب کنید"}
                  </p>
                  <p className="text-slate-500 text-sm mt-1">
                    {newSaleOrderType === "dine_in"
                      ? "برای فروش جدید از بالا میز مورد نظر را انتخاب کنید."
                      : "برای سفارش پیک مکان را از بلوک بالا انتخاب کنید و آدرس تحویل را پر کنید."}
                  </p>
                </div>
              </div>
            </Card>
          ) : (
            <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
              {/* Menu area – category tabs + search + item grid */}
              <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-slate-700/50 bg-slate-800/30 overflow-hidden shadow-elevation-4">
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
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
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
                <div className="flex-1 overflow-y-auto p-4 md:p-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
                    {filteredMenuItems.map((item: any) =>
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
                  {filteredMenuItems.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
                      <p className="font-medium">آیتمی یافت نشد</p>
                      <p className="text-sm mt-1">عبارت جستجو را تغییر دهید.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Cart sidebar – premium style */}
              <aside className="lg:w-[380px] xl:w-[420px] shrink-0 flex flex-col rounded-2xl border border-slate-700/50 bg-linear-to-b from-slate-800/90 to-slate-900/90 shadow-bronze-glow-lg overflow-hidden">
                <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-700/50">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-bronze-400" />
                    <span className="font-bold text-slate-100">سبد</span>
                    <Badge variant="bronze" size="sm" style="solid">{cart.reduce((s, l) => s + l.quantity, 0)}</Badge>
                  </div>
                  <span className="text-lg font-bold text-bronze-400 tabular-nums">
                    {newSaleTotalAfterDiscount.toLocaleString("fa-IR")}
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
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-lg" onClick={() => updateCartQty(i, -1)}>
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <span className="w-8 text-center text-sm font-semibold text-slate-200">{line.quantity}</span>
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-lg" onClick={() => updateCartQty(i, 1)}>
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          onClick={() => updateCartQty(i, -line.quantity)}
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
                  <div className="space-y-1.5">
                    <Label className="text-slate-400 text-xs">تخفیف (تومان)</Label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                      className="bg-slate-700/50 border-slate-600 focus:border-bronze-500/50 rounded-xl h-10"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-slate-400 text-xs">روش پرداخت</Label>
                      <Select value={paymentMethodId} onValueChange={setPaymentMethodId}>
                        <SelectTrigger className="bg-slate-700/50 border-slate-600 h-10 rounded-xl"><SelectValue placeholder="انتخاب" /></SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map((m: { id: string; name: string }) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-slate-400 text-xs">انعام</Label>
                      <Input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={tipAmount}
                        onChange={(e) => setTipAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                        className="bg-slate-700/50 border-slate-600 h-10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-slate-400 text-xs">روش انعام</Label>
                      <Select value={tipMethodId} onValueChange={setTipMethodId}>
                        <SelectTrigger className="bg-slate-700/50 border-slate-600 h-10 rounded-xl"><SelectValue placeholder="انتخاب" /></SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map((m: { id: string; name: string }) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-slate-400 text-xs">مبلغ دریافتی</Label>
                      <Input
                        type="text"
                        inputMode="numeric"
                        placeholder={String(newSaleTotalAfterDiscount)}
                        value={amountReceived}
                        onChange={(e) => setAmountReceived(e.target.value.replace(/[^0-9.]/g, ""))}
                        className="bg-slate-700/50 border-slate-600 h-10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-slate-400 text-xs">باقیمانده</Label>
                      <div className="h-10 rounded-xl border border-slate-600 bg-slate-700/30 px-3 flex items-center text-slate-100 font-medium tabular-nums">
                        {Math.max(0, (parseFloat(amountReceived) || 0) - newSaleTotalAfterDiscount).toLocaleString("fa-IR")} تومان
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full rounded-xl h-14 text-base font-bold"
                    disabled={
                      cart.length === 0 ||
                      createOrderAndPayMutation.isPending ||
                      (newSaleOrderType === "delivery" && (!deliveryLocationId || !deliveryAddressText.trim()))
                    }
                    onClick={() => createOrderAndPayMutation.mutate()}
                  >
                    <Banknote className="w-4 h-4 ml-2" />
                    {createOrderAndPayMutation.isPending ? "در حال ثبت..." : "ثبت سفارش و پرداخت"}
                  </Button>
                </div>
              </aside>
            </div>
          )}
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
