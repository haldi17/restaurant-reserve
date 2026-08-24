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
import { Switch } from "@/components/ui/switch"
import toast from "react-hot-toast"
import { Plus, Trash2, Edit2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"

const queryKey = ["admin", "price-lists"] as const

export default function AdminPriceListsPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: "", isDefault: false, sortOrder: 0 })

  const { data: listsData, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await axios.get("/api/admin/price-lists")
      return res.data.priceLists ?? []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await axios.post("/api/admin/price-lists", {
        name: data.name.trim(),
        isDefault: data.isDefault,
        sortOrder: data.sortOrder,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setModalOpen(false)
      setForm({ name: "", isDefault: false, sortOrder: 0 })
      setEditingId(null)
      toast.success("لیست قیمت اضافه شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof form }) => {
      const res = await axios.patch(`/api/admin/price-lists/${id}`, {
        name: data.name.trim(),
        isDefault: data.isDefault,
        sortOrder: data.sortOrder,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setModalOpen(false)
      setForm({ name: "", isDefault: false, sortOrder: 0 })
      setEditingId(null)
      toast.success("لیست قیمت به‌روز شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => axios.delete(`/api/admin/price-lists/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success("لیست قیمت حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const lists = listsData ?? []

  const openCreate = () => {
    setEditingId(null)
    setForm({ name: "", isDefault: false, sortOrder: 0 })
    setModalOpen(true)
  }

  const openEdit = (list: { id: string; name: string; isDefault: boolean; sortOrder: number }) => {
    setEditingId(list.id)
    setForm({ name: list.name, isDefault: list.isDefault, sortOrder: list.sortOrder })
    setModalOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: form })
    } else {
      createMutation.mutate(form)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">لیست‌های قیمت فروش</h1>
          <p className="body-large text-slate-400">تعریف انواع قیمت (عمده، خرده و غیره) برای آیتم‌های منو</p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          افزودن لیست قیمت
        </Button>
      </div>

      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">لیست‌ها</CardTitle>
        </CardHeader>
        <CardContent>
          {lists.length === 0 ? (
            <p className="text-slate-500 py-8 text-center">هنوز لیست قیمتی تعریف نشده. با قیمت پایه آیتم‌ها کار می‌کنید.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">پیش‌فرض</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">ترتیب</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {lists.map((list: any) => (
                    <tr key={list.id} className="border-b border-slate-800">
                      <td className="py-2 px-3 text-slate-200">{list.name}</td>
                      <td className="py-2 px-3">
                        {list.isDefault ? <Badge variant="secondary" className="bg-bronze-500/20 text-bronze-400">پیش‌فرض</Badge> : "—"}
                      </td>
                      <td className="py-2 px-3 text-slate-300">{list.sortOrder}</td>
                      <td className="py-2 px-3">
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(list)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-400 hover:text-red-300"
                            onClick={() => {
                              if (confirm("حذف این لیست قیمت؟")) deleteMutation.mutate(list.id)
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>{editingId ? "ویرایش لیست قیمت" : "افزودن لیست قیمت"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div>
              <Label>نام (مثلاً قیمت عمده، خرده)</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="mt-1 bg-dark-900 border-slate-600"
                placeholder="قیمت خرده"
              />
            </div>
            <div>
              <Label>ترتیب نمایش</Label>
              <Input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: parseInt(e.target.value, 10) || 0 }))}
                className="mt-1 bg-dark-900 border-slate-600"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>پیش‌فرض (برای صندوق/کاربران)</Label>
              <Switch
                checked={form.isDefault}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, isDefault: checked }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                انصراف
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending || !form.name.trim()}>
                {editingId ? "ذخیره" : "افزودن"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
