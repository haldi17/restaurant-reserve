"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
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
import { Badge } from "@/components/ui/badge"
import { Plus, Trash2, Edit2, Calendar, X } from "lucide-react"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

interface Holiday {
  date: string
  name: string
  type: "national" | "religious" | "cultural"
  isDayOff?: boolean
}

const emptyForm = {
  date: null as Date | null,
  name: "",
  type: "national" as "national" | "religious" | "cultural",
  isDayOff: true,
}

export default function AdminHolidaysPage() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState(emptyForm)

  const { data: holidays = [], isLoading } = useQuery({
    queryKey: ["admin", "holidays"],
    queryFn: async () => {
      const response = await axios.get("/api/admin/holidays")
      return response.data.holidays || []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: Holiday) => {
      const response = await axios.post("/api/admin/holidays", data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "holidays"] })
      queryClient.invalidateQueries({ queryKey: ["calendar-holidays"] })
      toast.success("تعطیل با موفقیت اضافه شد")
      setShowForm(false)
      setFormData(emptyForm)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در اضافه کردن تعطیل")
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Holiday }) => {
      const response = await axios.patch(`/api/admin/holidays/${id}`, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "holidays"] })
      queryClient.invalidateQueries({ queryKey: ["calendar-holidays"] })
      toast.success("تعطیل با موفقیت به‌روزرسانی شد")
      setShowForm(false)
      setEditingId(null)
      setFormData(emptyForm)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی تعطیل")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await axios.delete(`/api/admin/holidays/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "holidays"] })
      queryClient.invalidateQueries({ queryKey: ["calendar-holidays"] })
      toast.success("تعطیل با موفقیت حذف شد")
    },
    onError: () => {
      toast.error("خطا در حذف تعطیل")
    },
  })

  const handleEdit = (holiday: Holiday) => {
    // Parse date string (YYYY-MM-DD) to Date object
    const [year, month, day] = holiday.date.split("-").map(Number)
    const date = new Date(year, month - 1, day)
    
    setFormData({
      date,
      name: holiday.name,
      type: holiday.type,
      isDayOff: holiday.isDayOff !== undefined ? holiday.isDayOff : true,
    })
    setEditingId(`${holiday.date}|${holiday.name}`)
    setShowForm(true)
  }

  const handleDelete = (holiday: Holiday) => {
    if (confirm(`آیا از حذف "${holiday.name}" مطمئن هستید؟`)) {
      const id = `${holiday.date}|${holiday.name}`
      deleteMutation.mutate(encodeURIComponent(id))
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.date || !formData.name || !formData.type) {
      toast.error("لطفاً تمام فیلدها را پر کنید")
      return
    }

    // Convert Date to YYYY-MM-DD format
    const year = formData.date.getFullYear()
    const month = String(formData.date.getMonth() + 1).padStart(2, "0")
    const day = String(formData.date.getDate()).padStart(2, "0")
    const dateStr = `${year}-${month}-${day}`

    const holidayData: Holiday = {
      date: dateStr,
      name: formData.name.trim(),
      type: formData.type,
      isDayOff: formData.isDayOff,
    }

    if (editingId) {
      updateMutation.mutate({ id: encodeURIComponent(editingId), data: holidayData })
    } else {
      createMutation.mutate(holidayData)
    }
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingId(null)
    setFormData(emptyForm)
  }

  // Group holidays by year
  const holidaysByYear: Record<string, Holiday[]> = {}
  holidays.forEach((holiday: Holiday) => {
    const year = holiday.date.split("-")[0]
    if (!holidaysByYear[year]) {
      holidaysByYear[year] = []
    }
    holidaysByYear[year].push(holiday)
  })

  const typeLabels: Record<string, string> = {
    national: "ملی",
    religious: "مذهبی",
    cultural: "فرهنگی",
  }

  const typeColors: Record<string, string> = {
    national: "bg-blue-500/20 text-blue-400 border-blue-500/50",
    religious: "bg-purple-500/20 text-purple-400 border-purple-500/50",
    cultural: "bg-green-500/20 text-green-400 border-green-500/50",
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-8">
        <h1 className="h1-persian text-gradient-bronze mb-2">مدیریت تعطیلات</h1>
        <p className="body-large text-slate-400">افزودن، ویرایش و حذف تعطیلات رسمی و مناسبت‌ها</p>
      </div>

      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Badge style="subtle" variant="slate" className="text-slate-400">
            {holidays.length} تعطیل
          </Badge>
        </div>
        <Button
          onClick={() => {
            setShowForm(true)
            setEditingId(null)
            setFormData(emptyForm)
          }}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          افزودن تعطیل
        </Button>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => !open && handleCancel()}>
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>{editingId ? "ویرایش تعطیل" : "افزودن تعطیل جدید"}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSubmit(e)
            }}
            className="space-y-6"
          >
            <div className="space-y-2">
              <PersianDatePicker
                label="تاریخ تعطیل"
                value={formData.date}
                onChange={(date) => setFormData({ ...formData, date })}
                placeholder="تاریخ را انتخاب کنید"
              />
            </div>
            <div className="space-y-2">
              <label className="label text-slate-300">نام تعطیل</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="مثال: عید نوروز"
                required
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <label className="label text-slate-300">نوع تعطیل</label>
              <Select
                value={formData.type}
                onValueChange={(value: "national" | "religious" | "cultural") =>
                  setFormData({ ...formData, type: value })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="national">ملی</SelectItem>
                  <SelectItem value="religious">مذهبی</SelectItem>
                  <SelectItem value="cultural">فرهنگی</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-lg border border-slate-700 bg-dark-200/50">
              <input
                type="checkbox"
                id="isDayOff"
                checked={formData.isDayOff}
                onChange={(e) => setFormData({ ...formData, isDayOff: e.target.checked })}
                className="h-5 w-5 rounded border-slate-600 bg-dark-300 text-bronze-500 focus:ring-2 focus:ring-bronze-500/50 cursor-pointer"
              />
              <label htmlFor="isDayOff" className="text-sm text-slate-300 cursor-pointer flex-1">
                <span className="font-medium">روز تعطیل</span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  {formData.isDayOff 
                    ? "این روز یک تعطیل رسمی است (مشاغل تعطیل هستند)" 
                    : "این روز یک مناسبت مهم است (مشاغل باز هستند)"}
                </span>
              </label>
            </div>
          </form>
          <DialogFooter>
            <div className="flex items-center gap-3 w-full">
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "در حال ذخیره..."
                  : editingId
                  ? "ذخیره تغییرات"
                  : "افزودن تعطیل"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                className="flex-1"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                انصراف
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center text-slate-400">
            در حال بارگذاری...
          </CardContent>
        </Card>
      ) : holidays.length === 0 ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center text-slate-400">
            هنوز تعطیلی ثبت نشده است. برای افزودن تعطیل روی دکمه "افزودن تعطیل" کلیک کنید.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.keys(holidaysByYear)
            .sort((a, b) => b.localeCompare(a))
            .map((year) => (
              <Card key={year} variant="glass" className="glass-premium">
                <CardHeader>
                  <CardTitle className="h3-persian text-gradient-bronze">
                    تعطیلات سال {year}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-3">
                    {holidaysByYear[year].map((holiday: Holiday, index: number) => {
                      const [year, month, day] = holiday.date.split("-").map(Number)
                      const date = new Date(year, month - 1, day)
                      const dateStr = format(date, "d MMMM yyyy", { locale: faIR })

                      return (
                        <div
                          key={`${holiday.date}-${holiday.name}-${index}`}
                          className="flex items-center justify-between rounded-xl border border-slate-700 bg-dark-200/50 p-4 hover:bg-dark-200 hover:border-slate-600 transition-all duration-200"
                        >
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 text-slate-300">
                              <Calendar className="w-5 h-5 text-bronze-400" />
                              <span className="font-medium">{dateStr}</span>
                            </div>
                            <div className="h-6 w-px bg-slate-700" />
                            <span className="text-slate-100 font-medium">{holiday.name}</span>
                            <Badge
                              style="subtle"
                              className={typeColors[holiday.type]}
                            >
                              {typeLabels[holiday.type]}
                            </Badge>
                            {holiday.isDayOff === false && (
                              <Badge
                                style="subtle"
                                className="bg-orange-500/20 text-orange-400 border-orange-500/50"
                              >
                                مناسبت مهم
                              </Badge>
                            )}
                            {holiday.isDayOff !== false && (
                              <Badge
                                style="subtle"
                                className="bg-red-500/20 text-red-400 border-red-500/50"
                              >
                                تعطیل
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(holiday)}
                              className="text-bronze-400 hover:text-bronze-300 hover:bg-bronze-500/10"
                              title="ویرایش"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(holiday)}
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                              title="حذف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
        </div>
      )}
    </div>
  )
}
