"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import toast from "react-hot-toast"
import { ChefHat, Clock, Timer, Activity, Loader2, Save } from "lucide-react"

const DEFAULT_KDS_SETTINGS = {
  alertMinutes: 15,
  defaultPrepMinutes: 10,
  busynessFactor: 1.0,
}

function parseKds(settings: Record<string, unknown> | undefined) {
  const rawKds = settings?.kds_settings
  if (rawKds && typeof rawKds === "object" && "alertMinutes" in (rawKds as object)) {
    return {
      alertMinutes: Number((rawKds as any).alertMinutes) ?? DEFAULT_KDS_SETTINGS.alertMinutes,
      defaultPrepMinutes: Number((rawKds as any).defaultPrepMinutes) ?? DEFAULT_KDS_SETTINGS.defaultPrepMinutes,
      busynessFactor: Number((rawKds as any).busynessFactor) ?? DEFAULT_KDS_SETTINGS.busynessFactor,
    }
  }
  return { ...DEFAULT_KDS_SETTINGS }
}

export default function AdminKdsSettingsPage() {
  const queryClient = useQueryClient()
  const [formData, setFormData] = useState(DEFAULT_KDS_SETTINGS)

  const { data: settings, isLoading } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const response = await axios.get("/api/admin/settings")
      return (response.data.settings || {}) as Record<string, unknown>
    },
  })

  useEffect(() => {
    if (settings) setFormData(parseKds(settings))
  }, [settings])

  const updateMutation = useMutation({
    mutationFn: async (kds_settings: typeof DEFAULT_KDS_SETTINGS) => {
      const response = await axios.patch("/api/admin/settings", {
        settings: { kds_settings },
      })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "settings"] })
      queryClient.invalidateQueries({ queryKey: ["kitchen", "settings"] })
      toast.success("تنظیمات آشپزخانه با موفقیت ذخیره شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ذخیره تنظیمات")
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateMutation.mutate(formData)
  }

  if (isLoading) {
    return (
      <div className="w-full flex justify-center items-center min-h-[300px]">
        <div className="text-slate-400 animate-pulse">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-10 text-center">
        <div className="inline-flex justify-center items-center w-16 h-16 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/20 border-2 border-amber-500/30 mb-4">
          <ChefHat className="w-8 h-8 text-amber-400" />
        </div>
        <h1 className="h1-persian mb-2 bg-gradient-to-r from-amber-400 to-amber-300 bg-clip-text text-transparent">
          تنظیمات آشپزخانه (KDS)
        </h1>
        <p className="body-large text-slate-400">
          زمان پایه پخت، هشدار دیر شدن و ضریب شلوغی برای تخمین زمان آماده‌سازی
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="glass-premium border-2 border-slate-700/50 shadow-luxury overflow-hidden">
          <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-b border-slate-700/50">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl text-slate-100">
                پارامترهای KDS
              </CardTitle>
            </CardHeader>
          </div>
          <CardContent className="pt-8 space-y-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-2">
                <Timer className="w-5 h-5 text-amber-400" />
                <Label htmlFor="kds_alert_minutes" className="text-base font-semibold text-slate-200">
                  هشدار دیر شدن (دقیقه)
                </Label>
              </div>
              <Input
                id="kds_alert_minutes"
                type="number"
                min={1}
                max={120}
                value={formData.alertMinutes}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    alertMinutes: parseInt(e.target.value, 10) || 15,
                  }))
                }
                className="bg-slate-800/70 border-2 border-slate-700 text-slate-100 h-12"
              />
              <p className="text-sm text-slate-400">
                پس از این تعداد دقیقه از ثبت سفارش، تیکت در آشپزخانه به عنوان «دیر شده» نمایش داده می‌شود.
              </p>
            </div>
            <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-5 h-5 text-amber-400" />
                <Label htmlFor="kds_default_prep_minutes" className="text-base font-semibold text-slate-200">
                  زمان پایه پخت هر سفارش (دقیقه)
                </Label>
              </div>
              <Input
                id="kds_default_prep_minutes"
                type="number"
                min={1}
                max={60}
                value={formData.defaultPrepMinutes}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    defaultPrepMinutes: parseInt(e.target.value, 10) || 10,
                  }))
                }
                className="bg-slate-800/70 border-2 border-slate-700 text-slate-100 h-12"
              />
              <p className="text-sm text-slate-400">
                زمان تقریبی آماده‌سازی یک سفارش در شرایط عادی. برای تخمین «تقریبی آماده: X دقیقه» استفاده می‌شود.
              </p>
            </div>
            <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-5 h-5 text-amber-400" />
                <Label htmlFor="kds_busyness_factor" className="text-base font-semibold text-slate-200">
                  ضریب شلوغی آشپزخانه
                </Label>
              </div>
              <Input
                id="kds_busyness_factor"
                type="number"
                min={0.5}
                max={2}
                step={0.1}
                value={formData.busynessFactor}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    busynessFactor: parseFloat(e.target.value) || 1,
                  }))
                }
                className="bg-slate-800/70 border-2 border-slate-700 text-slate-100 h-12"
              />
              <p className="text-sm text-slate-400">
                ۱ = عادی؛ بیشتر از ۱ = شلوغ‌تر و زمان تخمینی بیشتر (مثلاً ۱٫۲ یعنی حدود ۲۰٪ زمان بیشتر).
              </p>
            </div>
          </CardContent>
          <div className="p-6 pt-0 flex justify-end">
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="bg-gradient-to-br from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white px-6 h-12"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  در حال ذخیره...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 ml-2" />
                  ذخیره تنظیمات
                </>
              )}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  )
}
