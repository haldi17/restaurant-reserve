"use client"

import React, { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import toast from "react-hot-toast"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { MessageSquare, Tag, Search, Users } from "lucide-react"

export default function AdminClientsPage() {
  const queryClient = useQueryClient()
  const [sortBy, setSortBy] = useState("createdAt")
  const [sortOrder, setSortOrder] = useState("desc")
  const [search, setSearch] = useState("")
  const [searchDebounced, setSearchDebounced] = useState("")
  const [smsModal, setSmsModal] = useState(false)
  const [promoModal, setPromoModal] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [smsMessage, setSmsMessage] = useState("")
  const [promoCodeId, setPromoCodeId] = useState("")
  const [sendAllSms, setSendAllSms] = useState(false)
  const [sendAllPromo, setSendAllPromo] = useState(false)

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const { data: clientsData, isLoading: isLoadingClients } = useQuery({
    queryKey: ["admin", "clients", sortBy, sortOrder, searchDebounced],
    queryFn: async () => {
      const params = new URLSearchParams({ sortBy, sortOrder })
      if (searchDebounced) params.set("search", searchDebounced)
      const res = await axios.get(`/api/admin/clients?${params}`)
      return res.data.clients || []
    },
  })

  const { data: promoCodesData } = useQuery({
    queryKey: ["admin", "promo-codes"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/promo-codes")
      return res.data.promoCodes || []
    },
    enabled: promoModal,
  })

  const clients = clientsData ?? []
  const promoCodes = (promoCodesData ?? []).filter((p: any) => p.isActive)

  const sendSmsMutation = useMutation({
    mutationFn: async () => {
      const payload = sendAllSms
        ? { userIds: clients.map((c: any) => c.id), message: smsMessage }
        : { userIds: Array.from(selectedIds), message: smsMessage }
      const res = await axios.post("/api/admin/clients/send-sms", payload)
      return res.data
    },
    onSuccess: (data) => {
      toast.success(`${data.sent} پیامک ارسال شد`)
      setSmsModal(false)
      setSmsMessage("")
      setSelectedIds(new Set())
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در ارسال"),
  })

  const sendPromoMutation = useMutation({
    mutationFn: async () => {
      const payload = sendAllPromo
        ? { userIds: clients.map((c: any) => c.id), promoCodeId }
        : { userIds: Array.from(selectedIds), promoCodeId }
      const res = await axios.post("/api/admin/clients/send-promo", payload)
      return res.data
    },
    onSuccess: (data) => {
      toast.success(`${data.sent} پیامک با کد تخفیف ارسال شد`)
      setPromoModal(false)
      setPromoCodeId("")
      setSelectedIds(new Set())
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در ارسال"),
  })

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectAll = () => setSelectedIds(new Set(clients.map((c: any) => c.id)))
  const clearSelection = () => setSelectedIds(new Set())

  if (isLoadingClients) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری مشتریان...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">باشگاه مشتریان</h1>
          <p className="body-large text-slate-400">فیلتر و مدیریت مشتریان، ارسال پیامک و کد تخفیف</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setSendAllSms(true); setSmsModal(true); }} className="gap-2">
            <MessageSquare className="w-4 h-4" />
            ارسال پیامک به همه
          </Button>
          <Button variant="outline" onClick={() => { setSendAllPromo(true); setPromoModal(true); }} className="gap-2">
            <Tag className="w-4 h-4" />
            ارسال کد تخفیف به همه
          </Button>
        </div>
      </div>

      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو نام یا شماره..."
                className="bg-dark-200 border-slate-600"
              />
            </div>
            <div className="flex gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[160px] bg-dark-200 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="createdAt">تاریخ ثبت</SelectItem>
                  <SelectItem value="name">نام</SelectItem>
                  <SelectItem value="phone">شماره</SelectItem>
                  <SelectItem value="bookingCount">تعداد رزرو</SelectItem>
                  <SelectItem value="lastBookingDate">آخرین رزرو</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortOrder} onValueChange={(v) => setSortOrder(v)}>
                <SelectTrigger className="w-[100px] bg-dark-200 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">نزولی</SelectItem>
                  <SelectItem value="asc">صعودی</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Button size="sm" variant="outline" onClick={selectAll}>انتخاب همه</Button>
            <Button size="sm" variant="ghost" onClick={clearSelection}>پاک کردن انتخاب</Button>
            {selectedIds.size > 0 && (
              <>
                <Button size="sm" onClick={() => { setSendAllSms(false); setSmsModal(true); }}>
                  ارسال پیامک ({selectedIds.size})
                </Button>
                <Button size="sm" variant="secondary" onClick={() => { setSendAllPromo(false); setPromoModal(true); }}>
                  ارسال کد تخفیف ({selectedIds.size})
                </Button>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="py-2 px-3 text-slate-400 font-medium w-10"></th>
                  <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">شماره</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">تعداد رزرو</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">آخرین رزرو</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c: any) => (
                  <tr key={c.id} className="border-b border-slate-800">
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(c.id)}
                        onChange={() => toggleSelect(c.id)}
                        className="rounded border-slate-600"
                      />
                    </td>
                    <td className="py-2 px-3 text-slate-200">{c.name || "—"}</td>
                    <td className="py-2 px-3 text-slate-300 font-mono">{c.phone}</td>
                    <td className="py-2 px-3 text-slate-300">{c.reservationCount ?? c.bookingCount ?? 0}</td>
                    <td className="py-2 px-3 text-slate-300 text-sm">
                      {c.lastBookingDate ? format(new Date(c.lastBookingDate), "d MMM yyyy", { locale: faIR }) : "—"}
                    </td>
                    <td className="py-2 px-3">
                      <Link href={`/admin/reservations?userId=${c.id}`}>
                        <Button variant="ghost" size="sm">مشاهده رزروها</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={smsModal} onOpenChange={setSmsModal}>
        <DialogContent className="admin-panel bg-dark-100 border-slate-700 text-slate-100" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>{sendAllSms ? "ارسال پیامک به همه مشتریان" : "ارسال پیامک تبلیغاتی"}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="text-slate-300">متن پیام</Label>
            <textarea
              value={smsMessage}
              onChange={(e) => setSmsMessage(e.target.value)}
              placeholder="متن پیامک..."
              className="w-full min-h-[120px] mt-1 rounded-lg border border-slate-600 bg-dark-200 px-3 py-2 text-slate-100"
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSmsModal(false)}>انصراف</Button>
            <Button onClick={() => sendSmsMutation.mutate()} disabled={!smsMessage.trim() || sendSmsMutation.isPending}>
              {sendSmsMutation.isPending ? "در حال ارسال..." : "ارسال"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={promoModal} onOpenChange={setPromoModal}>
        <DialogContent className="admin-panel bg-dark-100 border-slate-700 text-slate-100" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>{sendAllPromo ? "ارسال کد تخفیف به همه" : "ارسال کد تخفیف"}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="text-slate-300">کد تخفیف</Label>
            <Select value={promoCodeId} onValueChange={setPromoCodeId}>
              <SelectTrigger className="mt-1 bg-dark-200 border-slate-600">
                <SelectValue placeholder="انتخاب کد" />
              </SelectTrigger>
              <SelectContent>
                {promoCodes.map((p: any) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} ({p.type === "percent" ? `${p.value}%` : p.value.toLocaleString()})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPromoModal(false)}>انصراف</Button>
            <Button onClick={() => sendPromoMutation.mutate()} disabled={!promoCodeId || sendPromoMutation.isPending}>
              {sendPromoMutation.isPending ? "در حال ارسال..." : "ارسال"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
