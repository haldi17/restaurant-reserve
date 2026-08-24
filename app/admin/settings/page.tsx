"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import toast from "react-hot-toast"
import {
  Settings,
  Save,
  Clock,
  Percent,
  FileText,
  Shield,
  AlertCircle,
  CheckCircle2,
  Info,
  Image as ImageIcon,
  Plus,
  Trash2,
  Loader2,
  MessageSquare,
  MapPin,
  List,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const SETTINGS_SECTIONS = [
  { id: "section-cancellation", label: "سیاست لغو رزرو", icon: Shield },
  { id: "section-gallery", label: "گالری صفحه اصلی", icon: ImageIcon },
  { id: "section-testimonials", label: "نظرات مهمانان", icon: MessageSquare },
  { id: "section-contact", label: "تماس با ما", icon: MapPin },
  { id: "section-preview", label: "پیش‌نمایش", icon: Info },
] as const

const DEFAULT_HOME_GALLERY = {
  enabled: true,
  title: "فضای کاوو لانژ",
  subtitle: "لحظاتی از تجربه‌های به یاد ماندنی",
  items: [
    { caption: "شب‌های شمع‌افروز", image: "" },
    { caption: "غذاخوری خصوصی", image: "" },
    { caption: "میز سرآشپز", image: "" },
    { caption: "فضای VIP", image: "" },
  ],
}

const DEFAULT_TESTIMONIALS = {
  enabled: true,
  title: "نظرات مهمانان",
  items: [
    {
      name: "سارا احمدی",
      role: "مهمان VIP",
      quote: "بهترین تجربه غذاخوری که تا به حال داشتم. هر جزئیات عالی بود.",
      rating: 5,
    },
    {
      name: "علی رضایی",
      role: "مشتری دائمی",
      quote: "فضای لوکس، غذاهای خارق‌العاده و سرویس بی‌نظیر.",
      rating: 5,
    },
    {
      name: "مریم کریمی",
      role: "منتقد غذا",
      quote: "کاوو لانژ تعریف جدیدی از تجربه رستوران ارائه می‌دهد.",
      rating: 5,
    },
  ],
}

const DEFAULT_CONTACT = {
  enabled: true,
  title: "تماس با ما",
  description: "ما منتظر میزبانی شما در فضایی لوکس و به یاد ماندنی هستیم",
  address: "تهران، خیابان ولیعصر، پلاک 123",
  phone: "021-12345678",
  workingHours: {
    weekdays: "یکشنبه تا پنج‌شنبه: 19:00 - 02:00",
    weekends: "جمعه و شنبه: 20:00 - 03:00",
  },
  instagramUrl: "https://instagram.com",
  instagramText: "اینستاگرام کاوو لانژ",
}

export default function AdminSettingsPage() {
  const queryClient = useQueryClient()
  const [uploadingItemIndex, setUploadingItemIndex] = useState<number | null>(null)
  const [formData, setFormData] = useState({
    cancellation_hours: 6,
    refund_percentage: 100,
    cancellation_policy: "لغو رزرو فقط تا 6 ساعت قبل از سانس امکان‌پذیر است.",
    auto_confirm_reservations: false, // Auto-confirm all reservations (skip pending status)
    home_gallery: DEFAULT_HOME_GALLERY as {
      enabled: boolean
      title: string
      subtitle: string
      items: { caption: string; image: string }[]
    },
    home_testimonials: DEFAULT_TESTIMONIALS as {
      enabled: boolean
      title: string
      items: { name: string; role: string; quote: string; rating: number }[]
    },
    home_contact: DEFAULT_CONTACT as {
      enabled: boolean
      title: string
      description: string
      address: string
      phone: string
      workingHours: { weekdays: string; weekends: string }
      instagramUrl: string
      instagramText: string
    },
  })

  const { data: settings, isLoading } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const response = await axios.get("/api/admin/settings")
      return response.data.settings || {}
    },
  })

  useEffect(() => {
    if (settings) {
      // Parse home_gallery
      const rawGallery = settings.home_gallery
      const homeGallery =
        rawGallery && typeof rawGallery === "object" && "title" in rawGallery && Array.isArray((rawGallery as any).items)
          ? {
              enabled: (rawGallery as any).enabled ?? DEFAULT_HOME_GALLERY.enabled,
              title: (rawGallery as any).title ?? DEFAULT_HOME_GALLERY.title,
              subtitle: (rawGallery as any).subtitle ?? DEFAULT_HOME_GALLERY.subtitle,
              items: ((rawGallery as any).items as { caption: string; image: string }[]).map((i) => ({
                caption: i?.caption ?? "",
                image: i?.image ?? "",
              })),
            }
          : DEFAULT_HOME_GALLERY

      // Parse home_testimonials
      const rawTestimonials = settings.home_testimonials
      const homeTestimonials =
        rawTestimonials && typeof rawTestimonials === "object" && Array.isArray((rawTestimonials as any).items)
          ? {
              enabled: (rawTestimonials as any).enabled ?? DEFAULT_TESTIMONIALS.enabled,
              title: (rawTestimonials as any).title ?? DEFAULT_TESTIMONIALS.title,
              items: ((rawTestimonials as any).items as { name: string; role: string; quote: string; rating: number }[]).map((i) => ({
                name: i?.name ?? "",
                role: i?.role ?? "",
                quote: i?.quote ?? "",
                rating: typeof i?.rating === "number" ? i.rating : 5,
              })),
            }
          : DEFAULT_TESTIMONIALS

      // Parse home_contact
      const rawContact = settings.home_contact
      const homeContact =
        rawContact && typeof rawContact === "object" && "title" in rawContact
          ? {
              enabled: (rawContact as any).enabled ?? DEFAULT_CONTACT.enabled,
              title: (rawContact as any).title ?? DEFAULT_CONTACT.title,
              description: (rawContact as any).description ?? DEFAULT_CONTACT.description,
              address: (rawContact as any).address ?? DEFAULT_CONTACT.address,
              phone: (rawContact as any).phone ?? DEFAULT_CONTACT.phone,
              workingHours: {
                weekdays: (rawContact as any).workingHours?.weekdays ?? DEFAULT_CONTACT.workingHours.weekdays,
                weekends: (rawContact as any).workingHours?.weekends ?? DEFAULT_CONTACT.workingHours.weekends,
              },
              instagramUrl: (rawContact as any).instagramUrl ?? DEFAULT_CONTACT.instagramUrl,
              instagramText: (rawContact as any).instagramText ?? DEFAULT_CONTACT.instagramText,
            }
          : DEFAULT_CONTACT

      setFormData({
        cancellation_hours: settings.cancellation_hours || 6,
        refund_percentage: settings.refund_percentage || 100,
        cancellation_policy:
          settings.cancellation_policy ||
          "لغو رزرو فقط تا 6 ساعت قبل از سانس امکان‌پذیر است.",
        auto_confirm_reservations: settings.auto_confirm_reservations ?? false,
        home_gallery: homeGallery,
        home_testimonials: homeTestimonials,
        home_contact: homeContact,
      })
    }
  }, [settings])

  const updateMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      const response = await axios.patch("/api/admin/settings", {
        settings: data,
      })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "settings"] })
      toast.success("تنظیمات با موفقیت به‌روزرسانی شد")
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.error || "خطا در به‌روزرسانی تنظیمات"
      )
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateMutation.mutate(formData)
  }

  const handleGalleryImageUpload = async (index: number, file: File) => {
    setUploadingItemIndex(index)
    try {
      const form = new FormData()
      form.append("file", file)
      const { data } = await axios.post<{ url: string }>("/api/upload", form)
      setFormData((prev) => ({
        ...prev,
        home_gallery: {
          ...prev.home_gallery,
          items: prev.home_gallery.items.map((item, i) =>
            i === index ? { ...item, image: data.url } : item
          ),
        },
      }))
      toast.success("تصویر آپلود شد")
    } catch (err: any) {
      toast.error(err.response?.data?.error || "خطا در آپلود تصویر")
    } finally {
      setUploadingItemIndex(null)
    }
  }

  const addGalleryItem = () => {
    setFormData((prev) => ({
      ...prev,
      home_gallery: {
        ...prev.home_gallery,
        items: [...prev.home_gallery.items, { caption: "", image: "" }],
      },
    }))
  }

  const removeGalleryItem = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      home_gallery: {
        ...prev.home_gallery,
        items: prev.home_gallery.items.filter((_, i) => i !== index),
      },
    }))
  }

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  if (isLoading) {
    return (
      <div className="w-full">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-slate-400 animate-pulse">در حال بارگذاری...</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-8 w-full">
        {/* Secondary vertical sidebar - settings sections */}
        <aside
          className="hidden xl:flex flex-col w-52 shrink-0 sticky top-8 self-start rounded-xl border border-white/10 bg-dark-200/80 backdrop-blur p-3"
          style={{ maxHeight: "calc(100vh - 6rem)" }}
        >
          <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10 mb-2">
            <List className="w-4 h-4 text-bronze-400" />
            <span className="text-sm font-semibold text-slate-200">بخش‌های تنظیمات</span>
          </div>
          <nav className="flex flex-col gap-0.5 overflow-y-auto">
            {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-right text-sm text-slate-400 hover:bg-white/5 hover:text-slate-200 transition-colors w-full"
              >
                <Icon className="w-4 h-4 shrink-0 text-slate-500" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="mb-12 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-bronze-500/20 to-blue-500/20 border-2 border-bronze-500/30 mb-6 shadow-bronze-glow">
            <Settings className="w-10 h-10 text-bronze-400" />
          </div>
          <h1 className="h1-persian mb-3 bg-gradient-to-r from-bronze-400 via-bronze-300 to-blue-400 bg-clip-text text-transparent">
            تنظیمات سیستم
          </h1>
          <p className="body-large text-slate-400">
            مدیریت تنظیمات کلی سیستم و سیاست‌های رزرو
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Cancellation Policy Card */}
          <Card id="section-cancellation" className="glass-premium border-2 border-slate-700/50 shadow-luxury overflow-hidden scroll-mt-8">
            <div className="bg-gradient-to-r from-bronze-500/10 via-bronze-500/5 to-transparent border-b border-slate-700/50">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-bronze-500/20 to-bronze-600/20 flex items-center justify-center border border-bronze-500/30">
                    <Shield className="w-6 h-6 text-bronze-400" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-2xl text-slate-100 mb-1">
                      سیاست لغو رزرو
                    </CardTitle>
                    <p className="text-sm text-slate-400">
                      تنظیمات مربوط به لغو و بازگشت وجه رزروها
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    فعال
                  </Badge>
                </div>
              </CardHeader>
            </div>

            <CardContent className="pt-8 space-y-8">
              {/* Cancellation Hours */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-5 h-5 text-bronze-400" />
                  <Label
                    htmlFor="cancellation_hours"
                    className="text-base font-semibold text-slate-200"
                  >
                    ساعات قبل از سانس
                  </Label>
                </div>
                <div className="relative">
                  <Input
                    id="cancellation_hours"
                    type="number"
                    min="0"
                    max="168"
                    value={formData.cancellation_hours}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        cancellation_hours: parseInt(e.target.value) || 0,
                      })
                    }
                    className="bg-slate-800/70 border-2 border-slate-700 text-slate-100 text-lg h-14 pr-12 focus:border-bronze-500 focus:ring-2 focus:ring-bronze-500/20"
                    placeholder="6"
                  />
                  <div className="absolute left-10 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">
                    ساعت
                  </div>
                </div>
                <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <Info className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-slate-300 leading-relaxed">
                    تعداد ساعات قبل از سانس که امکان لغو رزرو وجود دارد. کاربران
                    فقط می‌توانند رزرو خود را تا این مدت قبل از زمان رزرو لغو
                    کنند.
                  </p>
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />

              {/* Refund Percentage */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-2">
                  <Percent className="w-5 h-5 text-blue-400" />
                  <Label
                    htmlFor="refund_percentage"
                    className="text-base font-semibold text-slate-200"
                  >
                    درصد بازگشت وجه
                  </Label>
                </div>
                <div className="relative">
                  <Input
                    id="refund_percentage"
                    type="number"
                    min="0"
                    max="100"
                    value={formData.refund_percentage}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        refund_percentage: parseInt(e.target.value) || 0,
                      })
                    }
                    className="bg-slate-800/70 border-2 border-slate-700 text-slate-100 text-lg h-14 pr-12 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="100"
                  />
                  <div className="absolute left-10 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">
                    درصد
                  </div>
                </div>
                <div className="flex items-start gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                  <CheckCircle2 className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-slate-300 leading-relaxed">
                    درصد بازگشت وجه در صورت لغو به موقع. مقدار 100 به معنای
                    بازگشت کامل وجه و مقدار 0 به معنای عدم بازگشت وجه است.
                  </p>
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />

              {/* Auto-Confirm Reservations */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                    <Label
                      htmlFor="auto_confirm_reservations"
                      className="text-base font-semibold text-slate-200"
                    >
                      تایید خودکار رزروها
                    </Label>
                  </div>
                  <Switch
                    id="auto_confirm_reservations"
                    checked={formData.auto_confirm_reservations}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        auto_confirm_reservations: checked,
                      })
                    }
                  />
                </div>
                <div className="flex items-start gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                  <Info className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-slate-300 leading-relaxed">
                    با فعال‌سازی این گزینه، تمام رزروها (حتی رزروهای ایجاد شده توسط مشتریان) به صورت خودکار به وضعیت "تایید شده" تغییر می‌یابند و از وضعیت "در انتظار" عبور نمی‌کنند. همچنین رزروهای ایجاد شده توسط کارکنان همیشه به صورت خودکار تایید می‌شوند.
                  </p>
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />

              {/* Cancellation Policy Text */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-5 h-5 text-bronze-400" />
                  <Label
                    htmlFor="cancellation_policy"
                    className="text-base font-semibold text-slate-200"
                  >
                    متن سیاست لغو
                  </Label>
                </div>
                <Textarea
                  id="cancellation_policy"
                  value={formData.cancellation_policy}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      cancellation_policy: e.target.value,
                    })
                  }
                  className="bg-slate-800/70 border-2 border-slate-700 text-slate-100 min-h-[120px] text-base focus:border-bronze-500 focus:ring-2 focus:ring-bronze-500/20 resize-none"
                  placeholder="متن سیاست لغو رزرو..."
                />
                <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-800/50 border border-slate-700/50">
                  <AlertCircle className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-slate-400 leading-relaxed">
                    این متن به کاربران نمایش داده می‌شود تا از شرایط لغو رزرو
                    مطلع شوند. می‌توانید جزئیات بیشتری در مورد سیاست لغو اضافه
                    کنید.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Home Gallery Card - فضای کاوو لانژ */}
          <Card id="section-gallery" className="glass-premium border-2 border-slate-700/50 shadow-luxury overflow-hidden scroll-mt-8">
            <div className="bg-gradient-to-r from-bronze-500/10 via-bronze-500/5 to-transparent border-b border-slate-700/50">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-bronze-500/20 to-bronze-600/20 flex items-center justify-center border border-bronze-500/30">
                    <ImageIcon className="w-6 h-6 text-bronze-400" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-2xl text-slate-100 mb-1">
                      گالری صفحه اصلی (فضای کاوو لانژ)
                    </CardTitle>
                    <p className="text-sm text-slate-400">
                      عنوان، زیرعنوان و تصاویر بخش گالری در صفحه اول سایت
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={formData.home_gallery.enabled}
                      onCheckedChange={(checked) =>
                        setFormData((prev) => ({
                          ...prev,
                          home_gallery: { ...prev.home_gallery, enabled: checked },
                        }))
                      }
                    />
                    <span className="text-sm text-slate-300">
                      {formData.home_gallery.enabled ? "فعال" : "غیرفعال"}
                    </span>
                  </div>
                </div>
              </CardHeader>
            </div>
            <CardContent className="pt-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-200">عنوان بخش</Label>
                  <Input
                    value={formData.home_gallery.title}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_gallery: { ...prev.home_gallery, title: e.target.value },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="فضای کاوو لانژ"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-200">زیرعنوان</Label>
                  <Input
                    value={formData.home_gallery.subtitle}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_gallery: { ...prev.home_gallery, subtitle: e.target.value },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="لحظاتی از تجربه‌های به یاد ماندنی"
                  />
                </div>
              </div>
              <div className="space-y-4">
                <Label className="text-slate-200">تصاویر گالری</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {formData.home_gallery.items.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-slate-700/50 bg-slate-800/30 p-4 space-y-3"
                    >
                      <div className="aspect-square rounded-lg overflow-hidden bg-slate-800 border border-slate-700/50 relative">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.caption}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-500">
                            <ImageIcon className="w-10 h-10 mb-2" />
                            <span className="text-xs">بدون تصویر</span>
                          </div>
                        )}
                        {uploadingItemIndex === index && (
                          <div className="absolute inset-0 bg-dark-900/80 flex items-center justify-center">
                            <Loader2 className="w-8 h-8 text-bronze-400 animate-spin" />
                          </div>
                        )}
                        <label className="absolute bottom-2 left-2 right-2">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingItemIndex !== null}
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (file) handleGalleryImageUpload(index, file)
                              e.target.value = ""
                            }}
                          />
                          <span className="block text-center py-2 rounded bg-bronze-500/80 hover:bg-bronze-500 text-white text-xs cursor-pointer">
                            {item.image ? "تغییر تصویر" : "آپلود تصویر"}
                          </span>
                        </label>
                      </div>
                      <Input
                        value={item.caption}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            home_gallery: {
                              ...prev.home_gallery,
                              items: prev.home_gallery.items.map((it, i) =>
                                i === index ? { ...it, caption: e.target.value } : it
                              ),
                            },
                          }))
                        }
                        className="bg-slate-800/70 border-slate-700 text-slate-100 text-sm"
                        placeholder="عنوان تصویر"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        onClick={() => removeGalleryItem(index)}
                      >
                        <Trash2 className="w-4 h-4 ml-1" />
                        حذف
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="border-dashed border-slate-600 text-slate-400 hover:text-slate-200 hover:border-bronze-500/50"
                  onClick={addGalleryItem}
                >
                  <Plus className="w-4 h-4 ml-2" />
                  افزودن تصویر
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Home Testimonials Card - نظرات مهمانان */}
          <Card id="section-testimonials" className="glass-premium border-2 border-slate-700/50 shadow-luxury overflow-hidden scroll-mt-8">
            <div className="bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent border-b border-slate-700/50">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-600/20 flex items-center justify-center border border-blue-500/30">
                    <MessageSquare className="w-6 h-6 text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-2xl text-slate-100 mb-1">
                      نظرات مهمانان
                    </CardTitle>
                    <p className="text-sm text-slate-400">
                      مدیریت نظرات و رتبه‌بندی‌های نمایش داده شده در صفحه اول
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={formData.home_testimonials.enabled}
                      onCheckedChange={(checked) =>
                        setFormData((prev) => ({
                          ...prev,
                          home_testimonials: { ...prev.home_testimonials, enabled: checked },
                        }))
                      }
                    />
                    <span className="text-sm text-slate-300">
                      {formData.home_testimonials.enabled ? "فعال" : "غیرفعال"}
                    </span>
                  </div>
                </div>
              </CardHeader>
            </div>
            <CardContent className="pt-8 space-y-6">
              <div className="space-y-2">
                <Label className="text-slate-200">عنوان بخش</Label>
                <Input
                  value={formData.home_testimonials.title}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      home_testimonials: { ...prev.home_testimonials, title: e.target.value },
                    }))
                  }
                  className="bg-slate-800/70 border-slate-700 text-slate-100"
                  placeholder="نظرات مهمانان"
                />
              </div>
              <div className="space-y-4">
                <Label className="text-slate-200">نظرات</Label>
                <div className="space-y-4">
                  {formData.home_testimonials.items.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-slate-700/50 bg-slate-800/30 p-4 space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          value={item.name}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              home_testimonials: {
                                ...prev.home_testimonials,
                                items: prev.home_testimonials.items.map((it, i) =>
                                  i === index ? { ...it, name: e.target.value } : it
                                ),
                              },
                            }))
                          }
                          className="bg-slate-800/70 border-slate-700 text-slate-100"
                          placeholder="نام"
                        />
                        <Input
                          value={item.role}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              home_testimonials: {
                                ...prev.home_testimonials,
                                items: prev.home_testimonials.items.map((it, i) =>
                                  i === index ? { ...it, role: e.target.value } : it
                                ),
                              },
                            }))
                          }
                          className="bg-slate-800/70 border-slate-700 text-slate-100"
                          placeholder="نقش"
                        />
                      </div>
                      <Textarea
                        value={item.quote}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            home_testimonials: {
                              ...prev.home_testimonials,
                              items: prev.home_testimonials.items.map((it, i) =>
                                i === index ? { ...it, quote: e.target.value } : it
                              ),
                            },
                          }))
                        }
                        className="bg-slate-800/70 border-slate-700 text-slate-100 min-h-[80px]"
                        placeholder="نظر"
                      />
                      <div className="flex items-center gap-3">
                        <Label className="text-slate-300 text-sm">امتیاز:</Label>
                        <Select
                          value={String(item.rating)}
                          onValueChange={(v) =>
                            setFormData((prev) => ({
                              ...prev,
                              home_testimonials: {
                                ...prev.home_testimonials,
                                items: prev.home_testimonials.items.map((it, i) =>
                                  i === index ? { ...it, rating: parseInt(v, 10) } : it
                                ),
                              },
                            }))
                          }
                        >
                          <SelectTrigger className="w-[80px] h-9 bg-slate-800/70 border-slate-700 text-slate-100">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 5].map((r) => (
                              <SelectItem key={r} value={String(r)}>{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="mr-auto text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              home_testimonials: {
                                ...prev.home_testimonials,
                                items: prev.home_testimonials.items.filter((_, i) => i !== index),
                              },
                            }))
                          }
                        >
                          <Trash2 className="w-4 h-4 ml-1" />
                          حذف
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="border-dashed border-slate-600 text-slate-400 hover:text-slate-200 hover:border-blue-500/50"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      home_testimonials: {
                        ...prev.home_testimonials,
                        items: [
                          ...prev.home_testimonials.items,
                          { name: "", role: "", quote: "", rating: 5 },
                        ],
                      },
                    }))
                  }
                >
                  <Plus className="w-4 h-4 ml-2" />
                  افزودن نظر
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Home Contact Card - تماس با ما */}
          <Card id="section-contact" className="glass-premium border-2 border-slate-700/50 shadow-luxury overflow-hidden scroll-mt-8">
            <div className="bg-gradient-to-r from-green-500/10 via-green-500/5 to-transparent border-b border-slate-700/50">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500/20 to-green-600/20 flex items-center justify-center border border-green-500/30">
                    <MapPin className="w-6 h-6 text-green-400" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-2xl text-slate-100 mb-1">
                      تماس با ما
                    </CardTitle>
                    <p className="text-sm text-slate-400">
                      اطلاعات تماس و آدرس نمایش داده شده در صفحه اول
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={formData.home_contact.enabled}
                      onCheckedChange={(checked) =>
                        setFormData((prev) => ({
                          ...prev,
                          home_contact: { ...prev.home_contact, enabled: checked },
                        }))
                      }
                    />
                    <span className="text-sm text-slate-300">
                      {formData.home_contact.enabled ? "فعال" : "غیرفعال"}
                    </span>
                  </div>
                </div>
              </CardHeader>
            </div>
            <CardContent className="pt-8 space-y-6">
              <div className="space-y-2">
                <Label className="text-slate-200">عنوان بخش</Label>
                <Input
                  value={formData.home_contact.title}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      home_contact: { ...prev.home_contact, title: e.target.value },
                    }))
                  }
                  className="bg-slate-800/70 border-slate-700 text-slate-100"
                  placeholder="تماس با ما"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-200">توضیحات</Label>
                <Textarea
                  value={formData.home_contact.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      home_contact: { ...prev.home_contact, description: e.target.value },
                    }))
                  }
                  className="bg-slate-800/70 border-slate-700 text-slate-100 min-h-[80px]"
                  placeholder="ما منتظر میزبانی شما در فضایی لوکس و به یاد ماندنی هستیم"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-200">آدرس</Label>
                  <Input
                    value={formData.home_contact.address}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_contact: { ...prev.home_contact, address: e.target.value },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="تهران، خیابان ولیعصر، پلاک 123"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-200">تلفن</Label>
                  <Input
                    value={formData.home_contact.phone}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_contact: { ...prev.home_contact, phone: e.target.value },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="021-12345678"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-200">ساعات کاری (روزهای هفته)</Label>
                  <Input
                    value={formData.home_contact.workingHours.weekdays}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_contact: {
                          ...prev.home_contact,
                          workingHours: {
                            ...prev.home_contact.workingHours,
                            weekdays: e.target.value,
                          },
                        },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="یکشنبه تا پنج‌شنبه: 19:00 - 02:00"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-200">ساعات کاری (آخر هفته)</Label>
                  <Input
                    value={formData.home_contact.workingHours.weekends}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_contact: {
                          ...prev.home_contact,
                          workingHours: {
                            ...prev.home_contact.workingHours,
                            weekends: e.target.value,
                          },
                        },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="جمعه و شنبه: 20:00 - 03:00"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-200">لینک اینستاگرام</Label>
                  <Input
                    value={formData.home_contact.instagramUrl}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_contact: { ...prev.home_contact, instagramUrl: e.target.value },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="https://instagram.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-200">متن دکمه اینستاگرام</Label>
                  <Input
                    value={formData.home_contact.instagramText}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        home_contact: { ...prev.home_contact, instagramText: e.target.value },
                      }))
                    }
                    className="bg-slate-800/70 border-slate-700 text-slate-100"
                    placeholder="اینستاگرام کاوو لانژ"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Preview Card */}
          <Card id="section-preview" className="glass-premium border-2 border-blue-500/30 bg-gradient-to-br from-blue-500/5 to-transparent scroll-mt-8">
            <CardHeader className="border-b border-blue-500/20">
              <CardTitle className="flex items-center gap-2 text-xl text-slate-100">
                <Info className="w-5 h-5 text-blue-400" />
                پیش‌نمایش سیاست
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <p className="text-slate-300 leading-relaxed text-base">
                    {formData.cancellation_policy ||
                      "سیاست لغو تعریف نشده است"}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
                    <div className="text-xs text-slate-400 mb-1">
                      مهلت لغو
                    </div>
                    <div className="text-2xl font-bold text-bronze-400">
                      {formData.cancellation_hours}
                      <span className="text-base text-slate-400 mr-1">ساعت</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
                    <div className="text-xs text-slate-400 mb-1">
                      بازگشت وجه
                    </div>
                    <div className="text-2xl font-bold text-blue-400">
                      {formData.refund_percentage}
                      <span className="text-base text-slate-400 mr-1">%</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex justify-end gap-4 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (settings) {
                  // Reset gallery
                  const rawGallery = settings.home_gallery
                  const homeGallery =
                    rawGallery && typeof rawGallery === "object" && "title" in rawGallery && Array.isArray((rawGallery as any).items)
                      ? {
                          enabled: (rawGallery as any).enabled ?? DEFAULT_HOME_GALLERY.enabled,
                          title: (rawGallery as any).title ?? DEFAULT_HOME_GALLERY.title,
                          subtitle: (rawGallery as any).subtitle ?? DEFAULT_HOME_GALLERY.subtitle,
                          items: ((rawGallery as any).items as { caption: string; image: string }[]).map((i) => ({
                            caption: i?.caption ?? "",
                            image: i?.image ?? "",
                          })),
                        }
                      : DEFAULT_HOME_GALLERY

                  // Reset testimonials
                  const rawTestimonials = settings.home_testimonials
                  const homeTestimonials =
                    rawTestimonials && typeof rawTestimonials === "object" && Array.isArray((rawTestimonials as any).items)
                      ? {
                          enabled: (rawTestimonials as any).enabled ?? DEFAULT_TESTIMONIALS.enabled,
                          title: (rawTestimonials as any).title ?? DEFAULT_TESTIMONIALS.title,
                          items: ((rawTestimonials as any).items as { name: string; role: string; quote: string; rating: number }[]).map((i) => ({
                            name: i?.name ?? "",
                            role: i?.role ?? "",
                            quote: i?.quote ?? "",
                            rating: typeof i?.rating === "number" ? i.rating : 5,
                          })),
                        }
                      : DEFAULT_TESTIMONIALS

                  // Reset contact
                  const rawContact = settings.home_contact
                  const homeContact =
                    rawContact && typeof rawContact === "object" && "title" in rawContact
                      ? {
                          enabled: (rawContact as any).enabled ?? DEFAULT_CONTACT.enabled,
                          title: (rawContact as any).title ?? DEFAULT_CONTACT.title,
                          description: (rawContact as any).description ?? DEFAULT_CONTACT.description,
                          address: (rawContact as any).address ?? DEFAULT_CONTACT.address,
                          phone: (rawContact as any).phone ?? DEFAULT_CONTACT.phone,
                          workingHours: {
                            weekdays: (rawContact as any).workingHours?.weekdays ?? DEFAULT_CONTACT.workingHours.weekdays,
                            weekends: (rawContact as any).workingHours?.weekends ?? DEFAULT_CONTACT.workingHours.weekends,
                          },
                          instagramUrl: (rawContact as any).instagramUrl ?? DEFAULT_CONTACT.instagramUrl,
                          instagramText: (rawContact as any).instagramText ?? DEFAULT_CONTACT.instagramText,
                        }
                      : DEFAULT_CONTACT

                  setFormData({
                    cancellation_hours: settings.cancellation_hours || 6,
                    refund_percentage: settings.refund_percentage || 100,
                    cancellation_policy:
                      settings.cancellation_policy ||
                      "لغو رزرو فقط تا 6 ساعت قبل از سانس امکان‌پذیر است.",
                    home_gallery: homeGallery,
                    home_testimonials: homeTestimonials,
                    home_contact: homeContact,
                  })
                }
              }}
              className="px-6"
            >
              بازنشانی
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="bg-gradient-to-br from-bronze-500 to-bronze-600 hover:from-bronze-400 hover:to-bronze-500 text-white shadow-bronze-glow px-8 h-12 text-base"
            >
              <Save className="w-5 h-5 ml-2" />
              {updateMutation.isPending ? "در حال ذخیره..." : "ذخیره تنظیمات"}
            </Button>
          </div>
        </form>
        </div>
    </div>
  )
}
