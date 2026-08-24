"use client"

import React, { useState, useEffect, useRef } from "react"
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
import { MessageSquare, Tag, Search, User, Plus, MapPin } from "lucide-react"
import { CustomerForm, CustomerFormValues } from "@/components/admin/customers/CustomerForm"
import { CustomerAddressList } from "@/components/admin/customers/CustomerAddressList"
import { CustomerPhoneList } from "@/components/admin/customers/CustomerPhoneList"

const clientsKey = ["admin", "clients"] as const
const customersKey = ["admin", "customers"] as const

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
  const [profileClientId, setProfileClientId] = useState<string | null>(null)
  const [addCustomerModal, setAddCustomerModal] = useState(false)
  const profileCreateTriggeredRef = useRef<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const { data: clientsData, isLoading: isLoadingClients } = useQuery({
    queryKey: [...clientsKey, sortBy, sortOrder, searchDebounced],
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

  const { data: profileCustomerData, isLoading: isLoadingProfile, refetch: refetchProfile } = useQuery({
    queryKey: ["admin", "clients", profileClientId, "customer"],
    queryFn: async () => {
      const res = await axios.get(`/api/admin/clients/${profileClientId}/customer`)
      return res.data.customer as Record<string, unknown> | null
    },
    enabled: !!profileClientId,
  })

  const clients = clientsData ?? []
  const promoCodes = (promoCodesData ?? []).filter((p: { isActive?: boolean }) => p.isActive)
  const profileCustomer = profileCustomerData ?? null
  const profileClient = profileClientId ? clients.find((c: { id: string }) => c.id === profileClientId) : null

  const createProfileMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post(`/api/admin/clients/${profileClientId}/customer`)
      return res.data.customer
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "clients", profileClientId, "customer"] })
      refetchProfile()
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e?.response?.data?.error || "خطا"),
  })

  // When opening profile for a client, auto-create customer record if none (profile = client, not separate)
  useEffect(() => {
    if (!profileClientId) {
      profileCreateTriggeredRef.current = null
      return
    }
    if (profileCustomerData === undefined) return // still loading
    if (profileCustomerData !== null) return // already have customer
    if (profileCreateTriggeredRef.current === profileClientId) return // already triggered
    profileCreateTriggeredRef.current = profileClientId
    createProfileMutation.mutate()
  }, [profileClientId, profileCustomerData])

  const createCustomerMutation = useMutation({
    mutationFn: async (data: CustomerFormValues) => {
      const res = await axios.post("/api/admin/customers", {
        name: data.name || null,
        userId: data.userId || null,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customersKey })
      queryClient.invalidateQueries({ queryKey: clientsKey })
      setAddCustomerModal(false)
      toast.success("مشتری اضافه شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e?.response?.data?.error || "خطا"),
  })

  const sendSmsMutation = useMutation({
    mutationFn: async () => {
      const payload = sendAllSms
        ? { userIds: clients.map((c: { id: string }) => c.id), message: smsMessage }
        : { userIds: Array.from(selectedIds), message: smsMessage }
      const res = await axios.post("/api/admin/clients/send-sms", payload)
      return res.data
    },
    onSuccess: (data: { sent?: number }) => {
      toast.success(`${data.sent} پیامک ارسال شد`)
      setSmsModal(false)
      setSmsMessage("")
      setSelectedIds(new Set())
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e?.response?.data?.error || "خطا در ارسال"),
  })

  const sendPromoMutation = useMutation({
    mutationFn: async () => {
      const payload = sendAllPromo
        ? { userIds: clients.map((c: { id: string }) => c.id), promoCodeId }
        : { userIds: Array.from(selectedIds), promoCodeId }
      const res = await axios.post("/api/admin/clients/send-promo", payload)
      return res.data
    },
    onSuccess: (data: { sent?: number }) => {
      toast.success(`${data.sent} پیامک با کد تخفیف ارسال شد`)
      setPromoModal(false)
      setPromoCodeId("")
      setSelectedIds(new Set())
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e?.response?.data?.error || "خطا در ارسال"),
  })

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectAll = () => setSelectedIds(new Set(clients.map((c: { id: string }) => c.id)))
  const clearSelection = () => setSelectedIds(new Set())

  const userOptions = clients.map((c: { id: string; name: string | null; phone: string | null }) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
  }))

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
          <h1 className="h1-persian text-gradient-bronze mb-2">مشتریان</h1>
          <p className="body-large text-slate-400">
            فیلتر و مدیریت مشتریان، پروفایل و آدرس، ارسال پیامک و کد تخفیف
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setAddCustomerModal(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            افزودن مشتری
          </Button>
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
                {clients.map((c: {
                  id: string
                  name: string | null
                  phone: string | null
                  reservationCount?: number
                  bookingCount?: number
                  lastBookingDate?: string
                }) => (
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
                      <div className="flex flex-wrap gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setProfileClientId(c.id)} className="gap-1">
                          <MapPin className="w-4 h-4" />
                          پروفایل و آدرس
                        </Button>
                        <Link href={`/admin/reservations?userId=${c.id}`}>
                          <Button variant="ghost" size="sm" className="gap-1">
                            <User className="w-4 h-4" />
                            مشاهده رزروها
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Profile & addresses dialog for selected client */}
      <Dialog open={!!profileClientId} onOpenChange={(open) => !open && setProfileClientId(null)}>
        <DialogContent className="admin-panel max-w-2xl max-h-[90vh] overflow-y-auto bg-dark-100 border-slate-700 text-slate-100" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>
              {profileClient ? `${profileClient.name || profileClient.phone || "مشتری"} — پروفایل و آدرس` : "پروفایل مشتری"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-2">
            {isLoadingProfile || createProfileMutation.isPending ? (
              <div className="text-slate-400 py-4">در حال بارگذاری...</div>
            ) : profileCustomer ? (
              <>
                <CustomerAddressList
                  customerId={profileCustomer.id as string}
                  addresses={(profileCustomer.addresses as Array<Record<string, unknown>>) ?? []}
                  onRefresh={() => refetchProfile()}
                />
                <CustomerPhoneList
                  customerId={profileCustomer.id as string}
                  phones={(profileCustomer.phones as Array<Record<string, unknown>>) ?? []}
                  onRefresh={() => refetchProfile()}
                  primaryPhone={profileClient?.phone ?? undefined}
                />
              </>
            ) : (
              <div className="space-y-3 py-4">
                <p className="text-slate-400">پروفایل مشتری ایجاد نشد.</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => createProfileMutation.mutate()}
                >
                  تلاش مجدد
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add customer (standalone profile, optional link to user) */}
      <Dialog open={addCustomerModal} onOpenChange={setAddCustomerModal}>
        <DialogContent className="admin-panel bg-dark-100 border-slate-700 text-slate-100" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>افزودن مشتری (پروفایل و اتصال به کاربر)</DialogTitle>
          </DialogHeader>
          <CustomerForm
            initial={undefined}
            userOptions={userOptions}
            onSubmit={(values) => createCustomerMutation.mutate(values)}
            onCancel={() => setAddCustomerModal(false)}
            isSubmitting={createCustomerMutation.isPending}
          />
        </DialogContent>
      </Dialog>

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
                {promoCodes.map((p: { id: string; code: string; type: string; value: number }) => (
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
