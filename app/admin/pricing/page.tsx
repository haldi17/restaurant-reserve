"use client"

import { useState, useEffect, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import {
  Plus,
  Trash2,
  Edit2,
  Calendar,
  DollarSign,
  MapPin,
  Clock,
  X,
  Building2,
  Info,
  ArrowRight,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { generateLocationTimeSlots } from "@/lib/time-slots/generator"
import { formatNumberWithSeparator, parseFormattedNumber } from "@/lib/utils/number-format"

const dayNames = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
  "شنبه",
]

const dayNumbers = [0, 1, 2, 3, 4, 5, 6] // Sunday-Saturday

interface PricingRule {
  id: string
  sectionId: string
  dayOfWeek: number[]
  specificDate: string | null
  sans: string | null
  minReservePerPerson: number
  minOrderPerPerson: number
  isActive: boolean
  section?: {
    id: string
    name: string
    viewType: string
    location?: {
      id: string
      name: string
    }
  }
}

const emptyForm = {
  sectionId: "",
  applyTo: "daysOfWeek" as "daysOfWeek" | "specificDate" | "default",
  dayOfWeek: [] as number[],
  specificDate: null as Date | null,
  sans: null as string | null,
  minReservePerPerson: "",
  minOrderPerPerson: "",
  isActive: true,
}

const DEFAULT_TIME_SLOTS = ["20:00", "21:00", "22:00", "23:00", "00:00"]

export default function AdminPricingPage() {
  const queryClient = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedLocationId, setSelectedLocationId] = useState<string>("")
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null)
  const [formData, setFormData] = useState(emptyForm)

  const { data: locations = [], isLoading: isLoadingLocations } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations")
      return response.data.locations || []
    },
  })

  const { data: sections = [] } = useQuery({
    queryKey: ["admin", "sections", selectedLocationId],
    queryFn: async () => {
      if (!selectedLocationId) return []
      const response = await axios.get(
        `/api/sections?locationId=${selectedLocationId}`
      )
      return response.data.sections || []
    },
    enabled: !!selectedLocationId,
  })

  const { data: pricingRules = [], isLoading: isLoadingPricingRules } = useQuery({
    queryKey: ["admin", "pricing-rules", selectedLocationId],
    queryFn: async () => {
      if (!selectedLocationId) return []
      const response = await axios.get(
        `/api/pricing/rules?locationId=${selectedLocationId}`
      )
      return response.data.rules || []
    },
    enabled: !!selectedLocationId,
  })

  // Get selected location for generating time slots
  const selectedLocation = locations.find((loc: any) => loc.id === selectedLocationId)

  // Fetch available time slots with availability info (respects closures and disabled slots)
  const { data: timeSlotsWithAvailability, isLoading: isLoadingTimeSlots } = useQuery({
    queryKey: [
      "time-slots-with-availability",
      formData.sectionId,
      formData.specificDate?.toISOString(),
      selectedLocationId,
    ],
    queryFn: async () => {
      if (!formData.sectionId || !formData.specificDate) return []
      
      const response = await axios.get("/api/time-slots", {
        params: {
          date: formData.specificDate.toISOString(),
          sectionId: formData.sectionId,
          locationId: selectedLocationId,
        },
      })
      // API returns both timeSlots and timeSlotsWithAvailability
      // Use timeSlotsWithAvailability if available, otherwise fall back to timeSlots
      const slots = response.data.timeSlotsWithAvailability || response.data.timeSlots || []
      
      // If we got timeSlots array (strings), convert to TimeSlotInfo format
      if (slots.length > 0 && typeof slots[0] === 'string') {
        return slots.map((sans: string) => ({
          sans,
          isAvailable: true,
          isClosed: false,
        }))
      }
      
      return slots
    },
    enabled: !!formData.sectionId && !!formData.specificDate && !!selectedLocationId,
  })

  // Generate time slots from location opening hours for sans selection
  // Use API-fetched slots if available (for specific dates), otherwise generate from opening hours
  const availableTimeSlots = useMemo(() => {
    if (!selectedLocation?.openingHours || !formData.sectionId) return []
    
    // If specific date is selected, use API-fetched slots (which respect closures)
    if (formData.specificDate) {
      // If still loading, return empty to avoid showing wrong data
      if (isLoadingTimeSlots) return []
      
      // If API returned data (even if empty), use it - don't fall back to opening hours
      // Empty array means all slots are closed, which is correct
      if (timeSlotsWithAvailability !== undefined) {
        // Filter to only show available slots (not closed)
        return timeSlotsWithAvailability
          .filter((slot: any) => slot.isAvailable && !slot.isClosed)
          .map((slot: any) => slot.sans)
      }
    }
    
    // Otherwise generate default slots (for day-of-week rules, not specific dates)
    return generateLocationTimeSlots(
      selectedLocation.openingHours,
      selectedLocation.slotInterval || 60
    )
  }, [selectedLocation, formData.sectionId, formData.specificDate, timeSlotsWithAvailability, isLoadingTimeSlots])

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await axios.post("/api/pricing/rules", data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pricing-rules"] })
      toast.success("قاعده قیمت‌گذاری ایجاد شد")
      setShowModal(false)
      setEditingId(null)
      setFormData(emptyForm)
      setSelectedSectionId(null)
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.error || "خطا در ایجاد قاعده قیمت‌گذاری"
      )
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await axios.patch(`/api/pricing/rules/${id}`, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pricing-rules"] })
      toast.success("قاعده قیمت‌گذاری به‌روزرسانی شد")
      setShowModal(false)
      setEditingId(null)
      setFormData(emptyForm)
      setSelectedSectionId(null)
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.error || "خطا در به‌روزرسانی قاعده قیمت‌گذاری"
      )
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await axios.delete(`/api/pricing/rules/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pricing-rules"] })
      toast.success("قاعده قیمت‌گذاری حذف شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف قاعده قیمت‌گذاری")
    },
  })

  const handleAddRule = (sectionId: string, applyTo: "daysOfWeek" | "specificDate" | "default", presetDays?: number[]) => {
    setSelectedSectionId(sectionId)
    setFormData({
      ...emptyForm,
      sectionId,
      applyTo,
      dayOfWeek: presetDays || [],
    })
    setEditingId(null)
    setShowModal(true)
  }

  const handleEdit = (rule: PricingRule) => {
    setEditingId(rule.id)
    setSelectedSectionId(rule.sectionId)
    setFormData({
      sectionId: rule.sectionId,
      applyTo: rule.specificDate
        ? "specificDate"
        : rule.dayOfWeek?.length > 0
        ? "daysOfWeek"
        : "default",
      dayOfWeek: rule.dayOfWeek || [],
      specificDate: rule.specificDate ? new Date(rule.specificDate) : null,
      sans: rule.sans || null,
      minReservePerPerson: rule.minReservePerPerson.toString(),
      minOrderPerPerson: rule.minOrderPerPerson.toString(),
      isActive: rule.isActive,
    })
    setShowModal(true)
  }

  const handleDelete = (id: string) => {
    if (confirm("آیا از حذف این قاعده قیمت‌گذاری اطمینان دارید؟")) {
      deleteMutation.mutate(id)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.sectionId) {
      toast.error("لطفا بخش را انتخاب کنید")
      return
    }

    if (
      formData.applyTo === "daysOfWeek" &&
      formData.dayOfWeek.length === 0
    ) {
      toast.error("لطفا حداقل یک روز هفته را انتخاب کنید")
      return
    }

    if (formData.applyTo === "specificDate" && !formData.specificDate) {
      toast.error("لطفا تاریخ را انتخاب کنید")
      return
    }

    const submitData: any = {
      sectionId: formData.sectionId,
      minReservePerPerson: parseFloat(parseFormattedNumber(formData.minReservePerPerson)),
      minOrderPerPerson: parseFloat(parseFormattedNumber(formData.minOrderPerPerson)),
      isActive: formData.isActive,
      sans: formData.sans || null,
    }

    if (formData.applyTo === "specificDate") {
      submitData.specificDate = formData.specificDate?.toISOString()
      submitData.dayOfWeek = []
    } else if (formData.applyTo === "daysOfWeek") {
      submitData.dayOfWeek = formData.dayOfWeek
      submitData.specificDate = null
    } else {
      // Default
      submitData.dayOfWeek = []
      submitData.specificDate = null
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: submitData })
    } else {
      createMutation.mutate(submitData)
    }
  }

  const toggleDayOfWeek = (day: number) => {
    setFormData({
      ...formData,
      dayOfWeek: formData.dayOfWeek.includes(day)
        ? formData.dayOfWeek.filter((d) => d !== day)
        : [...formData.dayOfWeek, day],
    })
  }

  useEffect(() => {
    if (locations.length > 0 && !selectedLocationId) {
      setSelectedLocationId(locations[0].id)
    }
  }, [locations, selectedLocationId])

  // Group pricing rules by section
  const rulesBySection: Record<string, PricingRule[]> = {}
  pricingRules.forEach((rule: PricingRule) => {
    if (!rulesBySection[rule.sectionId]) {
      rulesBySection[rule.sectionId] = []
    }
    rulesBySection[rule.sectionId].push(rule)
  })

  // Helper to get rules by type
  const getRulesByType = (sectionId: string, type: "default" | "weekday" | "weekend" | "specific") => {
    const rules = rulesBySection[sectionId] || []
    if (type === "default") {
      return rules.filter(r => !r.specificDate && (!r.dayOfWeek || r.dayOfWeek.length === 0))
    }
    if (type === "weekday") {
      return rules.filter(r => !r.specificDate && r.dayOfWeek && r.dayOfWeek.length > 0 && r.dayOfWeek.every(d => [0,1,2,3,4].includes(d)))
    }
    if (type === "weekend") {
      return rules.filter(r => !r.specificDate && r.dayOfWeek && r.dayOfWeek.length > 0 && r.dayOfWeek.every(d => [5,6].includes(d)))
    }
    if (type === "specific") {
      return rules.filter(r => r.specificDate !== null)
    }
    return []
  }

  if (isLoadingLocations) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری مکان‌ها...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50">
      <div className="mb-8">
        <h1 className="h1-persian text-gradient-bronze mb-2">مدیریت تعرفه‌ها</h1>
        <p className="body-large text-slate-400">
          تعریف قواعد قیمت‌گذاری برای بخش‌های مختلف بر اساس روز هفته یا تاریخ خاص
        </p>
      </div>

      {/* Priority Visualization */}
      <Card variant="glass" className="glass-premium mb-6 border-2 border-bronze-500/30">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-bronze flex items-center justify-center">
              <Info className="w-5 h-5 text-dark-900" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-slate-100 mb-2">ترتیب اولویت قواعد قیمت‌گذاری</h3>
              <p className="text-sm text-slate-400 mb-4">
                قواعد به ترتیب زیر ارزیابی می‌شوند. قاعده با اولویت بالاتر، قاعده با اولویت پایین‌تر را لغو می‌کند.
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-500/20 border-2 border-purple-500/50">
                  <span className="text-lg font-bold text-purple-300">1</span>
                  <span className="text-sm font-medium text-purple-200">تاریخ‌های خاص</span>
                  <Badge variant="outline" className="text-xs border-purple-400/50 text-purple-300 bg-purple-500/10">
                    بالاترین اولویت
                  </Badge>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-500" />
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500/20 border-2 border-blue-500/50">
                  <span className="text-lg font-bold text-blue-300">2</span>
                  <span className="text-sm font-medium text-blue-200">روزهای هفته</span>
                  <Badge variant="outline" className="text-xs border-blue-400/50 text-blue-300 bg-blue-500/10">
                    اولویت متوسط
                  </Badge>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-500" />
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-500/20 border-2 border-slate-500/50">
                  <span className="text-lg font-bold text-slate-300">3</span>
                  <span className="text-sm font-medium text-slate-200">پیش‌فرض</span>
                  <Badge variant="outline" className="text-xs border-slate-400/50 text-slate-300 bg-slate-500/10">
                    پایین‌ترین اولویت
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Location Selector */}
      <Card variant="glass" className="glass-premium mb-6">
        <CardContent className="pt-6">
          <div className="space-y-2">
            <Label className="text-slate-300">انتخاب مکان</Label>
            <Select
              value={selectedLocationId}
              onValueChange={(value) => {
                setSelectedLocationId(value)
                setShowModal(false)
                setEditingId(null)
                setFormData(emptyForm)
                setSelectedSectionId(null)
              }}
            >
              <SelectTrigger className="bg-dark-200 border-slate-700">
                <SelectValue placeholder="انتخاب مکان" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc: any) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Sections with Pricing Rules */}
      {isLoadingPricingRules ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center text-slate-400">
            <div className="flex items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-bronze-500 border-t-transparent rounded-full animate-spin" />
              <span>در حال بارگذاری...</span>
            </div>
          </CardContent>
        </Card>
      ) : sections.length === 0 ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center text-slate-400">
            بخشی یافت نشد. ابتدا بخش‌ها را ایجاد کنید.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {sections.map((section: any) => {
            const sectionRules = rulesBySection[section.id] || []
            const defaultRule = getRulesByType(section.id, "default")[0]
            const weekdayRules = getRulesByType(section.id, "weekday")
            const weekendRules = getRulesByType(section.id, "weekend")
            const specificRules = getRulesByType(section.id, "specific")

            return (
              <Card key={section.id} variant="glass" className="glass-premium">
                <CardHeader className="border-b border-slate-700">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-bronze flex items-center justify-center">
                        <MapPin className="w-6 h-6 text-dark-900" />
                      </div>
                      <div>
                        <CardTitle className="h3-persian text-slate-100">
                          بخش {section.name}
                        </CardTitle>
                        <p className="text-sm text-slate-400 mt-1">{section.viewType}</p>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="space-y-6">
                    {/* Default Pricing */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="w-5 h-5 text-slate-400" />
                          <h4 className="text-lg font-semibold text-slate-200">قیمت پیش‌فرض</h4>
                          <Badge variant="outline" className="text-xs border-slate-500/50 text-slate-300 bg-slate-500/10">
                            اولویت 3
                          </Badge>
                          <Badge variant="outline" className="text-xs">همیشه اعمال می‌شود</Badge>
                        </div>
                        {!defaultRule && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAddRule(section.id, "default")}
                          >
                            <Plus className="w-4 h-4 ml-2" />
                            افزودن
                          </Button>
                        )}
                      </div>
                      {defaultRule ? (
                        <div className="bg-dark-200/50 rounded-xl border border-slate-700 p-4">
                          <div className="flex items-center justify-between">
                            <div className="space-y-2">
                              {defaultRule.sans && (
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="blue" style="subtle" size="sm">
                                    <Clock className="w-3 h-3 ml-1" />
                                    سانس: {defaultRule.sans}
                                  </Badge>
                                </div>
                              )}
                              <div className="flex items-center gap-4 text-slate-300">
                                <span>حداقل رزرو: <strong className="text-bronze-400">{defaultRule.minReservePerPerson.toLocaleString()}</strong> تومان</span>
                                <span>حداقل سفارش: <strong className="text-bronze-400">{defaultRule.minOrderPerPerson.toLocaleString()}</strong> تومان</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEdit(defaultRule)}
                                className="text-bronze-400 hover:text-bronze-300"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(defaultRule.id)}
                                className="text-red-400 hover:text-red-300"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-dark-200/30 rounded-xl border-2 border-dashed border-slate-700 p-6 text-center text-slate-500">
                          قیمت پیش‌فرض تعریف نشده است
                        </div>
                      )}
                    </div>

                    {/* Weekday Pricing */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-5 h-5 text-slate-400" />
                          <h4 className="text-lg font-semibold text-slate-200">قیمت روزهای هفته</h4>
                          <Badge variant="outline" className="text-xs border-blue-500/50 text-blue-300 bg-blue-500/10">
                            اولویت 2
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddRule(section.id, "daysOfWeek", [0, 1, 2, 3, 4])}
                        >
                          <Plus className="w-4 h-4 ml-2" />
                          افزودن قاعده
                        </Button>
                      </div>
                      {weekdayRules.length > 0 ? (
                        <div className="space-y-2">
                          {weekdayRules.map((rule) => (
                            <div
                              key={rule.id}
                              className="bg-dark-200/50 rounded-xl border border-slate-700 p-4"
                            >
                              <div className="flex items-center justify-between">
                                <div className="space-y-2 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {rule.dayOfWeek.map((day) => (
                                      <Badge key={day} variant="outline" className="text-xs">
                                        {dayNames[day]}
                                      </Badge>
                                    ))}
                                  </div>
                                  <div className="flex items-center gap-4 text-slate-300">
                                    <span>حداقل رزرو: <strong className="text-bronze-400">{rule.minReservePerPerson.toLocaleString()}</strong> تومان</span>
                                    <span>حداقل سفارش: <strong className="text-bronze-400">{rule.minOrderPerPerson.toLocaleString()}</strong> تومان</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleEdit(rule)}
                                    className="text-bronze-400 hover:text-bronze-300"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDelete(rule.id)}
                                    className="text-red-400 hover:text-red-300"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="bg-dark-200/30 rounded-xl border-2 border-dashed border-slate-700 p-4 text-center text-slate-500 text-sm">
                          قاعده‌ای برای روزهای هفته تعریف نشده است
                        </div>
                      )}
                    </div>

                    {/* Weekend Pricing */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-5 h-5 text-slate-400" />
                          <h4 className="text-lg font-semibold text-slate-200">قیمت آخر هفته</h4>
                          <Badge variant="outline" className="text-xs border-blue-500/50 text-blue-300 bg-blue-500/10">
                            اولویت 2
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddRule(section.id, "daysOfWeek", [5, 6])}
                        >
                          <Plus className="w-4 h-4 ml-2" />
                          افزودن قاعده
                        </Button>
                      </div>
                      {weekendRules.length > 0 ? (
                        <div className="space-y-2">
                          {weekendRules.map((rule) => (
                            <div
                              key={rule.id}
                              className="bg-dark-200/50 rounded-xl border border-slate-700 p-4"
                            >
                              <div className="flex items-center justify-between">
                                <div className="space-y-2 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {rule.dayOfWeek.map((day) => (
                                      <Badge key={day} variant="outline" className="text-xs">
                                        {dayNames[day]}
                                      </Badge>
                                    ))}
                                    {rule.sans && (
                                      <Badge variant="blue" style="subtle" size="sm">
                                        <Clock className="w-3 h-3 ml-1" />
                                        {rule.sans}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-4 text-slate-300">
                                    <span>حداقل رزرو: <strong className="text-bronze-400">{rule.minReservePerPerson.toLocaleString()}</strong> تومان</span>
                                    <span>حداقل سفارش: <strong className="text-bronze-400">{rule.minOrderPerPerson.toLocaleString()}</strong> تومان</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleEdit(rule)}
                                    className="text-bronze-400 hover:text-bronze-300"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDelete(rule.id)}
                                    className="text-red-400 hover:text-red-300"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="bg-dark-200/30 rounded-xl border-2 border-dashed border-slate-700 p-4 text-center text-slate-500 text-sm">
                          قاعده‌ای برای آخر هفته تعریف نشده است
                        </div>
                      )}
                    </div>

                    {/* Specific Dates Pricing */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-5 h-5 text-slate-400" />
                          <h4 className="text-lg font-semibold text-slate-200">قیمت تاریخ‌های خاص</h4>
                          <Badge variant="outline" className="text-xs border-purple-500/50 text-purple-300 bg-purple-500/10">
                            اولویت 1
                          </Badge>
                          <Badge variant="outline" className="text-xs">{specificRules.length} تاریخ</Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddRule(section.id, "specificDate")}
                        >
                          <Plus className="w-4 h-4 ml-2" />
                          افزودن تاریخ
                        </Button>
                      </div>
                      {specificRules.length > 0 ? (
                        <div className="space-y-2">
                          {specificRules
                            .sort((a, b) => {
                              if (!a.specificDate || !b.specificDate) return 0
                              return new Date(a.specificDate).getTime() - new Date(b.specificDate).getTime()
                            })
                            .map((rule) => {
                              const date = rule.specificDate ? new Date(rule.specificDate) : null
                              return (
                                <div
                                  key={rule.id}
                                  className="bg-dark-200/50 rounded-xl border border-slate-700 p-4"
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="space-y-2 flex-1">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <Badge variant="outline" className="text-xs bg-purple-500/20 text-purple-400 border-purple-500/50">
                                          {date ? format(date, "d MMMM yyyy", { locale: faIR }) : "تاریخ نامعتبر"}
                                        </Badge>
                                        {rule.sans && (
                                          <Badge variant="blue" style="subtle" size="sm">
                                            <Clock className="w-3 h-3 ml-1" />
                                            {rule.sans}
                                          </Badge>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-4 text-slate-300">
                                        <span>حداقل رزرو: <strong className="text-bronze-400">{rule.minReservePerPerson.toLocaleString()}</strong> تومان</span>
                                        <span>حداقل سفارش: <strong className="text-bronze-400">{rule.minOrderPerPerson.toLocaleString()}</strong> تومان</span>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleEdit(rule)}
                                        className="text-bronze-400 hover:text-bronze-300"
                                      >
                                        <Edit2 className="w-4 h-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDelete(rule.id)}
                                        className="text-red-400 hover:text-red-300"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                        </div>
                      ) : (
                        <div className="bg-dark-200/30 rounded-xl border-2 border-dashed border-slate-700 p-4 text-center text-slate-500 text-sm">
                          تاریخ خاصی تعریف نشده است
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={showModal} onOpenChange={(open) => {
        if (!open) {
          setShowModal(false)
          setEditingId(null)
          setFormData(emptyForm)
          setSelectedSectionId(null)
        }
      }}>
        <DialogContent className="admin-panel max-w-2xl" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle className="h3-persian text-gradient-bronze">
              {editingId ? "ویرایش قاعده قیمت‌گذاری" : "افزودن قاعده قیمت‌گذاری"}
            </DialogTitle>
          </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSubmit(e)
          }}
          className="space-y-6"
        >
          {/* Section Selection */}
          <div className="space-y-2">
            <Label className="text-slate-300">بخش *</Label>
            <Select
              value={formData.sectionId || undefined}
              onValueChange={(value) =>
                setFormData({ ...formData, sectionId: value })
              }
              required
            >
              <SelectTrigger className="bg-dark-200 border-slate-700">
                <SelectValue placeholder="انتخاب بخش" />
              </SelectTrigger>
              <SelectContent>
                {sections.map((sec: any) => (
                  <SelectItem key={sec.id} value={sec.id}>
                    {sec.name}{sec.viewType ? ` - ${sec.viewType}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Apply To */}
          <div className="space-y-4">
            <Label className="text-slate-300">نوع قاعده *</Label>
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl border-2 border-slate-700 hover:border-bronze-500/50 transition-colors">
                <input
                  type="radio"
                  name="applyTo"
                  value="daysOfWeek"
                  checked={formData.applyTo === "daysOfWeek"}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      applyTo: "daysOfWeek",
                      specificDate: null,
                    })
                  }
                  className="w-4 h-4 text-bronze-500"
                />
                <div className="flex-1">
                  <span className="text-slate-200 font-medium">روزهای هفته</span>
                  <p className="text-xs text-slate-400 mt-1">قاعده برای روزهای مشخص هفته اعمال می‌شود</p>
                </div>
              </label>
              {formData.applyTo === "daysOfWeek" && (
                <div className="mr-6 space-y-3">
                  <Label className="text-slate-400 text-sm">انتخاب روزها:</Label>
                  <div className="flex flex-wrap gap-2">
                    {dayNames.map((day, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => toggleDayOfWeek(index)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          formData.dayOfWeek.includes(index)
                            ? "bg-gradient-bronze text-dark-900 shadow-bronze-glow"
                            : "bg-dark-200 border-2 border-slate-700 text-slate-300 hover:border-bronze-500/50"
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl border-2 border-slate-700 hover:border-bronze-500/50 transition-colors">
                <input
                  type="radio"
                  name="applyTo"
                  value="specificDate"
                  checked={formData.applyTo === "specificDate"}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      applyTo: "specificDate",
                      dayOfWeek: [],
                    })
                  }
                  className="w-4 h-4 text-bronze-500"
                />
                <div className="flex-1">
                  <span className="text-slate-200 font-medium">تاریخ خاص</span>
                  <p className="text-xs text-slate-400 mt-1">قاعده فقط برای یک تاریخ مشخص اعمال می‌شود</p>
                </div>
              </label>
              {formData.applyTo === "specificDate" && (
                <div className="mr-6">
                  <PersianDatePicker
                    label="تاریخ"
                    value={formData.specificDate}
                    onChange={(date) =>
                      setFormData({ ...formData, specificDate: date })
                    }
                    placeholder="تاریخ را انتخاب کنید"
                  />
                </div>
              )}

              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl border-2 border-slate-700 hover:border-bronze-500/50 transition-colors">
                <input
                  type="radio"
                  name="applyTo"
                  value="default"
                  checked={formData.applyTo === "default"}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      applyTo: "default",
                      dayOfWeek: [],
                      specificDate: null,
                    })
                  }
                  className="w-4 h-4 text-bronze-500"
                />
                <div className="flex-1">
                  <span className="text-slate-200 font-medium">پیش‌فرض</span>
                  <p className="text-xs text-slate-400 mt-1">قاعده پیش‌فرض که همیشه اعمال می‌شود (در صورت عدم وجود قاعده دیگر)</p>
                </div>
              </label>
            </div>
          </div>

          {/* Sans (Time Slot) - Optional */}
          <div className="space-y-2">
            <Label className="text-slate-300">
              سانس (اختیاری - برای اعمال به همه سانس‌ها خالی بگذارید)
            </Label>
            <Select
              value={formData.sans || undefined}
              onValueChange={(value) =>
                setFormData({
                  ...formData,
                  sans: value === "all" ? null : value,
                })
              }
            >
              <SelectTrigger className="bg-dark-200 border-slate-700">
                <SelectValue placeholder="همه سانس‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه سانس‌ها</SelectItem>
                {availableTimeSlots.length > 0 ? (
                  availableTimeSlots.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))
                ) : formData.specificDate && isLoadingTimeSlots ? (
                  <SelectItem value="loading" disabled>
                    در حال بارگذاری...
                  </SelectItem>
                ) : formData.specificDate && timeSlotsWithAvailability !== undefined ? (
                  <SelectItem value="no-slots" disabled>
                    هیچ سانسی برای این تاریخ در دسترس نیست
                  </SelectItem>
                ) : (
                  DEFAULT_TIME_SLOTS.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">
              اگر سانس انتخاب شود، این قیمت فقط برای آن سانس اعمال می‌شود
            </p>
          </div>

          {/* Pricing Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-300">
                حداقل رزرو به ازای هر نفر (تومان) *
              </Label>
              <Input
                type="text"
                value={formatNumberWithSeparator(formData.minReservePerPerson)}
                onChange={(e) => {
                  const cleaned = parseFormattedNumber(e.target.value)
                  setFormData({
                    ...formData,
                    minReservePerPerson: cleaned,
                  })
                }}
                onBlur={(e) => {
                  // Format on blur to ensure proper display
                  const cleaned = parseFormattedNumber(e.target.value)
                  if (cleaned) {
                    setFormData({
                      ...formData,
                      minReservePerPerson: cleaned,
                    })
                  }
                }}
                required
                placeholder="50,000"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">
                حداقل سفارش به ازای هر نفر (تومان) *
              </Label>
              <Input
                type="text"
                value={formatNumberWithSeparator(formData.minOrderPerPerson)}
                onChange={(e) => {
                  const cleaned = parseFormattedNumber(e.target.value)
                  setFormData({
                    ...formData,
                    minOrderPerPerson: cleaned,
                  })
                }}
                onBlur={(e) => {
                  // Format on blur to ensure proper display
                  const cleaned = parseFormattedNumber(e.target.value)
                  if (cleaned) {
                    setFormData({
                      ...formData,
                      minOrderPerPerson: cleaned,
                    })
                  }
                }}
                required
                placeholder="200,000"
              />
            </div>
          </div>
          <DialogFooter>
            <div className="flex items-center gap-3 w-full">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowModal(false)
                  setEditingId(null)
                  setFormData(emptyForm)
                  setSelectedSectionId(null)
                }}
                className="flex-1"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                انصراف
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "در حال ذخیره..."
                  : editingId
                  ? "ذخیره تغییرات"
                  : "افزودن قاعده"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
      </Dialog>
    </div>
  )
}
