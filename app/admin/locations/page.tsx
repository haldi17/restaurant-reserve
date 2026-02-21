"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LocationFloorPlanDesigner } from "@/components/admin/floor-plan/LocationFloorPlanDesigner"
import toast from "react-hot-toast"
import {
  Plus,
  Trash2,
  Edit2,
  MapPin,
  Image as ImageIcon,
  Building2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { ImageUpload } from "@/components/ui/image-upload"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { FloorPlanData } from "@/types/floor-plan"
import { Clock, Calendar } from "lucide-react"
import { OpeningHours, TimeRange, generateTimeSlotsFromRanges } from "@/lib/time-slots/generator"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import { OpeningHoursDisplay } from "@/components/location/OpeningHoursDisplay"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export default function AdminLocationsPage() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    imageUrl: "",
    isActive: true,
    openingHours: {
      default: [{ open: "08:00", close: "22:00" }] as TimeRange[],
      days: {} as { [key: number]: TimeRange[] },
      dates: {} as { [key: string]: TimeRange[] }, // YYYY-MM-DD format
    } as OpeningHours,
    slotInterval: 60,
  })
  
  const [showOpeningHours, setShowOpeningHours] = useState(false)
  const [selectedDateForHours, setSelectedDateForHours] = useState<Date | null>(null)
  
  const dayNames = [
    "یکشنبه",
    "دوشنبه",
    "سه‌شنبه",
    "چهارشنبه",
    "پنج‌شنبه",
    "جمعه",
    "شنبه",
  ]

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

  const selectedLocation = locations.find((loc: any) => loc.id === selectedLocationId)

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await axios.post("/api/locations", data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] })
      toast.success("مکان ایجاد شد")
      handleCloseDialog()
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ایجاد مکان")
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await axios.patch(`/api/locations/${id}`, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] })
      toast.success("مکان به‌روزرسانی شد")
      handleCloseDialog()
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی مکان")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await axios.delete(`/api/locations/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] })
      toast.success("مکان حذف شد")
      if (selectedLocationId === editingId) {
        setSelectedLocationId(null)
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف مکان")
    },
  })

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      imageUrl: "",
      isActive: true,
      openingHours: {
        default: [{ open: "08:00", close: "22:00" }],
        days: {},
        dates: {},
      },
      slotInterval: 60,
    })
    setShowOpeningHours(false)
  }

  const handleEdit = (location: any) => {
    setEditingId(location.id)
    const openingHours = location.openingHours || {}
    
    // Migrate old format to new format if needed
    let defaultRanges: TimeRange[] = [{ open: "08:00", close: "22:00" }]
    if (openingHours.default) {
      if (Array.isArray(openingHours.default)) {
        defaultRanges = openingHours.default
      } else if (openingHours.default.open && openingHours.default.close) {
        // Old format: single object
        defaultRanges = [openingHours.default]
      }
    }
    
    const days: { [key: number]: TimeRange[] } = {}
    if (openingHours.days) {
      Object.keys(openingHours.days).forEach((dayKey) => {
        const day = parseInt(dayKey)
        const dayHours = openingHours.days[day]
        if (Array.isArray(dayHours)) {
          days[day] = dayHours
        } else if (dayHours?.open && dayHours?.close) {
          // Old format: single object
          days[day] = [dayHours]
        }
      })
    }
    
    const dates: { [key: string]: TimeRange[] } = {}
    if (openingHours.dates) {
      Object.keys(openingHours.dates).forEach((dateKey) => {
        const dateHours = openingHours.dates[dateKey]
        if (Array.isArray(dateHours)) {
          dates[dateKey] = dateHours
        } else if (dateHours?.open && dateHours?.close) {
          // Old format: single object
          dates[dateKey] = [dateHours]
        }
      })
    }
    
    setFormData({
      name: location.name,
      description: location.description || "",
      imageUrl: location.imageUrl || "",
      isActive: location.isActive,
      openingHours: {
        default: defaultRanges,
        days,
        dates,
      },
      slotInterval: location.slotInterval || 60,
    })
    setShowOpeningHours(!!location.openingHours)
    setShowForm(true)
  }

  const handleOpenDialog = () => {
    setEditingId(null)
    resetForm()
    setShowForm(true)
  }

  const handleCloseDialog = () => {
    setShowForm(false)
    setEditingId(null)
    resetForm()
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData })
    } else {
      createMutation.mutate(formData)
    }
  }

  const handleSaveFloorPlan = async (floorPlanData: FloorPlanData) => {
    if (!selectedLocationId) return
    await axios.patch(`/api/locations/${selectedLocationId}`, {
      floorPlan: floorPlanData,
    })
  }

  if (isLoadingLocations) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری مکان‌ها...</div>
      </div>
    )
  }

  return (
    <div className="w-full">
        <div className="mb-8">
          <h1 className="h1-persian text-gradient-bronze mb-2 flex items-center gap-3">
            <Building2 className="w-10 h-10 text-bronze-400" />
            مدیریت مکان‌ها
          </h1>
          <p className="text-slate-400">
            ایجاد و مدیریت مکان‌های رستوران و طراحی نقشه کف
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left Sidebar - Locations List */}
          <div className="lg:col-span-1 space-y-4 min-w-0">
            <Card className="glass-premium border-2 border-slate-700/50 min-w-0 overflow-hidden">
              <CardHeader className="border-b border-slate-700/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl text-slate-100">مکان‌ها</CardTitle>
                  <Button
                    onClick={handleOpenDialog}
                    size="sm"
                    className="bg-gradient-to-br from-bronze-500 to-bronze-600 hover:from-bronze-400 hover:to-bronze-500 text-white shadow-bronze-glow"
                  >
                    <Plus className="w-4 h-4 ml-2" />
                    افزودن
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-2">
                  {locations.map((location: any) => (
                    <div
                      key={location.id}
                      onClick={() => {
                        setSelectedLocationId(location.id)
                      }}
                      className={`w-full text-right p-4 rounded-xl border-2 transition-all cursor-pointer relative ${
                        selectedLocationId === location.id
                          ? "border-bronze-500 bg-bronze-500/10"
                          : "border-slate-700 bg-slate-800/50 hover:border-slate-600"
                      }`}
                    >
                      {/* Edit and Delete Buttons - Top Right */}
                      <div className="absolute left-4 top-4 flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEdit(location)
                          }}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (
                              confirm(
                                "آیا از حذف این مکان اطمینان دارید؟"
                              )
                            ) {
                              deleteMutation.mutate(location.id)
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </Button>
                      </div>

                      {/* Content - pl-14 reserves space for left-side buttons; min-w-0 prevents overflow */}
                      <div className="pl-14 pr-0 min-w-0 overflow-hidden">
                        <h3 className="font-semibold text-slate-100 mb-1 truncate">
                          {location.name}
                        </h3>
                        {location.description && (
                          <p className="text-sm text-slate-400 line-clamp-2 mb-2">
                            {location.description}
                          </p>
                        )}
                        {location.openingHours && (
                          <div className="mt-2 pt-2 border-t border-slate-700/50 min-w-0">
                            <OpeningHoursDisplay
                              openingHours={location.openingHours as OpeningHours}
                              showTitle={false}
                              compact={true}
                              className="text-xs"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Side - Floor Plan Designer */}
          <div className="lg:col-span-4">
            {selectedLocationId ? (
              <Card className="rounded-2xl border-2 border-slate-600/40 bg-dark-100/80 shadow-xl shadow-black/20 h-[calc(100vh-12rem)] flex flex-col overflow-hidden">
                <CardHeader className="border-b border-slate-600/40 flex-shrink-0 px-6 py-5 bg-slate-800/30">
                  <CardTitle className="text-xl font-semibold text-slate-100 flex items-center gap-3 tracking-tight">
                    <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-bronze-500/20 text-bronze-400 border border-bronze-500/30">
                      <MapPin className="w-5 h-5" />
                    </span>
                    طراحی نقشه کف — {selectedLocation?.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-hidden">
                  <LocationFloorPlanDesigner
                    locationId={selectedLocationId}
                    initialData={selectedLocation?.floorPlan}
                    onSave={handleSaveFloorPlan}
                    sections={sections.map((sec: any) => ({ id: sec.id, name: sec.name }))}
                    onSectionClick={(sectionId) => {
                      // Navigate to section designer
                      window.location.href = `/admin/sections/${sectionId}/designer`
                    }}
                  />
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-2xl border-2 border-slate-600/40 border-dashed bg-dark-100/40 h-[calc(100vh-12rem)] flex items-center justify-center">
                <div className="text-center px-8">
                  <span className="flex items-center justify-center w-20 h-20 rounded-2xl bg-slate-700/30 border border-slate-600/40 mx-auto mb-5 text-slate-500">
                    <MapPin className="w-10 h-10" />
                  </span>
                  <p className="text-slate-400 font-medium text-lg mb-1">نقشه کف مکان</p>
                  <p className="text-slate-500 text-sm">یک مکان را از لیست انتخاب کنید تا طراحی نقشه کف را شروع کنید</p>
                </div>
              </Card>
            )}
          </div>
        </div>

      {/* Add/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent className="admin-panel max-w-3xl max-h-[90vh] overflow-y-auto" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle className="h2-persian text-gradient-bronze">
              {editingId ? "ویرایش مکان" : "افزودن مکان جدید"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label className="text-slate-300">نام مکان *</Label>
              <Input
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                required
                className="bg-dark-200 border-slate-700 text-slate-100"
                placeholder="نام مکان"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-300">توضیحات</Label>
              <Input
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="bg-dark-200 border-slate-700 text-slate-100"
                placeholder="توضیحات مکان"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-300">تصویر</Label>
              <ImageUpload
                value={formData.imageUrl}
                onChange={(url) =>
                  setFormData({ ...formData, imageUrl: url })
                }
                aspectRatio="16/9"
                recommendedSize="1200x675"
              />
            </div>

            {/* Opening Hours Section */}
            <div className="space-y-4 border-t border-slate-700 pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-bronze-400" />
                  <Label className="text-slate-300 text-lg">ساعات کاری</Label>
                </div>
                <Switch
                  checked={showOpeningHours}
                  onCheckedChange={setShowOpeningHours}
                />
              </div>

              {showOpeningHours && (
                <div className="space-y-4 bg-dark-200/50 rounded-xl p-4">
                  {/* Slot Interval */}
                  <div className="space-y-2">
                    <Label className="text-slate-300">فاصله بین سانس‌ها (دقیقه)</Label>
                    <Input
                      type="number"
                      min="15"
                      step="15"
                      value={formData.slotInterval}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          slotInterval: parseInt(e.target.value) || 60,
                        })
                      }
                      className="bg-dark-200 border-slate-700"
                      placeholder="60"
                    />
                    <p className="text-xs text-slate-500">
                      فاصله زمانی بین هر سانس (مثال: 60 دقیقه = هر ساعت یک سانس)
                    </p>
                  </div>

                  {/* Default Hours */}
                  <div className="space-y-3 border-t border-slate-700 pt-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-slate-300">ساعات پیش‌فرض (همه روزها)</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            openingHours: {
                              ...formData.openingHours,
                              default: [
                                ...(formData.openingHours.default || []),
                                { open: "08:00", close: "22:00" },
                              ],
                            },
                          })
                        }}
                      >
                        <Plus className="w-4 h-4 ml-2" />
                        افزودن بازه زمانی
                      </Button>
                    </div>

                    {(formData.openingHours.default || []).map((range, index) => {
                      const slots = generateTimeSlotsFromRanges([range], formData.slotInterval)
                      return (
                        <div key={`default-${index}-${range.open}-${range.close}`} className="bg-dark-300/50 rounded-lg p-4 space-y-3">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <TimePicker
                                value={range.open}
                                onChange={(value) => {
                                  const newDefault = [...(formData.openingHours.default || [])]
                                  newDefault[index] = { ...range, open: value }
                                  setFormData({
                                    ...formData,
                                    openingHours: {
                                      ...formData.openingHours,
                                      default: newDefault,
                                    },
                                  })
                                }}
                                placeholder="ساعت شروع"
                              />
                            </div>
                            <div className="space-y-2">
                              <TimePicker
                                value={range.close}
                                onChange={(value) => {
                                  const newDefault = [...(formData.openingHours.default || [])]
                                  newDefault[index] = { ...range, close: value }
                                  setFormData({
                                    ...formData,
                                    openingHours: {
                                      ...formData.openingHours,
                                      default: newDefault,
                                    },
                                  })
                                }}
                                placeholder="ساعت پایان"
                              />
                            </div>
                          </div>
                          {slots.length > 0 && (
                            <div className="space-y-2">
                              <Label className="text-slate-400 text-sm">سانس‌های تولید شده:</Label>
                              <div className="flex flex-wrap gap-2">
                                {slots.map((slot) => (
                                  <Badge key={slot} variant="secondary" className="text-xs">
                                    {slot}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              const currentDefault = [...(formData.openingHours.default || [])]
                              const newDefault = currentDefault.filter((_, i) => i !== index)
                              setFormData((prev) => ({
                                ...prev,
                                openingHours: {
                                  ...prev.openingHours,
                                  default: newDefault.length > 0 ? newDefault : [{ open: "08:00", close: "22:00" }],
                                },
                              }))
                            }}
                            className="text-error-500 w-full"
                          >
                            <Trash2 className="w-4 h-4 ml-2" />
                            حذف این بازه
                          </Button>
                        </div>
                      )
                    })}
                  </div>

                  {/* Day-specific Hours */}
                  <div className="space-y-3 border-t border-slate-700 pt-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-slate-300">ساعات خاص برای روزهای هفته</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const newDays = { ...formData.openingHours.days }
                          if (!newDays[0]) {
                            newDays[0] = []
                          }
                          newDays[0] = [...newDays[0], { open: "08:00", close: "22:00" }]
                          setFormData({
                            ...formData,
                            openingHours: {
                              ...formData.openingHours,
                              days: newDays,
                            },
                          })
                        }}
                      >
                        <Plus className="w-4 h-4 ml-2" />
                        افزودن روز هفته
                      </Button>
                    </div>

                    {Object.keys(formData.openingHours.days || {}).map((dayKey) => {
                      const day = parseInt(dayKey)
                      const ranges = formData.openingHours.days?.[day] || []
                      const allSlots = generateTimeSlotsFromRanges(ranges, formData.slotInterval)
                      return (
                        <div key={day} className="bg-dark-300/50 rounded-lg p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-slate-300 font-semibold">{dayNames[day]}</Label>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const newDays = { ...formData.openingHours.days }
                                newDays[day] = [...(newDays[day] || []), { open: "08:00", close: "22:00" }]
                                setFormData({
                                  ...formData,
                                  openingHours: {
                                    ...formData.openingHours,
                                    days: newDays,
                                  },
                                })
                              }}
                            >
                              <Plus className="w-4 h-4 ml-2" />
                              افزودن بازه
                            </Button>
                          </div>

                          {ranges.map((range, rangeIndex) => (
                            <div key={rangeIndex} className="bg-dark-400/50 rounded-lg p-3 space-y-2">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <TimePicker
                                    value={range.open}
                                    onChange={(value) => {
                                      const newDays = { ...formData.openingHours.days }
                                      const newRanges = [...(newDays[day] || [])]
                                      newRanges[rangeIndex] = { ...range, open: value }
                                      newDays[day] = newRanges
                                      setFormData({
                                        ...formData,
                                        openingHours: {
                                          ...formData.openingHours,
                                          days: newDays,
                                        },
                                      })
                                    }}
                                    placeholder="ساعت شروع"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <TimePicker
                                    value={range.close}
                                    onChange={(value) => {
                                      const newDays = { ...formData.openingHours.days }
                                      const newRanges = [...(newDays[day] || [])]
                                      newRanges[rangeIndex] = { ...range, close: value }
                                      newDays[day] = newRanges
                                      setFormData({
                                        ...formData,
                                        openingHours: {
                                          ...formData.openingHours,
                                          days: newDays,
                                        },
                                      })
                                    }}
                                    placeholder="ساعت پایان"
                                  />
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  const newDays = { ...formData.openingHours.days }
                                  const newRanges = (newDays[day] || []).filter((_, i) => i !== rangeIndex)
                                  if (newRanges.length === 0) {
                                    delete newDays[day]
                                  } else {
                                    newDays[day] = newRanges
                                  }
                                  setFormData({
                                    ...formData,
                                    openingHours: {
                                      ...formData.openingHours,
                                      days: newDays,
                                    },
                                  })
                                }}
                                className="text-error-500 text-xs"
                              >
                                <Trash2 className="w-3 h-3 ml-1" />
                                حذف
                              </Button>
                            </div>
                          ))}

                          {allSlots.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-slate-700">
                              <Label className="text-slate-400 text-sm">سانس‌های تولید شده برای {dayNames[day]}:</Label>
                              <div className="flex flex-wrap gap-2">
                                {allSlots.map((slot) => (
                                  <Badge key={slot} variant="secondary" className="text-xs">
                                    {slot}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* Date-specific Hours */}
                  <div className="space-y-3 border-t border-slate-700 pt-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-slate-300">ساعات خاص برای تاریخ‌های مشخص</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedDateForHours(new Date())
                        }}
                      >
                        <Plus className="w-4 h-4 ml-2" />
                        افزودن تاریخ خاص
                      </Button>
                    </div>

                    {/* Date Picker for Adding New Date */}
                    {selectedDateForHours !== null && (
                      <div className="bg-dark-300/50 rounded-lg p-4 space-y-3 border-2 border-bronze-500/30">
                        <div className="flex items-center justify-between">
                          <Label className="text-slate-300">انتخاب تاریخ</Label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedDateForHours(null)}
                          >
                            ×
                          </Button>
                        </div>
                        <PersianDatePicker
                          value={selectedDateForHours}
                          onChange={(date) => setSelectedDateForHours(date)}
                          placeholder="تاریخ را انتخاب کنید"
                          className="w-full"
                        />
                        {selectedDateForHours && (
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                // Format as Gregorian date string (YYYY-MM-DD) for storage
                                // Use native Date methods to avoid date-fns dependency
                                const year = selectedDateForHours.getFullYear()
                                const month = String(selectedDateForHours.getMonth() + 1).padStart(2, "0")
                                const day = String(selectedDateForHours.getDate()).padStart(2, "0")
                                const dateKey = `${year}-${month}-${day}`
                                const newDates = { ...formData.openingHours.dates }
                                if (!newDates[dateKey]) {
                                  newDates[dateKey] = []
                                }
                                newDates[dateKey] = [...newDates[dateKey], { open: "08:00", close: "22:00" }]
                                setFormData({
                                  ...formData,
                                  openingHours: {
                                    ...formData.openingHours,
                                    dates: newDates,
                                  },
                                })
                                setSelectedDateForHours(null)
                              }}
                              className="flex-1"
                            >
                              افزودن
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedDateForHours(null)}
                              className="flex-1"
                            >
                              انصراف
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {Object.keys(formData.openingHours.dates || {}).map((dateKey) => {
                      const ranges = formData.openingHours.dates?.[dateKey] || []
                      const date = new Date(dateKey + "T00:00:00")
                      const allSlots = generateTimeSlotsFromRanges(ranges, formData.slotInterval)
                      return (
                        <div key={dateKey} className="bg-dark-300/50 rounded-lg p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-slate-300 font-semibold">
                              {format(date, "EEEE، d MMMM yyyy", { locale: faIR })}
                            </Label>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const newDates = { ...formData.openingHours.dates }
                                newDates[dateKey] = [...(newDates[dateKey] || []), { open: "08:00", close: "22:00" }]
                                setFormData({
                                  ...formData,
                                  openingHours: {
                                    ...formData.openingHours,
                                    dates: newDates,
                                  },
                                })
                              }}
                            >
                              <Plus className="w-4 h-4 ml-2" />
                              افزودن بازه
                            </Button>
                          </div>

                          {ranges.map((range, rangeIndex) => (
                            <div key={rangeIndex} className="bg-dark-400/50 rounded-lg p-3 space-y-2">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <TimePicker
                                    value={range.open}
                                    onChange={(value) => {
                                      const newDates = { ...formData.openingHours.dates }
                                      const newRanges = [...(newDates[dateKey] || [])]
                                      newRanges[rangeIndex] = { ...range, open: value }
                                      newDates[dateKey] = newRanges
                                      setFormData({
                                        ...formData,
                                        openingHours: {
                                          ...formData.openingHours,
                                          dates: newDates,
                                        },
                                      })
                                    }}
                                    placeholder="ساعت شروع"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <TimePicker
                                    value={range.close}
                                    onChange={(value) => {
                                      const newDates = { ...formData.openingHours.dates }
                                      const newRanges = [...(newDates[dateKey] || [])]
                                      newRanges[rangeIndex] = { ...range, close: value }
                                      newDates[dateKey] = newRanges
                                      setFormData({
                                        ...formData,
                                        openingHours: {
                                          ...formData.openingHours,
                                          dates: newDates,
                                        },
                                      })
                                    }}
                                    placeholder="ساعت پایان"
                                  />
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  const newDates = { ...formData.openingHours.dates }
                                  const newRanges = (newDates[dateKey] || []).filter((_, i) => i !== rangeIndex)
                                  if (newRanges.length === 0) {
                                    delete newDates[dateKey]
                                  } else {
                                    newDates[dateKey] = newRanges
                                  }
                                  setFormData({
                                    ...formData,
                                    openingHours: {
                                      ...formData.openingHours,
                                      dates: newDates,
                                    },
                                  })
                                }}
                                className="text-error-500 text-xs"
                              >
                                <Trash2 className="w-3 h-3 ml-1" />
                                حذف
                              </Button>
                            </div>
                          ))}

                          {allSlots.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-slate-700">
                              <Label className="text-slate-400 text-sm">سانس‌های تولید شده:</Label>
                              <div className="flex flex-wrap gap-2">
                                {allSlots.map((slot) => (
                                  <Badge key={slot} variant="secondary" className="text-xs">
                                    {slot}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              const newDates = { ...formData.openingHours.dates }
                              delete newDates[dateKey]
                              setFormData({
                                ...formData,
                                openingHours: {
                                  ...formData.openingHours,
                                  dates: newDates,
                                },
                              })
                            }}
                            className="text-error-500 w-full"
                          >
                            <Trash2 className="w-4 h-4 ml-2" />
                            حذف این تاریخ
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={formData.isActive}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, isActive: checked })
                }
              />
              <Label className="text-slate-300 cursor-pointer">
                مکان فعال است
              </Label>
            </div>

            <DialogFooter>
              <div className="flex items-center gap-3 w-full">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseDialog}
                  className="flex-1"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  انصراف
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1"
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  {editingId ? "ذخیره تغییرات" : "ایجاد مکان"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
