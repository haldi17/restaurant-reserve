"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import { ImageUpload } from "@/components/ui/image-upload"
import toast from "react-hot-toast"
import { Badge } from "@/components/ui/badge"
import { Plus, Trash2, Edit2, Calendar, Image as ImageIcon, Sparkles, CheckCircle2, Clock, MessageSquare } from "lucide-react"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { formatNumberWithSeparator, parseFormattedNumber } from "@/lib/utils/number-format"

interface ProgramItem {
  time: string
  title: string
  description: string
}

const emptyForm = {
  name: "",
  date: null as Date | null,
  heroTitle: "",
  heroSubtitle: "",
  description: "",
  imageUrl: "",
  ctaLabel: "رزرو میز برای این رویداد",
  ctaHref: "/reservation",
  programItems: [] as ProgramItem[],
  startingPrice: "",
  priceLabel: "تومان به ازای هر نفر",
  fullDetailsLink: "",
  isActive: true,
}

export default function AdminEventsPage() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState(emptyForm)
  const [promoteEvent, setPromoteEvent] = useState<{ id: string; name: string; date: string; ctaLabel?: string } | null>(null)
  const [promoteMessage, setPromoteMessage] = useState("")

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["admin", "events"],
    queryFn: async () => {
      const response = await axios.get("/api/events")
      return response.data.events || []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await axios.post("/api/events", data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "events"] })
      toast.success("رویداد ایجاد شد")
      setShowForm(false)
      setFormData(emptyForm)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ایجاد رویداد")
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await axios.patch(`/api/events/${id}`, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "events"] })
      toast.success("رویداد به‌روزرسانی شد")
      setShowForm(false)
      setEditingId(null)
      setFormData(emptyForm)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در بروزرسانی رویداد")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await axios.delete(`/api/events/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "events"] })
      toast.success("رویداد حذف شد")
    },
    onError: () => {
      toast.error("خطا در حذف رویداد")
    },
  })

  const promoteSmsMutation = useMutation({
    mutationFn: async ({ eventId, message }: { eventId: string; message?: string }) => {
      const res = await axios.post(`/api/admin/events/${eventId}/promote-sms`, { message: message || undefined })
      return res.data
    },
    onSuccess: (data) => {
      toast.success(`${data.sent} پیامک ارسال شد`)
      setPromoteEvent(null)
      setPromoteMessage("")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا در ارسال پیامک"),
  })

  const addProgramItem = () => {
    setFormData({
      ...formData,
      programItems: [...formData.programItems, { time: "", title: "", description: "" }],
    })
  }

  const removeProgramItem = (index: number) => {
    setFormData({
      ...formData,
      programItems: formData.programItems.filter((_, i) => i !== index),
    })
  }

  const updateProgramItem = (index: number, field: keyof ProgramItem, value: string) => {
    const updated = [...formData.programItems]
    updated[index] = { ...updated[index], [field]: value }
    setFormData({ ...formData, programItems: updated })
  }

  const handleEdit = (event: any) => {
    // Parse programItems if it's a string
    let programItems: ProgramItem[] = []
    if (event.programItems) {
      try {
        programItems = typeof event.programItems === "string" 
          ? JSON.parse(event.programItems) 
          : event.programItems
      } catch (e) {
        programItems = []
      }
    }

    setFormData({
      name: event.name || "",
      date: event.date ? new Date(event.date) : null,
      heroTitle: event.heroTitle || "",
      heroSubtitle: event.heroSubtitle || "",
      description: event.description || "",
      imageUrl: event.imageUrl || "",
      ctaLabel: event.ctaLabel || "رزرو میز برای این رویداد",
      ctaHref: event.ctaHref || "/reservation",
      programItems: programItems,
      startingPrice: event.startingPrice ? String(event.startingPrice) : "",
      priceLabel: event.priceLabel || "تومان به ازای هر نفر",
      fullDetailsLink: event.fullDetailsLink || "",
      isActive: event.isActive ?? true,
    })
    setEditingId(event.id)
    setShowForm(true)
    // Scroll to form
    setTimeout(() => {
      document.getElementById("event-form")?.scrollIntoView({ behavior: "smooth", block: "start" })
    }, 100)
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingId(null)
    setFormData(emptyForm)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.date) {
      toast.error("لطفا تاریخ رویداد را انتخاب کنید")
      return
    }

    const submitData = {
      ...formData,
      date: formData.date.toISOString(),
      startingPrice: formData.startingPrice ? Number(parseFormattedNumber(formData.startingPrice)) : null,
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: submitData })
    } else {
      createMutation.mutate(submitData)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری رویدادها...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">رویدادها</h1>
          <p className="body-large text-slate-400">رویدادهای ویژه را تعریف کنید تا در صفحه اصلی نمایش داده شود</p>
        </div>
        <Button 
          onClick={() => {
            if (showForm) {
              handleCancel()
            } else {
              setShowForm(true)
              setEditingId(null)
              setFormData(emptyForm)
            }
          }} 
          size="lg"
        >
          {showForm ? "بستن" : "رویداد جدید"}
        </Button>
      </div>

      {showForm && (
        <Card id="event-form" variant="glass" className="glass-premium mb-10">
          <CardHeader>
            <CardTitle className="h3-persian text-gradient-bronze">
              {editingId ? "ویرایش رویداد" : "تعریف رویداد جدید"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid grid-cols-1 gap-6 md:grid-cols-2" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label className="label text-slate-300">نام رویداد</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="شب جَزِ لوکس"
                />
              </div>
              <div className="space-y-2">
                <PersianDatePicker
                  label="تاریخ رویداد"
                  value={formData.date}
                  onChange={(date) => setFormData({ ...formData, date })}
                  placeholder="تاریخ رویداد را انتخاب کنید"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="label text-slate-300">تیتر اصلی (Hero Title)</label>
                <Input
                  value={formData.heroTitle}
                  onChange={(e) => setFormData({ ...formData, heroTitle: e.target.value })}
                  placeholder="شب‌های طلایی در کاوو لانژ"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="label text-slate-300">زیرتیتر</label>
                <Input
                  value={formData.heroSubtitle}
                  onChange={(e) => setFormData({ ...formData, heroSubtitle: e.target.value })}
                  placeholder="تجربه‌ای لوکس با اجرای زنده و منوی ویژه"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="label text-slate-300">توضیحات</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full rounded-xl border-2 border-slate-700 bg-dark-200 p-4 text-slate-100 placeholder:text-slate-500 focus:border-bronze-500 focus:outline-none focus:ring-4 focus:ring-bronze-500/20 transition-all duration-200"
                  rows={4}
                  placeholder="توضیحات کامل رویداد..."
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <ImageUpload
                  label="تصویر رویداد"
                  value={formData.imageUrl}
                  onChange={(url) => setFormData({ ...formData, imageUrl: url || "" })}
                  aspectRatio={0.8} // Flexible ratio that works for both mobile and desktop
                  recommendedWidth={1200}
                  recommendedHeight={1500}
                  maxSizeMB={5}
                  onUpload={async (file) => {
                    const formData = new FormData()
                    formData.append("file", file)
                    const response = await axios.post("/api/upload", formData, {
                      headers: { "Content-Type": "multipart/form-data" },
                    })
                    return response.data.url
                  }}
                />
              </div>
              <div className="space-y-2">
                <label className="label text-slate-300">متن دکمه</label>
                <Input
                  value={formData.ctaLabel}
                  onChange={(e) => setFormData({ ...formData, ctaLabel: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="label text-slate-300">لینک دکمه</label>
                <Input
                  value={formData.ctaHref}
                  onChange={(e) => setFormData({ ...formData, ctaHref: e.target.value })}
                  placeholder="/reservation"
                />
              </div>
              {/* Program Timeline */}
              <div className="md:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="label text-slate-300">برنامه شب (Timeline)</label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addProgramItem}
                    className="flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    افزودن آیتم
                  </Button>
                </div>
                <div className="space-y-3">
                  {formData.programItems.map((item, index) => (
                    <div key={index} className="glass-light rounded-xl border border-white/10 p-4 space-y-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-slate-400">آیتم {index + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeProgramItem(index)}
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <Input
                          placeholder="زمان (مثال: 19:00)"
                          value={item.time}
                          onChange={(e) => updateProgramItem(index, "time", e.target.value)}
                        />
                        <Input
                          placeholder="عنوان (مثال: نوشیدنی خوش‌آمدگویی)"
                          value={item.title}
                          onChange={(e) => updateProgramItem(index, "title", e.target.value)}
                        />
                        <Input
                          placeholder="توضیحات (مثال: کوکتل‌های امضا)"
                          value={item.description}
                          onChange={(e) => updateProgramItem(index, "description", e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                  {formData.programItems.length === 0 && (
                    <div className="text-center py-8 text-slate-500 text-sm border-2 border-dashed border-slate-700 rounded-xl">
                      هنوز آیتمی اضافه نشده است. برای افزودن برنامه شب روی دکمه "افزودن آیتم" کلیک کنید.
                    </div>
                  )}
                </div>
              </div>

              {/* Pricing */}
              <div className="space-y-2">
                <label className="label text-slate-300">قیمت شروع (تومان)</label>
                <Input
                  type="text"
                  value={formatNumberWithSeparator(formData.startingPrice)}
                  onChange={(e) => {
                    const cleaned = parseFormattedNumber(e.target.value)
                    setFormData({ ...formData, startingPrice: cleaned })
                  }}
                  onBlur={(e) => {
                    const cleaned = parseFormattedNumber(e.target.value)
                    if (cleaned) {
                      setFormData({ ...formData, startingPrice: cleaned })
                    }
                  }}
                  placeholder="500,000"
                />
              </div>
              <div className="space-y-2">
                <label className="label text-slate-300">برچسب قیمت</label>
                <Input
                  value={formData.priceLabel}
                  onChange={(e) => setFormData({ ...formData, priceLabel: e.target.value })}
                  placeholder="تومان به ازای هر نفر"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="label text-slate-300">لینک جزئیات کامل (اختیاری)</label>
                <Input
                  value={formData.fullDetailsLink}
                  onChange={(e) => setFormData({ ...formData, fullDetailsLink: e.target.value })}
                  placeholder="/events/detail"
                />
              </div>

              <div className="flex items-center gap-3 md:col-span-2">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-600 bg-dark-200"
                />
                <span className="text-slate-300">فعال و نمایش در صفحه اصلی</span>
              </div>
              <div className="md:col-span-2 flex gap-3">
                <Button 
                  type="button" 
                  variant="outline" 
                  size="lg" 
                  className="flex-1" 
                  onClick={handleCancel}
                >
                  انصراف
                </Button>
                <Button 
                  type="submit" 
                  size="lg" 
                  className="flex-1" 
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  {editingId ? "ذخیره تغییرات" : "ایجاد رویداد"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6">
        {events.map((event: any) => {
          // Parse program items
          let programItems: ProgramItem[] = []
          if (event.programItems) {
            try {
              programItems = typeof event.programItems === "string" 
                ? JSON.parse(event.programItems) 
                : event.programItems
            } catch (e) {
              programItems = []
            }
          }

          return (
            <Card key={event.id} variant="glass" className="glass-premium hover:border-bronze-500/30 transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex flex-col gap-6">
                  {/* Header Section */}
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <h3 className="h2-persian text-gradient-bronze">{event.heroTitle || event.name}</h3>
                            {event.isActive && (
                              <Badge variant="bronze" size="sm" className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                نمایش فعال
                              </Badge>
                            )}
                          </div>
                          {event.heroSubtitle && (
                            <p className="body-large text-slate-300 mb-2">{event.heroSubtitle}</p>
                          )}
                          {event.description && (
                            <p className="body text-slate-400 line-clamp-2">{event.description}</p>
                          )}
                        </div>
                      </div>

                      {/* Event Details Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-700/50">
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="w-4 h-4 text-bronze-400 flex-shrink-0" />
                          <span className="text-slate-400">تاریخ:</span>
                          <span className="text-slate-200 font-medium">
                            {new Date(event.date).toLocaleDateString("fa-IR")}
                          </span>
                        </div>
                        {event.startingPrice && (
                          <div className="flex items-center gap-2 text-sm">
                            <Sparkles className="w-4 h-4 text-bronze-400 flex-shrink-0" />
                            <span className="text-slate-400">قیمت:</span>
                            <span className="text-slate-200 font-medium">
                              {Number(event.startingPrice).toLocaleString("fa-IR")} تومان
                            </span>
                          </div>
                        )}
                        {programItems.length > 0 && (
                          <div className="flex items-center gap-2 text-sm">
                            <Clock className="w-4 h-4 text-blue-400 flex-shrink-0" />
                            <span className="text-slate-400">برنامه:</span>
                            <span className="text-slate-200 font-medium">{programItems.length} آیتم</span>
                          </div>
                        )}
                        {event.imageUrl && (
                          <div className="flex items-center gap-2 text-sm">
                            <ImageIcon className="w-4 h-4 text-bronze-400 flex-shrink-0" />
                            <span className="text-slate-400">تصویر:</span>
                            <span className="text-slate-200 font-medium">آپلود شده</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Event Image Preview */}
                    {event.imageUrl && (
                      <div className="md:w-32 md:h-32 w-full h-48 rounded-xl overflow-hidden border-2 border-slate-700/50 flex-shrink-0">
                        <img
                          src={event.imageUrl}
                          alt={event.heroTitle || event.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-700/50">
                    <button
                      onClick={() => handleEdit(event)}
                      className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl font-medium text-sm transition-all duration-300 bg-gradient-to-br from-bronze-500/10 to-bronze-500/5 border-2 border-bronze-500/30 text-bronze-300 hover:bg-bronze-500/20 hover:border-bronze-400 hover:text-bronze-200 hover:shadow-bronze-glow hover:scale-105 active:scale-100 focus:outline-none focus:ring-2 focus:ring-bronze-500/50"
                    >
                      <Edit2 className="w-4 h-4" />
                      <span>ویرایش</span>
                    </button>
                    <button
                      onClick={() => {
                        const dateStr = format(new Date(event.date), "EEEE، d MMMM yyyy", { locale: faIR })
                        const defaultMsg = `${event.name}\nتاریخ: ${dateStr}\n${event.ctaLabel || "رزرو میز برای این رویداد"}\nکاوو لانژ`
                        setPromoteMessage(defaultMsg)
                        setPromoteEvent({ id: event.id, name: event.name, date: event.date, ctaLabel: event.ctaLabel })
                      }}
                      className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl font-medium text-sm transition-all duration-300 bg-gradient-to-br from-green-500/10 to-green-500/5 border-2 border-green-500/30 text-green-300 hover:bg-green-500/20 hover:border-green-400 hover:text-green-200 hover:scale-105 active:scale-100 focus:outline-none focus:ring-2 focus:ring-green-500/50"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>ارسال پیامک تبلیغاتی</span>
                    </button>
                    {!event.isActive && (
                      <button
                        onClick={() => updateMutation.mutate({ id: event.id, data: { isActive: true } })}
                        className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl font-medium text-sm transition-all duration-300 bg-gradient-to-br from-blue-500/20 to-blue-500/10 border-2 border-blue-500/40 text-blue-300 hover:bg-blue-500/30 hover:border-blue-400 hover:text-blue-200 hover:shadow-blue-premium hover:scale-105 active:scale-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>فعال‌سازی</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm("آیا از حذف این رویداد اطمینان دارید؟")) {
                          deleteMutation.mutate(event.id)
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl font-medium text-sm transition-all duration-300 bg-gradient-to-br from-red-500/10 to-red-500/5 border-2 border-red-500/30 text-red-400 hover:bg-red-500/20 hover:border-red-400 hover:text-red-300 hover:shadow-lg hover:shadow-red-500/20 hover:scale-105 active:scale-100 focus:outline-none focus:ring-2 focus:ring-red-500/50"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Dialog open={!!promoteEvent} onOpenChange={(open) => !open && setPromoteEvent(null)}>
        <DialogContent className="admin-panel bg-dark-100 border-slate-700 text-slate-100" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>ارسال پیامک تبلیغاتی برای رویداد</DialogTitle>
          </DialogHeader>
          {promoteEvent && (
            <div className="py-4">
              <Label className="text-slate-300">متن پیام (ارسال به همه مشتریان)</Label>
              <textarea
                value={promoteMessage}
                onChange={(e) => setPromoteMessage(e.target.value)}
                className="w-full min-h-[140px] mt-1 rounded-lg border border-slate-600 bg-dark-200 px-3 py-2 text-slate-100"
                rows={5}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPromoteEvent(null)}>انصراف</Button>
            <Button
              onClick={() => promoteEvent && promoteSmsMutation.mutate({ eventId: promoteEvent.id, message: promoteMessage })}
              disabled={!promoteEvent || promoteSmsMutation.isPending}
            >
              {promoteSmsMutation.isPending ? "در حال ارسال..." : "ارسال به همه مشتریان"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
