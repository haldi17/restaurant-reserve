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
import toast from "react-hot-toast"
import { Plus, Trash2, Edit2 } from "lucide-react"

const queryKeyStations = ["admin", "kitchen-stations"] as const
const queryKeyBadges = ["admin", "badges"] as const

export default function AdminSettingsMenuPage() {
  const queryClient = useQueryClient()
  const [stationModal, setStationModal] = useState<"add" | "edit" | null>(null)
  const [editingStationId, setEditingStationId] = useState<string | null>(null)
  const [stationName, setStationName] = useState("")
  const [badgeModal, setBadgeModal] = useState<"add" | "edit" | null>(null)
  const [editingBadgeId, setEditingBadgeId] = useState<string | null>(null)
  const [badgeName, setBadgeName] = useState("")

  const { data: stationsData, isLoading: loadingStations } = useQuery({
    queryKey: queryKeyStations,
    queryFn: async () => {
      const res = await axios.get("/api/admin/kitchen-stations")
      return res.data.kitchenStations ?? []
    },
  })
  const { data: badgesData, isLoading: loadingBadges } = useQuery({
    queryKey: queryKeyBadges,
    queryFn: async () => {
      const res = await axios.get("/api/admin/badges")
      return res.data.badges ?? []
    },
  })

  const stations = stationsData ?? []
  const badges = badgesData ?? []

  const createStationMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await axios.post("/api/admin/kitchen-stations", { name: name.trim() })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyStations })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      setStationModal(null)
      setStationName("")
      toast.success("ایستگاه اضافه شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در افزودن ایستگاه"),
  })
  const updateStationMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const res = await axios.patch(`/api/admin/kitchen-stations/${id}`, { name: name.trim() })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyStations })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      setStationModal(null)
      setEditingStationId(null)
      setStationName("")
      toast.success("ایستگاه به‌روزرسانی شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در به‌روزرسانی ایستگاه"),
  })
  const deleteStationMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/kitchen-stations/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyStations })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      toast.success("ایستگاه حذف شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در حذف ایستگاه"),
  })

  const createBadgeMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await axios.post("/api/admin/badges", { name: name.trim() })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyBadges })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      setBadgeModal(null)
      setBadgeName("")
      toast.success("برچسب اضافه شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در افزودن برچسب"),
  })
  const updateBadgeMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const res = await axios.patch(`/api/admin/badges/${id}`, { name: name.trim() })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyBadges })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      setBadgeModal(null)
      setEditingBadgeId(null)
      setBadgeName("")
      toast.success("برچسب به‌روزرسانی شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در به‌روزرسانی برچسب"),
  })
  const deleteBadgeMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/badges/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeyBadges })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      toast.success("برچسب حذف شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در حذف برچسب"),
  })

  const openEditStation = (s: { id: string; name: string }) => {
    setEditingStationId(s.id)
    setStationName(s.name)
    setStationModal("edit")
  }
  const openEditBadge = (b: { id: string; name: string }) => {
    setEditingBadgeId(b.id)
    setBadgeName(b.name)
    setBadgeModal("edit")
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1-persian text-gradient-bronze mb-2">تنظیمات منو</h1>
        <p className="body-large text-slate-400">ایستگاه‌های آشپزخانه (برای فیلتر KDS) و برچسب‌های آیتم منو را مدیریت کنید.</p>
      </div>

      {/* Kitchen stations */}
      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-slate-100">ایستگاه آشپزخانه (برای فیلتر KDS)</CardTitle>
          <Button size="sm" onClick={() => { setStationModal("add"); setStationName(""); setEditingStationId(null) }} className="gap-2">
            <Plus className="w-4 h-4" />
            افزودن ایستگاه
          </Button>
        </CardHeader>
        <CardContent>
          {loadingStations ? (
            <p className="text-slate-400 py-4">در حال بارگذاری...</p>
          ) : stations.length === 0 ? (
            <p className="text-slate-400 py-4">هنوز ایستگاهی تعریف نشده. از دکمه بالا یکی اضافه کنید.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                    <th className="py-2 px-3 text-slate-400 font-medium w-24">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {stations.map((s: { id: string; name: string }) => (
                    <tr key={s.id} className="border-b border-slate-700/50">
                      <td className="py-2 px-3 text-slate-200">{s.name}</td>
                      <td className="py-2 px-3">
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditStation(s)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-400 hover:text-red-300"
                            onClick={() => {
                              if (confirm(`حذف ایستگاه «${s.name}»؟`)) deleteStationMutation.mutate(s.id)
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

      {/* Badges */}
      <Card variant="outlined" className="border-slate-700/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-slate-100">برچسب‌های منو (بج)</CardTitle>
          <Button size="sm" onClick={() => { setBadgeModal("add"); setBadgeName(""); setEditingBadgeId(null) }} className="gap-2">
            <Plus className="w-4 h-4" />
            افزودن برچسب
          </Button>
        </CardHeader>
        <CardContent>
          {loadingBadges ? (
            <p className="text-slate-400 py-4">در حال بارگذاری...</p>
          ) : badges.length === 0 ? (
            <p className="text-slate-400 py-4">هنوز برچسبی تعریف نشده. از دکمه بالا یکی اضافه کنید.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                    <th className="py-2 px-3 text-slate-400 font-medium w-24">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {badges.map((b: { id: string; name: string }) => (
                    <tr key={b.id} className="border-b border-slate-700/50">
                      <td className="py-2 px-3 text-slate-200">{b.name}</td>
                      <td className="py-2 px-3">
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditBadge(b)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-400 hover:text-red-300"
                            onClick={() => {
                              if (confirm(`حذف برچسب «${b.name}»؟`)) deleteBadgeMutation.mutate(b.id)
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

      {/* Station add/edit dialog */}
      <Dialog open={stationModal !== null} onOpenChange={(open) => { if (!open) { setStationModal(null); setStationName(""); setEditingStationId(null) } }}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>{stationModal === "edit" ? "ویرایش ایستگاه" : "افزودن ایستگاه آشپزخانه"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-slate-300">نام ایستگاه</Label>
              <Input
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="مثلاً گریل، سالاد، نوشیدنی"
                className="mt-1 bg-dark-900 border-slate-600"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setStationModal(null); setStationName(""); setEditingStationId(null) }}>انصراف</Button>
            <Button
              onClick={() => {
                if (!stationName.trim()) return toast.error("نام ایستگاه را وارد کنید")
                if (stationModal === "edit" && editingStationId)
                  updateStationMutation.mutate({ id: editingStationId, name: stationName })
                else
                  createStationMutation.mutate(stationName)
              }}
              disabled={!stationName.trim()}
            >
              {stationModal === "edit" ? "ذخیره" : "افزودن"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Badge add/edit dialog */}
      <Dialog open={badgeModal !== null} onOpenChange={(open) => { if (!open) { setBadgeModal(null); setBadgeName(""); setEditingBadgeId(null) } }}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>{badgeModal === "edit" ? "ویرایش برچسب" : "افزودن برچسب"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-slate-300">نام برچسب</Label>
              <Input
                value={badgeName}
                onChange={(e) => setBadgeName(e.target.value)}
                placeholder="مثلاً پرفروش، جدید، ویژه"
                className="mt-1 bg-dark-900 border-slate-600"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setBadgeModal(null); setBadgeName(""); setEditingBadgeId(null) }}>انصراف</Button>
            <Button
              onClick={() => {
                if (!badgeName.trim()) return toast.error("نام برچسب را وارد کنید")
                if (badgeModal === "edit" && editingBadgeId)
                  updateBadgeMutation.mutate({ id: editingBadgeId, name: badgeName })
                else
                  createBadgeMutation.mutate(badgeName)
              }}
              disabled={!badgeName.trim()}
            >
              {badgeModal === "edit" ? "ذخیره" : "افزودن"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
