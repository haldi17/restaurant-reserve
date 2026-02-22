"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import toast from "react-hot-toast"
import { Plus, Trash2, Edit2 } from "lucide-react"

const queryKey = ["admin", "payment-methods"] as const
const gatewaysKey = ["admin", "payment-gateways"] as const

type PaymentMethodType = "cash" | "pos_card" | "online"
type PaymentMethodRow = {
  id: string
  name: string
  type: PaymentMethodType
  sortOrder: number
  isActive: boolean
  paymentGatewayId: string | null
  paymentGateway: { id: string; slug: string; name: string; isActive: boolean } | null
  enabledForReservation: boolean
  enabledForOrder: boolean
}

const typeLabels: Record<PaymentMethodType, string> = {
  cash: "نقد",
  pos_card: "کارتخوان",
  online: "آنلاین",
}

export default function AdminPaymentMethodsPage() {
  const queryClient = useQueryClient()
  const [modal, setModal] = useState<"add" | "edit" | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [type, setType] = useState<PaymentMethodType>("cash")
  const [paymentGatewayId, setPaymentGatewayId] = useState<string | null>(null)
  const [isActive, setIsActive] = useState(true)
  const [enabledForReservation, setEnabledForReservation] = useState(false)
  const [enabledForOrder, setEnabledForOrder] = useState(true)

  const { data: listData, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await axios.get("/api/admin/payment-methods")
      return res.data.paymentMethods ?? []
    },
  })

  const { data: gatewaysData } = useQuery({
    queryKey: gatewaysKey,
    queryFn: async () => {
      const res = await axios.get("/api/admin/payment-gateways")
      return res.data.gateways ?? []
    },
  })

  const methods: PaymentMethodRow[] = listData ?? []
  const gateways: { id: string; slug: string; name: string; isActive: boolean }[] = gatewaysData ?? []

  const createMutation = useMutation({
    mutationFn: async (payload: {
      name: string
      type: PaymentMethodType
      isActive: boolean
      paymentGatewayId: string | null
      enabledForReservation: boolean
      enabledForOrder: boolean
    }) => {
      const res = await axios.post("/api/admin/payment-methods", payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setModal(null)
      resetForm()
      toast.success("روش پرداخت اضافه شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در افزودن"),
  })

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: string
      name: string
      type: PaymentMethodType
      isActive: boolean
      paymentGatewayId: string | null
      enabledForReservation: boolean
      enabledForOrder: boolean
    }) => {
      const { id, ...rest } = payload
      const res = await axios.patch(`/api/admin/payment-methods/${id}`, rest)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setModal(null)
      setEditingId(null)
      resetForm()
      toast.success("روش پرداخت به‌روزرسانی شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در به‌روزرسانی"),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/payment-methods/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success("روش پرداخت حذف شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در حذف"),
  })

  function resetForm() {
    setName("")
    setType("cash")
    setPaymentGatewayId(null)
    setIsActive(true)
    setEnabledForReservation(false)
    setEnabledForOrder(true)
  }

  const openEdit = (m: PaymentMethodRow) => {
    setEditingId(m.id)
    setName(m.name)
    setType(m.type)
    setPaymentGatewayId(m.paymentGatewayId)
    setIsActive(m.isActive)
    setEnabledForReservation(m.enabledForReservation)
    setEnabledForOrder(m.enabledForOrder)
    setModal("edit")
  }

  const openAdd = () => {
    setEditingId(null)
    resetForm()
    setModal("add")
  }

  const submitPayload = () => ({
    name: name.trim(),
    type,
    isActive,
    paymentGatewayId: type === "online" ? paymentGatewayId : null,
    enabledForReservation,
    enabledForOrder,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">روش‌های پرداخت</h1>
        <p className="text-slate-400 mt-1">
          روش‌های پرداخت (نقد، کارتخوان، آنلاین) را تعریف کنید و برای هر روش مشخص کنید در رزرو و/یا سفارش (POS) فعال باشد.
        </p>
      </div>

      <Card className="border-slate-700/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-slate-100">لیست روش‌های پرداخت</CardTitle>
          <Button size="sm" onClick={openAdd} className="gap-2">
            <Plus className="w-4 h-4" />
            افزودن روش پرداخت
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-slate-400 py-4">در حال بارگذاری...</p>
          ) : methods.length === 0 ? (
            <p className="text-slate-400 py-4">هنوز روش پرداختی تعریف نشده. از دکمه بالا یکی اضافه کنید.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">نوع</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">رزرو</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">سفارش (POS)</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">فعال</th>
                    <th className="py-2 px-3 text-slate-400 font-medium w-24">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {methods.map((m) => (
                    <tr key={m.id} className="border-b border-slate-700/50">
                      <td className="py-2 px-3 text-slate-200">{m.name}</td>
                      <td className="py-2 px-3 text-slate-300">{typeLabels[m.type]}</td>
                      <td className="py-2 px-3">
                        <Switch checked={m.enabledForReservation} disabled />
                      </td>
                      <td className="py-2 px-3">
                        <Switch checked={m.enabledForOrder} disabled />
                      </td>
                      <td className="py-2 px-3">
                        <Switch
                          checked={m.isActive}
                          onCheckedChange={(checked) => {
                            updateMutation.mutate({
                              id: m.id,
                              name: m.name,
                              type: m.type,
                              isActive: checked,
                              paymentGatewayId: m.paymentGatewayId,
                              enabledForReservation: m.enabledForReservation,
                              enabledForOrder: m.enabledForOrder,
                            })
                          }}
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(m)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-400 hover:text-red-300"
                            onClick={() => {
                              if (confirm(`حذف روش پرداخت «${m.name}»؟`)) deleteMutation.mutate(m.id)
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={modal !== null} onOpenChange={(open) => { if (!open) { setModal(null); setEditingId(null); resetForm() } }}>
        <DialogContent className="bg-dark-800 border-slate-700 admin-dialog">
          <DialogHeader>
            <DialogTitle>{modal === "edit" ? "ویرایش روش پرداخت" : "افزودن روش پرداخت"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-slate-300">نام</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً نقد، کارتخوان، پرداخت آنلاین سامان"
                className="mt-1 bg-dark-900 border-slate-600"
              />
            </div>
            <div>
              <Label className="text-slate-300">نوع</Label>
              <Select value={type} onValueChange={(v) => { setType(v as PaymentMethodType); if (v !== "online") setPaymentGatewayId(null) }}>
                <SelectTrigger className="mt-1 bg-dark-900 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">{typeLabels.cash}</SelectItem>
                  <SelectItem value="pos_card">{typeLabels.pos_card}</SelectItem>
                  <SelectItem value="online">{typeLabels.online}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {type === "online" && (
              <div>
                <Label className="text-slate-300">درگاه پرداخت</Label>
                <Select value={paymentGatewayId ?? ""} onValueChange={(v) => setPaymentGatewayId(v || null)}>
                  <SelectTrigger className="mt-1 bg-dark-900 border-slate-600">
                    <SelectValue placeholder="درگاه را انتخاب کنید" />
                  </SelectTrigger>
                  <SelectContent>
                    {gateways.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                    {gateways.length === 0 && <SelectItem value="" disabled>درگاهی تعریف نشده</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Switch checked={enabledForReservation} onCheckedChange={setEnabledForReservation} />
              <Label className="text-slate-300">فعال برای رزرو</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={enabledForOrder} onCheckedChange={setEnabledForOrder} />
              <Label className="text-slate-300">فعال برای سفارش (POS)</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <Label className="text-slate-300">فعال (در لیست نمایش داده شود)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setModal(null); setEditingId(null); resetForm() }}>انصراف</Button>
            <Button
              onClick={() => {
                if (!name.trim()) return toast.error("نام را وارد کنید")
                if (type === "online" && !paymentGatewayId) return toast.error("برای روش آنلاین انتخاب درگاه الزامی است")
                const payload = submitPayload()
                if (modal === "edit" && editingId)
                  updateMutation.mutate({ id: editingId, ...payload })
                else
                  createMutation.mutate(payload)
              }}
              disabled={!name.trim() || (type === "online" && !paymentGatewayId)}
            >
              {modal === "edit" ? "ذخیره" : "افزودن"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
