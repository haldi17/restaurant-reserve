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
import { MultiSelect } from "@/components/ui/multi-select"
import toast from "react-hot-toast"
import { Plus, Trash2, Edit2, MapPin } from "lucide-react"
import { Badge } from "@/components/ui/badge"

const queryKeyBase = ["admin", "couriers"] as const

type CourierItem = {
  id: string
  name: string
  phone: string | null
  isActive: boolean
  courierLocationAssignments?: Array<{ locationId: string; location: { id: string; name: string } }>
}

export default function AdminCouriersPage() {
  const queryClient = useQueryClient()
  const [filterLocationId, setFilterLocationId] = useState<string | undefined>(undefined)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: "", phone: "", isActive: true })
  const [addLocationIds, setAddLocationIds] = useState<string[]>([])

  const [assignLocationDialogOpen, setAssignLocationDialogOpen] = useState(false)
  const [assignCourierId, setAssignCourierId] = useState<string | null>(null)
  const [assignLocationIds, setAssignLocationIds] = useState<string[]>([])
  const [isAssigningLocation, setIsAssigningLocation] = useState(false)

  const { data: locationsData } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: async () => {
      const res = await axios.get("/api/locations?active=1")
      return res.data.locations ?? []
    },
  })

  const { data: couriersData, isLoading } = useQuery({
    queryKey: [...queryKeyBase, filterLocationId ?? "all"],
    queryFn: async () => {
      const params = filterLocationId ? { locationId: filterLocationId } : {}
      const res = await axios.get("/api/admin/couriers", { params })
      return res.data.couriers ?? []
    },
  })

  const createMutation = useMutation({
    mutationFn: async ({
      formData,
      locationIds,
    }: {
      formData: typeof form
      locationIds: string[]
    }) => {
      const res = await axios.post("/api/admin/couriers", {
        name: formData.name.trim(),
        phone: formData.phone.trim() || null,
        isActive: formData.isActive,
      })
      const courierId = res.data.courier?.id
      if (courierId && locationIds.length > 0) {
        for (const locationId of locationIds) {
          await axios.post("/api/admin/couriers/location-assignments", {
            courierId,
            locationId,
          })
        }
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyBase })
      setModalOpen(false)
      setForm({ name: "", phone: "", isActive: true })
      setAddLocationIds([])
      setEditingId(null)
      toast.success("پیک اضافه شد")
    },
    onError: (e: unknown) =>
      toast.error((e as { response?: { data?: { error?: string } } })?.response?.data?.error || "خطا"),
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof form }) => {
      const res = await axios.patch(`/api/admin/couriers/${id}`, {
        name: data.name.trim(),
        phone: data.phone.trim() || null,
        isActive: data.isActive,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyBase })
      setModalOpen(false)
      setForm({ name: "", phone: "", isActive: true })
      setEditingId(null)
      toast.success("پیک به‌روز شد")
    },
    onError: (e: unknown) =>
      toast.error((e as { response?: { data?: { error?: string } } })?.response?.data?.error || "خطا"),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => axios.delete(`/api/admin/couriers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyBase })
      toast.success("پیک حذف شد")
    },
    onError: (e: unknown) =>
      toast.error((e as { response?: { data?: { error?: string } } })?.response?.data?.error || "خطا"),
  })

  const couriers = (couriersData ?? []) as CourierItem[]
  const locations = locationsData ?? []

  const openCreate = () => {
    setEditingId(null)
    setForm({ name: "", phone: "", isActive: true })
    setAddLocationIds([])
    setModalOpen(true)
  }

  const openEdit = (c: CourierItem) => {
    setEditingId(c.id)
    setForm({ name: c.name, phone: c.phone ?? "", isActive: c.isActive })
    setModalOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: form })
    } else {
      createMutation.mutate({ formData: form, locationIds: addLocationIds })
    }
  }

  const populateCourierLocationAssignments = (courierId: string | null) => {
    if (!courierId || !couriersData) {
      setAssignLocationIds([])
      return
    }
    const courier = (couriersData as CourierItem[]).find((c) => c.id === courierId)
    setAssignLocationIds(
      courier?.courierLocationAssignments?.map((a) => a.locationId) ?? []
    )
  }

  const openAssignLocationDialog = (courierId?: string) => {
    setAssignCourierId(courierId ?? null)
    populateCourierLocationAssignments(courierId ?? null)
    setAssignLocationDialogOpen(true)
  }

  const handleAssignLocations = async () => {
    if (!assignCourierId) return
    setIsAssigningLocation(true)
    try {
      const courier = (couriersData as CourierItem[]).find((c) => c.id === assignCourierId)
      const currentIds = courier?.courierLocationAssignments?.map((a) => a.locationId) ?? []
      const toAdd = assignLocationIds.filter((id) => !currentIds.includes(id))
      const toRemove = currentIds.filter((id) => !assignLocationIds.includes(id))
      for (const locationId of toAdd) {
        await axios.post("/api/admin/couriers/location-assignments", {
          courierId: assignCourierId,
          locationId,
        })
      }
      for (const locationId of toRemove) {
        await axios.delete(
          `/api/admin/couriers/location-assignments?courierId=${assignCourierId}&locationId=${locationId}`
        )
      }
      queryClient.invalidateQueries({ queryKey: queryKeyBase })
      setAssignLocationDialogOpen(false)
      setAssignCourierId(null)
      setAssignLocationIds([])
      toast.success("اختصاص مکان‌ها به‌روزرسانی شد")
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { error?: string } } })?.response?.data?.error || "خطا")
    } finally {
      setIsAssigningLocation(false)
    }
  }

  const locationOptionsForAssign = locations.map((loc: { id: string; name: string }) => ({
    value: loc.id,
    label: loc.name,
  }))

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
          <h1 className="h1-persian text-gradient-bronze mb-2">پیک و غذا رسان</h1>
          <p className="body-large text-slate-400">مدیریت پیک‌ها به‌ازای هر مکان</p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          افزودن پیک
        </Button>
      </div>

      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Label className="text-slate-400">مکان</Label>
              <Select
                value={filterLocationId ?? "all"}
                onValueChange={(v) => setFilterLocationId(v === "all" ? undefined : v)}
              >
                <SelectTrigger className="w-[220px] bg-dark-200 border-slate-600">
                  <SelectValue placeholder="همه مکان‌ها" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه مکان‌ها</SelectItem>
                  {locations.map((loc: { id: string; name: string }) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => openAssignLocationDialog()}
            >
              <MapPin className="w-4 h-4" />
              اختصاص مکان به پیک
            </Button>
          </div>
          <CardTitle className="text-slate-100 mt-4">لیست پیک‌ها</CardTitle>
        </CardHeader>
        <CardContent>
          {couriers.length === 0 ? (
            <p className="text-slate-500 py-8 text-center">
              {filterLocationId ? "پیکی به این مکان اختصاص داده نشده." : "هنوز پیکی تعریف نشده."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">تلفن</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">مکان‌ها</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">وضعیت</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {couriers.map((c) => (
                    <tr key={c.id} className="border-b border-slate-800">
                      <td className="py-2 px-3 text-slate-200">{c.name}</td>
                      <td className="py-2 px-3 text-slate-300 font-mono">{c.phone || "—"}</td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(c.courierLocationAssignments ?? []).map((a) => (
                            <Badge key={a.locationId} variant="secondary" className="text-xs">
                              {a.location?.name ?? a.locationId}
                            </Badge>
                          ))}
                          {!(c.courierLocationAssignments?.length) && (
                            <span className="text-slate-500 text-sm">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        {c.isActive ? (
                          <Badge variant="secondary" className="bg-green-500/20 text-green-400">
                            فعال
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-slate-500/20 text-slate-400">
                            غیرفعال
                          </Badge>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openAssignLocationDialog(c.id)}
                            className="gap-1"
                          >
                            <MapPin className="w-4 h-4" />
                            مکان
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-400 hover:text-red-300"
                            onClick={() => {
                              if (confirm("حذف این پیک؟")) deleteMutation.mutate(c.id)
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
            <DialogTitle>{editingId ? "ویرایش پیک" : "افزودن پیک"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div>
              <Label>نام</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="mt-1 bg-dark-900 border-slate-600"
                placeholder="نام پیک"
              />
            </div>
            <div>
              <Label>تلفن (اختیاری)</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="mt-1 bg-dark-900 border-slate-600"
                placeholder="09..."
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>فعال</Label>
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, isActive: checked }))}
              />
            </div>
            {!editingId && (
              <div>
                <Label className="text-slate-300">اختصاص به مکان‌ها</Label>
                <MultiSelect
                  options={locationOptionsForAssign}
                  value={addLocationIds}
                  onChange={setAddLocationIds}
                  placeholder="انتخاب مکان‌ها"
                  className="mt-1 bg-dark-900 border-slate-600"
                />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                انصراف
              </Button>
              <Button
                type="submit"
                disabled={
                  createMutation.isPending || updateMutation.isPending || !form.name.trim()
                }
              >
                {editingId ? "ذخیره" : "افزودن"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={assignLocationDialogOpen} onOpenChange={setAssignLocationDialogOpen}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>اختصاص مکان به پیک</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {!assignCourierId ? (
              <div className="flex flex-wrap gap-2">
                {couriers.map((c) => (
                  <Button
                    key={c.id}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAssignCourierId(c.id)
                      populateCourierLocationAssignments(c.id)
                    }}
                  >
                    {c.name}
                  </Button>
                ))}
                {couriers.length === 0 && (
                  <p className="text-slate-500">پیکی وجود ندارد. ابتدا پیک اضافه کنید.</p>
                )}
              </div>
            ) : (
              <>
                <p className="text-slate-300 text-sm">
                  پیک: <strong>{couriers.find((c) => c.id === assignCourierId)?.name}</strong>
                </p>
                <div>
                  <Label className="text-slate-300">مکان‌ها</Label>
                  <MultiSelect
                    options={locationOptionsForAssign}
                    value={assignLocationIds}
                    onChange={setAssignLocationIds}
                    placeholder="انتخاب مکان‌ها"
                    className="mt-1 bg-dark-200 border-slate-600"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            {assignCourierId && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setAssignCourierId(null)
                    setAssignLocationIds([])
                  }}
                >
                  تغییر پیک
                </Button>
                <Button
                  type="button"
                  onClick={handleAssignLocations}
                  disabled={isAssigningLocation}
                >
                  {isAssigningLocation ? "در حال ذخیره..." : "ذخیره"}
                </Button>
              </>
            )}
            {!assignCourierId && (
              <Button type="button" variant="ghost" onClick={() => setAssignLocationDialogOpen(false)}>
                بستن
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
