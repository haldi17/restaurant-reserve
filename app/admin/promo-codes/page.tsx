"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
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
import { Plus, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import { formatNumberWithSeparator, parseFormattedNumber } from "@/lib/utils/number-format"

const emptyForm = {
  code: "",
  type: "percent" as "percent" | "fixed",
  value: 0,
  minOrderAmount: "" as string | number,
  validFrom: null as Date | null,
  validTo: null as Date | null,
  usageLimit: "",
  firstBookingOnly: false,
  isActive: true,
}

export default function AdminPromoCodesPage() {
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(emptyForm)

  const { data: promoCodesData, isLoading } = useQuery({
    queryKey: ["admin", "promo-codes"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/promo-codes")
      return res.data.promoCodes || []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: typeof emptyForm) => {
      const payload: Record<string, unknown> = {
        code: data.code.trim(),
        type: data.type,
        value: Number(data.value),
        firstBookingOnly: data.firstBookingOnly,
        isActive: data.isActive,
      }
      if (data.minOrderAmount !== "" && Number(data.minOrderAmount) >= 0) payload.minOrderAmount = Number(data.minOrderAmount)
      if (data.validFrom) payload.validFrom = data.validFrom.toISOString()
      if (data.validTo) payload.validTo = data.validTo.toISOString()
      if (data.usageLimit !== "" && Number(data.usageLimit) >= 0) payload.usageLimit = Number(data.usageLimit)
      const res = await axios.post("/api/admin/promo-codes", payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "promo-codes"] })
      setShowCreate(false)
      setForm(emptyForm)
      toast.success("کد تخفیف ایجاد شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در ایجاد"),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/promo-codes/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "promo-codes"] })
      toast.success("کد تخفیف حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در حذف"),
  })

  const promoCodes = promoCodesData ?? []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری کدهای تخفیف...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">کدهای تخفیف</h1>
          <p className="body-large text-slate-400">مدیریت کدهای تخفیف و پروموشن</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          افزودن کد تخفیف
        </Button>
      </div>

      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">لیست کدها</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="py-2 px-3 text-slate-400 font-medium">کد</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">نوع</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">مقدار</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">استفاده</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">اعتبار</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">وضعیت</th>
                  <th className="py-2 px-3 text-slate-400 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {promoCodes.map((p: any) => (
                  <tr key={p.id} className="border-b border-slate-800">
                    <td className="py-2 px-3 text-slate-200 font-mono">{p.code}</td>
                    <td className="py-2 px-3 text-slate-300">{p.type === "percent" ? "درصد" : "مبلغ ثابت"}</td>
                    <td className="py-2 px-3 text-slate-300">
                      {p.type === "percent" ? `${p.value}%` : p.value.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-slate-300">
                      {p.usedCount}
                      {p.usageLimit != null ? ` / ${p.usageLimit}` : ""}
                    </td>
                    <td className="py-2 px-3 text-slate-300 text-sm">
                      {p.validFrom || p.validTo
                        ? `${p.validFrom ? format(new Date(p.validFrom), "d MMM yyyy", { locale: faIR }) : "—"} تا ${p.validTo ? format(new Date(p.validTo), "d MMM yyyy", { locale: faIR }) : "—"}`
                        : "—"}
                    </td>
                    <td className="py-2 px-3">
                      <Badge variant={p.isActive ? "success" : "warning"} size="sm">
                        {p.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                    </td>
                    <td className="py-2 px-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-400 hover:text-red-300"
                        onClick={() => deleteMutation.mutate(p.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="admin-panel bg-dark-100 border-slate-700 text-slate-100" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>افزودن کد تخفیف</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div>
              <Label className="text-slate-300">کد</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="مثلاً WELCOME10"
                className="mt-1 bg-dark-200 border-slate-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-300">نوع</Label>
                <Select
                  value={form.type}
                  onValueChange={(v: "percent" | "fixed") => setForm((f) => ({ ...f, type: v }))}
                >
                  <SelectTrigger className="mt-1 bg-dark-200 border-slate-600">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">درصد</SelectItem>
                    <SelectItem value="fixed">مبلغ ثابت</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300">مقدار</Label>
                <Input
                  type="text"
                  value={formatNumberWithSeparator(form.value)}
                  onChange={(e) => {
                    const cleaned = parseFormattedNumber(e.target.value)
                    setForm((f) => ({ ...f, value: cleaned === "" ? 0 : Number(cleaned) || 0 }))
                  }}
                  placeholder="0"
                  className="mt-1 bg-dark-200 border-slate-600"
                />
              </div>
            </div>
            <div>
              <Label className="text-slate-300">حداقل مبلغ سفارش (اختیاری)</Label>
              <Input
                type="text"
                value={form.minOrderAmount === "" ? "" : formatNumberWithSeparator(form.minOrderAmount)}
                onChange={(e) => {
                  const cleaned = parseFormattedNumber(e.target.value)
                  setForm((f) => ({ ...f, minOrderAmount: cleaned === "" ? "" : Number(cleaned) }))
                }}
                placeholder="0"
                className="mt-1 bg-dark-200 border-slate-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <PersianDatePicker
                  label="اعتبار از (اختیاری)"
                  value={form.validFrom}
                  onChange={(date) => setForm((f) => ({ ...f, validFrom: date }))}
                  placeholder="تاریخ شروع اعتبار"
                  className="mt-1 bg-dark-200 border-slate-600"
                />
              </div>
              <div>
                <PersianDatePicker
                  label="اعتبار تا (اختیاری)"
                  value={form.validTo}
                  onChange={(date) => setForm((f) => ({ ...f, validTo: date }))}
                  placeholder="تاریخ پایان اعتبار"
                  className="mt-1 bg-dark-200 border-slate-600"
                />
              </div>
            </div>
            <div>
              <Label className="text-slate-300">حداکثر تعداد استفاده (اختیاری)</Label>
              <Input
                type="number"
                min={0}
                value={form.usageLimit}
                onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                placeholder="نامحدود"
                className="mt-1 bg-dark-200 border-slate-600"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="firstBookingOnly"
                checked={form.firstBookingOnly}
                onChange={(e) => setForm((f) => ({ ...f, firstBookingOnly: e.target.checked }))}
                className="rounded border-slate-600"
              />
              <Label htmlFor="firstBookingOnly" className="text-slate-300 cursor-pointer">
                فقط برای اولین رزرو
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => createMutation.mutate(form)}
              disabled={!form.code.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? "در حال ذخیره..." : "ذخیره"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
