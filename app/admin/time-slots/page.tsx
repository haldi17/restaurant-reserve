"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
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
import toast from "react-hot-toast"
import {
  Plus,
  Trash2,
  Edit2,
  Clock,
  Calendar,
  Building2,
  MapPin,
  Sparkles,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { generateLocationTimeSlots } from "@/lib/time-slots/generator"

interface TimeSlot {
  id: string
  locationId: string | null
  sectionId: string | null
  date: string | null
  sans: string
  isActive: boolean
  location?: {
    id: string
    name: string
  }
  section?: {
    id: string
    name: string
  }
}

interface DisplaySlot {
  sans: string
  isActive: boolean
  isGenerated: boolean // true if generated from opening hours, false if manually created
  isClosed: boolean // true if closed by section closure
  isReserved: boolean // true if has active reservations
  reservationCount?: number // number of active reservations
  closureId?: string // ID of the closure if closed
  dbId?: string // ID from database if manually created
  locationId: string | null
  sectionId: string | null
  date: Date | null
  location?: { id: string; name: string }
  section?: { id: string; name: string }
}

const emptyForm = {
  locationId: null as string | null,
  sectionId: null as string | null,
  date: null as Date | null,
  sans: "",
  isActive: true,
  scope: "global" as "global" | "location" | "section",
}

export default function AdminTimeSlotsPage() {
  const queryClient = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filterLocationId, setFilterLocationId] = useState<string>("all")
  const [filterSectionId, setFilterSectionId] = useState<string>("all")
  const [filterDate, setFilterDate] = useState<Date | null>(null)
  const [formData, setFormData] = useState(emptyForm)

  // Fetch locations
  const { data: locations = [], isLoading: isLoadingLocations } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations")
      return response.data.locations || []
    },
  })

  // Fetch sections for filter dropdown
  const { data: filterSections = [] } = useQuery({
    queryKey: ["admin", "sections-filter", filterLocationId],
    queryFn: async () => {
      if (!filterLocationId || filterLocationId === "all") return []
      const response = await axios.get(
        `/api/sections?locationId=${filterLocationId}`
      )
      return response.data.sections || []
    },
    enabled: !!filterLocationId && filterLocationId !== "all",
  })

  // Fetch sections for form dialog
  const { data: formSections = [] } = useQuery({
    queryKey: ["admin", "sections-form", formData.locationId],
    queryFn: async () => {
      if (!formData.locationId) return []
      const response = await axios.get(
        `/api/sections?locationId=${formData.locationId}`
      )
      return response.data.sections || []
    },
    enabled: !!formData.locationId,
  })

  // Fetch manually created time slots from database
  const { data: dbTimeSlots = [], isLoading: isLoadingDb } = useQuery({
    queryKey: [
      "admin",
      "time-slots-db",
      filterLocationId,
      filterSectionId,
      filterDate?.toISOString() || null,
    ],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filterLocationId && filterLocationId !== "all") {
        params.append("locationId", filterLocationId)
      }
      if (filterSectionId && filterSectionId !== "all") {
        params.append("sectionId", filterSectionId)
      }
      if (filterDate) {
        params.append("date", filterDate.toISOString())
      }
      const url = `/api/time-slots${params.toString() ? `?${params.toString()}` : ""}`
      const response = await axios.get(url)
      return response.data.timeSlots || []
    },
  })

  // Fetch section closures for the selected section and date
  const { data: sectionClosures = [] } = useQuery({
    queryKey: [
      "admin",
      "section-closures",
      filterSectionId,
      filterDate?.toISOString() || null,
    ],
    queryFn: async () => {
      if (!filterSectionId || filterSectionId === "all" || !filterDate) {
        return []
      }
      const response = await axios.get(
        `/api/sections/${filterSectionId}/closures`
      )
      const closures = response.data.closures || []
      
      // Filter closures for the selected date
      const selectedDateStr = filterDate.toISOString().split("T")[0]
      return closures.filter((closure: any) => {
        const closureDateStr = new Date(closure.date).toISOString().split("T")[0]
        return closureDateStr === selectedDateStr
      })
    },
    enabled: !!filterSectionId && filterSectionId !== "all" && !!filterDate,
  })

  // Fetch reservations for the selected date and section to check reserved slots
  const { data: reservations = [] } = useQuery({
    queryKey: [
      "admin",
      "reservations-for-slots",
      filterSectionId,
      filterDate?.toISOString() || null,
    ],
    queryFn: async () => {
      if (!filterDate) {
        return []
      }
      const response = await axios.get("/api/reservations")
      let reservations = response.data.reservations || []
      
      // Filter by date
      const selectedDateStr = filterDate.toISOString().split("T")[0]
      reservations = reservations.filter((r: any) => {
        const rDateStr = new Date(r.date).toISOString().split("T")[0]
        return rDateStr === selectedDateStr
      })
      
      // Filter by section if selected
      if (filterSectionId && filterSectionId !== "all") {
        reservations = reservations.filter((r: any) => r.sectionId === filterSectionId)
      }
      
      // Only return active reservations (not cancelled, not no_show)
      return reservations.filter((r: any) => r.status !== "cancelled" && r.status !== "no_show")
    },
    enabled: !!filterDate,
  })

  // Create a map of reserved slots: sans -> count
  const reservedSlotsMap = useMemo(() => {
    const map = new Map<string, number>()
    reservations.forEach((r: any) => {
      if (r.sans) {
        map.set(r.sans, (map.get(r.sans) || 0) + 1)
      }
    })
    return map
  }, [reservations])

  // Get selected location for generating slots
  const selectedLocation = useMemo(() => {
    if (filterLocationId === "all") return null
    return locations.find((loc: any) => loc.id === filterLocationId) || null
  }, [locations, filterLocationId])

  // Generate slots from opening hours
  const generatedSlots = useMemo(() => {
    if (!selectedLocation?.openingHours) return []
    
    if (filterDate) {
      // Generate for specific date
      return generateLocationTimeSlots(
        selectedLocation.openingHours,
        selectedLocation.slotInterval || 60,
        filterDate
      )
    } else {
      // Generate default slots (no date filter)
      return generateLocationTimeSlots(
        selectedLocation.openingHours,
        selectedLocation.slotInterval || 60
      )
    }
  }, [selectedLocation, filterDate])

  // Combine generated and database slots
  const displaySlots = useMemo((): DisplaySlot[] => {
    const slotsMap = new Map<string, DisplaySlot>()

    // Check if entire day is closed
    const fullDayClosure = sectionClosures.find(
      (closure: any) => closure.sans === null
    )
    const isDayClosed = !!fullDayClosure

    // Create a map of closed slots: sans -> closureId
    const closedSlotsMap = new Map<string, string>()
    sectionClosures.forEach((closure: any) => {
      if (closure.sans !== null) {
        closedSlotsMap.set(closure.sans, closure.id)
      } else if (isDayClosed) {
        // For full day closure, mark all slots as closed (we'll use the full day closure ID)
        // This will be handled in the slot creation logic
      }
    })

    // Add generated slots first
    if (selectedLocation && generatedSlots.length > 0) {
      generatedSlots.forEach((sans) => {
        // Check if this slot is closed
        const isClosed = isDayClosed || closedSlotsMap.has(sans)
        const closureId = closedSlotsMap.get(sans)

        // Check if there's a database override for this slot
        const dbSlot = dbTimeSlots.find(
          (slot: TimeSlot) =>
            slot.sans === sans &&
            slot.locationId === (filterLocationId !== "all" ? filterLocationId : null) &&
            slot.sectionId === (filterSectionId !== "all" ? filterSectionId : null) &&
            (filterDate
              ? slot.date &&
                new Date(slot.date).toDateString() === filterDate.toDateString()
              : !slot.date)
        )

        // If entire day is closed, mark all slots as closed
        const slotIsClosed = isDayClosed || closedSlotsMap.has(sans)
        const slotClosureId = closedSlotsMap.get(sans) || (isDayClosed ? fullDayClosure?.id : undefined)
        
        // Check if slot is reserved
        const reservationCount = reservedSlotsMap.get(sans) || 0
        const slotIsReserved = reservationCount > 0

        if (dbSlot) {
          // Use database slot (manually created/overridden)
          slotsMap.set(sans, {
            sans,
            isActive: dbSlot.isActive && !slotIsClosed, // Inactive if closed
            isGenerated: false,
            isClosed: slotIsClosed,
            isReserved: slotIsReserved,
            reservationCount: reservationCount || undefined,
            closureId: slotClosureId,
            dbId: dbSlot.id,
            locationId: dbSlot.locationId,
            sectionId: dbSlot.sectionId,
            date: dbSlot.date ? new Date(dbSlot.date) : null,
            location: dbSlot.location,
            section: dbSlot.section,
          })
        } else {
          // Generated slot (not in database, so active by default unless closed)
          slotsMap.set(sans, {
            sans,
            isActive: !slotIsClosed, // Active unless closed
            isGenerated: true,
            isClosed: slotIsClosed,
            isReserved: slotIsReserved,
            reservationCount: reservationCount || undefined,
            closureId: slotClosureId,
            locationId: filterLocationId !== "all" ? filterLocationId : null,
            sectionId: filterSectionId !== "all" ? filterSectionId : null,
            date: filterDate || null,
            location: selectedLocation
              ? { id: selectedLocation.id, name: selectedLocation.name }
              : undefined,
          })
        }
      })
    }

    // Add other database slots that aren't generated (manual custom slots)
    dbTimeSlots.forEach((slot: TimeSlot) => {
      // Skip slots without a valid sans value
      if (!slot.sans || typeof slot.sans !== "string") {
        return
      }
      
      const key = slot.sans
      const slotIsClosed = isDayClosed || closedSlotsMap.has(slot.sans)
      const slotClosureId = closedSlotsMap.get(slot.sans) || (isDayClosed ? fullDayClosure?.id : undefined)
      const reservationCount = reservedSlotsMap.get(slot.sans) || 0
      const slotIsReserved = reservationCount > 0
      
      if (!slotsMap.has(key)) {
        slotsMap.set(key, {
          sans: slot.sans,
          isActive: slot.isActive && !slotIsClosed, // Inactive if closed
          isGenerated: false,
          isClosed: slotIsClosed,
          isReserved: slotIsReserved,
          reservationCount: reservationCount || undefined,
          closureId: slotClosureId,
          dbId: slot.id,
          locationId: slot.locationId,
          sectionId: slot.sectionId,
          date: slot.date ? new Date(slot.date) : null,
          location: slot.location,
          section: slot.section,
        })
      }
    })

    // Convert to array, filter out invalid slots, and sort
    return Array.from(slotsMap.values())
      .filter((slot) => slot.sans && typeof slot.sans === "string" && slot.sans.includes(":"))
      .sort((a, b) => {
        if (!a.sans || !b.sans) return 0
        const [aHour, aMin] = a.sans.split(":").map(Number)
        const [bHour, bMin] = b.sans.split(":").map(Number)
        return aHour * 60 + aMin - (bHour * 60 + bMin)
      })
    }, [generatedSlots, dbTimeSlots, selectedLocation, filterLocationId, filterSectionId, filterDate, sectionClosures, reservedSlotsMap])

  const resetForm = () => {
    setFormData(emptyForm)
    setEditingId(null)
  }

  const handleOpenModal = (slot?: DisplaySlot) => {
    if (slot && slot.dbId) {
      // Editing existing database slot
      const dbSlot = dbTimeSlots.find((s: TimeSlot) => s.id === slot.dbId)
      if (dbSlot) {
        setEditingId(dbSlot.id)
        setFormData({
          locationId: dbSlot.locationId,
          sectionId: dbSlot.sectionId,
          date: dbSlot.date ? new Date(dbSlot.date) : null,
          sans: dbSlot.sans,
          isActive: dbSlot.isActive,
          scope: dbSlot.sectionId
            ? "section"
            : dbSlot.locationId
            ? "location"
            : "global",
        })
      }
    } else {
      resetForm()
    }
    setShowModal(true)
  }

  const handleCancel = () => {
    setShowModal(false)
    resetForm()
  }

  // Toggle slot active/inactive
  const toggleSlotMutation = useMutation({
    mutationFn: async ({ slot }: { slot: DisplaySlot }) => {
      const newActiveState = !slot.isActive

      // If slot is closed by section closure, remove the closure first
      if (slot.isClosed && slot.closureId && filterSectionId !== "all") {
        try {
          await axios.delete(
            `/api/sections/${filterSectionId}/closures/${slot.closureId}`
          )
        } catch (error: any) {
          // If deletion fails, continue anyway (might be full day closure)
          console.error("Failed to delete closure:", error)
        }
      }

      if (slot.isGenerated && !slot.dbId) {
        // Generated slot - create a database record to disable it (if disabling)
        if (!newActiveState) {
          const payload: any = {
            sans: slot.sans,
            isActive: newActiveState,
          }

          if (slot.sectionId) {
            payload.sectionId = slot.sectionId
            payload.locationId = slot.locationId
          } else if (slot.locationId) {
            payload.locationId = slot.locationId
          } else {
            payload.locationId = null
            payload.sectionId = null
          }

          if (slot.date) {
            payload.date = slot.date.toISOString()
          } else {
            payload.date = null
          }

          const response = await axios.post("/api/time-slots", payload)
          return response.data
        }
        // If enabling a generated slot that was closed, just removing closure is enough
        return { success: true }
      } else if (slot.dbId) {
        // Existing database slot - update it
        const response = await axios.patch(`/api/time-slots?id=${slot.dbId}`, {
          isActive: newActiveState,
        })
        return response.data
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "time-slots-db"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "section-closures"] })
      toast.success(
        variables.slot.isActive
          ? "سانس غیرفعال شد"
          : "سانس فعال شد"
      )
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در تغییر وضعیت سانس")
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const payload: any = {
        sans: data.sans,
        isActive: data.isActive,
      }

      if (data.scope === "section" && data.sectionId) {
        payload.sectionId = data.sectionId
        payload.locationId = formData.locationId
      } else if (data.scope === "location" && data.locationId) {
        payload.locationId = data.locationId
      } else {
        payload.locationId = null
        payload.sectionId = null
      }

      if (data.date) {
        payload.date = data.date.toISOString()
      } else {
        payload.date = null
      }

      const response = await axios.post("/api/time-slots", payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "time-slots-db"] })
      toast.success("سانس با موفقیت ایجاد شد")
      handleCancel()
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ایجاد سانس")
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const payload: any = {
        isActive: data.isActive,
      }

      if (data.sans) payload.sans = data.sans

      if (data.scope === "section" && data.sectionId) {
        payload.sectionId = data.sectionId
        payload.locationId = formData.locationId
      } else if (data.scope === "location" && data.locationId) {
        payload.locationId = data.locationId
        payload.sectionId = null
      } else {
        payload.locationId = null
        payload.sectionId = null
      }

      if (data.date) {
        payload.date = data.date.toISOString()
      } else {
        payload.date = null
      }

      const response = await axios.patch(`/api/time-slots?id=${id}`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "time-slots-db"] })
      toast.success("سانس با موفقیت به‌روزرسانی شد")
      handleCancel()
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی سانس")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await axios.delete(`/api/time-slots?id=${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "time-slots-db"] })
      toast.success("سانس با موفقیت حذف شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف سانس")
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.sans) {
      toast.error("زمان سانس الزامی است")
      return
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData })
    } else {
      createMutation.mutate(formData)
    }
  }

  const getScopeLabel = (slot: DisplaySlot) => {
    if (slot.sectionId && slot.section) {
      return `بخش: ${slot.section.name}`
    }
    if (slot.locationId && slot.location) {
      return `مکان: ${slot.location.name}`
    }
    return "سراسری"
  }

  // Get location for form
  const formLocation = useMemo(() => {
    if (!formData.locationId) return null
    return locations.find((loc: any) => loc.id === formData.locationId) || null
  }, [locations, formData.locationId])

  // Generate time slots for form
  const formGeneratedSlots = useMemo(() => {
    if (!formLocation?.openingHours) return []
    return generateLocationTimeSlots(
      formLocation.openingHours,
      formLocation.slotInterval || 60,
      formData.date || undefined
    )
  }, [formLocation, formData.date])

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
        <h1 className="h1-persian text-gradient-bronze mb-2">
          مدیریت سانس‌های رزرو
        </h1>
        <p className="body-large text-slate-400 mb-2">
          مشاهده و مدیریت سانس‌های رزرو (تولید شده از ساعات کاری و دستی)
        </p>
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 text-sm text-blue-300">
          <div className="flex items-start gap-2">
            <Clock className="w-5 h-5 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold mb-1">نحوه کار:</p>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>
                  سانس‌ها به صورت خودکار از ساعات کاری مکان تولید می‌شوند
                </li>
                <li>
                  برای مشاهده سانس‌ها، ابتدا یک مکان را در فیلتر انتخاب کنید
                </li>
                <li>
                  می‌توانید سانس‌های تولید شده را غیرفعال کنید (یک رکورد در دیتابیس ایجاد می‌شود)
                </li>
                <li>
                  می‌توانید سانس‌های دستی اضافه کنید که در ساعات کاری نیستند
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card variant="glass" className="glass-premium mb-6 border-2 border-slate-700/50">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Location Filter */}
            <div className="flex flex-col h-full">
              <Label className="text-slate-300 mb-2 h-5 flex items-center">
                فیلتر مکان *
              </Label>
              <div className="flex-1 flex flex-col">
                <Select
                  value={filterLocationId}
                  onValueChange={(value) => {
                    setFilterLocationId(value)
                    setFilterSectionId("all")
                  }}
                >
                  <SelectTrigger className="bg-dark-200 border-slate-700 h-10">
                    <SelectValue placeholder="انتخاب مکان" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">همه مکان‌ها</SelectItem>
                    {locations.map((loc: any) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500 mt-2 h-4 flex items-start">
                  برای مشاهده سانس‌های تولید شده، یک مکان انتخاب کنید
                </p>
              </div>
            </div>

            {/* Section Filter */}
            <div className="flex flex-col h-full">
              <Label className="text-slate-300 mb-2 h-5 flex items-center">
                فیلتر بخش
              </Label>
              <div className="flex-1 flex flex-col">
                <Select
                  value={filterSectionId}
                  onValueChange={setFilterSectionId}
                  disabled={filterLocationId === "all"}
                >
                  <SelectTrigger className="bg-dark-200 border-slate-700 h-10">
                    <SelectValue placeholder="همه بخش‌ها" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">همه بخش‌ها</SelectItem>
                    {filterSections.map((sec: any) => (
                      <SelectItem key={sec.id} value={sec.id}>
                        {sec.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500 mt-2 h-4 flex items-start">
                  {filterLocationId === "all"
                    ? "ابتدا یک مکان انتخاب کنید"
                    : "خالی = همه بخش‌ها"}
                </p>
              </div>
            </div>

            {/* Date Filter */}
            <div className="flex flex-col h-full">
              <Label className="text-slate-300 mb-2 h-5 flex items-center">
                فیلتر تاریخ
              </Label>
              <div className="flex-1 flex flex-col">
                <PersianDatePicker
                  value={filterDate}
                  onChange={setFilterDate}
                  placeholder="پیش‌فرض (همه تاریخ‌ها)"
                  className="w-full h-10"
                />
                <p className="text-xs text-slate-500 mt-2 h-4 flex items-start">
                  خالی = سانس‌های پیش‌فرض
                </p>
              </div>
            </div>

            {/* Clear Filters Button */}
            <div className="flex flex-col h-full">
              <Label className="text-slate-300 mb-2 h-5 flex items-center opacity-0">
                عملیات
              </Label>
              <div className="flex-1 flex flex-col">
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilterLocationId("all")
                    setFilterSectionId("all")
                    setFilterDate(null)
                  }}
                  className="w-full h-10"
                >
                  پاک کردن فیلترها
                </Button>
                <div className="h-4 mt-2"></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="mb-6 flex items-center justify-between">
        <Badge variant="slate" style="subtle" className="text-slate-400">
          {displaySlots.length} سانس
          {selectedLocation && (
            <span className="mr-2">
              ({generatedSlots.length} تولید شده از ساعات کاری)
            </span>
          )}
        </Badge>
        <Button onClick={() => handleOpenModal()} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          افزودن سانس دستی
        </Button>
      </div>

      {/* Time Slots List */}
      {isLoadingDb ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center">
            <p className="text-slate-400">در حال بارگذاری...</p>
          </CardContent>
        </Card>
      ) : filterLocationId === "all" ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center">
            <Building2 className="w-16 h-16 mx-auto mb-4 text-slate-500" />
            <p className="text-slate-400 mb-2">
              لطفاً یک مکان را انتخاب کنید تا سانس‌های تولید شده نمایش داده شوند
            </p>
            <p className="text-sm text-slate-500">
              یا می‌توانید سانس‌های دستی را بدون فیلتر مشاهده کنید
            </p>
          </CardContent>
        </Card>
      ) : displaySlots.length === 0 ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center">
            <Clock className="w-16 h-16 mx-auto mb-4 text-slate-500" />
            <p className="text-slate-400 mb-2">
              {selectedLocation?.openingHours
                ? "سانسی برای این مکان و فیلترهای انتخابی یافت نشد"
                : "این مکان ساعات کاری تعریف نشده است"}
            </p>
            {!selectedLocation?.openingHours && (
              <p className="text-sm text-slate-500 mb-4">
                برای تولید سانس‌ها، ابتدا ساعات کاری مکان را در صفحه مدیریت مکان‌ها تنظیم کنید
              </p>
            )}
            <Button onClick={() => handleOpenModal()} variant="outline" size="sm">
              افزودن سانس دستی
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displaySlots.map((slot, index) => (
            <Card
              key={slot.dbId || `generated-${slot.sans}-${index}`}
              variant="glass"
              className={`glass-premium border-2 transition-all hover:scale-[1.02] ${
                slot.isActive && !slot.isClosed && !slot.isReserved
                  ? "border-bronze-500/30"
                  : "border-slate-700/50 opacity-60"
              } ${slot.isClosed ? "border-red-500/30" : ""} ${
                slot.isReserved ? "border-yellow-500/30" : ""
              }`}
            >
              <CardHeader className="border-b border-slate-700/50 pb-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className={`w-5 h-5 ${
                        slot.isClosed 
                          ? "text-red-400" 
                          : slot.isReserved 
                            ? "text-yellow-400" 
                            : "text-bronze-400"
                      }`} />
                      <CardTitle className={`text-xl ${
                        slot.isClosed 
                          ? "text-red-300 line-through" 
                          : slot.isReserved 
                            ? "text-yellow-300" 
                            : "text-slate-100"
                      }`}>
                        {slot.sans}
                      </CardTitle>
                      {slot.isGenerated && (
                        <Badge variant="blue" style="subtle" size="sm">
                          <Sparkles className="w-3 h-3 ml-1" />
                          تولید شده
                        </Badge>
                      )}
                      {slot.isReserved && (
                        <Badge variant="warning" style="subtle" size="sm">
                          {slot.reservationCount} رزرو
                        </Badge>
                      )}
                      {slot.isClosed && (
                        <Badge variant="error" style="subtle" size="sm">
                          بسته شده
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-slate-800/50">
                      <Switch
                        checked={slot.isActive && !slot.isClosed && !slot.isReserved}
                        onCheckedChange={() => {
                          toggleSlotMutation.mutate({ slot })
                        }}
                        disabled={toggleSlotMutation.isPending || slot.isReserved}
                      />
                      <span className={`text-xs whitespace-nowrap ${
                        slot.isClosed 
                          ? "text-red-400" 
                          : slot.isReserved
                            ? "text-yellow-400"
                            : slot.isActive 
                              ? "text-slate-400" 
                              : "text-slate-500"
                      }`}>
                        {slot.isClosed 
                          ? "بسته شده" 
                          : slot.isReserved
                            ? `رزرو شده (${slot.reservationCount})`
                            : slot.isActive 
                              ? "فعال" 
                              : "غیرفعال"}
                      </span>
                    </div>
                    {slot.dbId && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenModal(slot)}
                          title="ویرایش"
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (
                              confirm("آیا از حذف این سانس اطمینان دارید؟")
                            ) {
                              deleteMutation.mutate(slot.dbId!)
                            }
                          }}
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4 text-error-500" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-2">
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <MapPin className="w-4 h-4" />
                  <span>{getScopeLabel(slot)}</span>
                </div>
                {slot.date && (
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <Calendar className="w-4 h-4" />
                    <span>
                      {format(slot.date, "EEEE، d MMMM yyyy", {
                        locale: faIR,
                      })}
                    </span>
                  </div>
                )}
                {!slot.date && (
                  <Badge variant="blue" style="subtle" size="sm">
                    پیش‌فرض
                  </Badge>
                )}
                {slot.isReserved && (
                  <div className="mt-2 p-2 rounded-md bg-yellow-500/10 border border-yellow-500/30">
                    <p className="text-xs text-yellow-400">
                      ⚠️ این سانس {slot.reservationCount} رزرو فعال دارد و نمی‌توان آن را غیرفعال کرد
                    </p>
                  </div>
                )}
                {slot.isClosed && slot.closureId && (
                  <div className="mt-2 p-2 rounded-md bg-red-500/10 border border-red-500/30">
                    <p className="text-xs text-red-400">
                      این سانس بسته شده است
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={showModal} onOpenChange={(open) => !open && handleCancel()}>
        <DialogContent className="admin-panel max-w-2xl" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle className="h2-persian text-gradient-bronze">
              {editingId ? "ویرایش سانس" : "افزودن سانس دستی جدید"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label className="text-slate-300">محدوده اعمال</Label>
              <Select
                value={formData.scope}
                onValueChange={(value: "global" | "location" | "section") =>
                  setFormData({ ...formData, scope: value, sectionId: null })
                }
              >
                <SelectTrigger className="bg-dark-200 border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="global">
                    سراسری (همه مکان‌ها و بخش‌ها)
                  </SelectItem>
                  <SelectItem value="location">محدود به مکان خاص</SelectItem>
                  <SelectItem value="section">محدود به بخش خاص</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.scope === "location" && (
              <div className="space-y-2">
                <Label className="text-slate-300">مکان</Label>
                <Select
                  value={formData.locationId || undefined}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      locationId: value,
                      sectionId: null,
                    })
                  }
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
            )}

            {formData.scope === "section" && (
              <>
                <div className="space-y-2">
                  <Label className="text-slate-300">مکان</Label>
                  <Select
                    value={formData.locationId || undefined}
                    onValueChange={(value) =>
                      setFormData({
                        ...formData,
                        locationId: value,
                        sectionId: null,
                      })
                    }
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

                {formData.locationId && (
                  <div className="space-y-2">
                    <Label className="text-slate-300">بخش</Label>
                    <Select
                      value={formData.sectionId || undefined}
                      onValueChange={(value) =>
                        setFormData({ ...formData, sectionId: value })
                      }
                    >
                      <SelectTrigger className="bg-dark-200 border-slate-700">
                        <SelectValue placeholder="انتخاب بخش" />
                      </SelectTrigger>
                      <SelectContent>
                        {formSections.map((sec: any) => (
                          <SelectItem key={sec.id} value={sec.id}>
                            {sec.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </>
            )}

            <div className="space-y-2">
              <Label className="text-slate-300">
                تاریخ (اختیاری - برای پیش‌فرض خالی بگذارید)
              </Label>
              <PersianDatePicker
                value={formData.date}
                onChange={(date) => setFormData({ ...formData, date })}
                placeholder="برای پیش‌فرض خالی بگذارید"
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-300">زمان سانس *</Label>
              {formGeneratedSlots.length > 0 ? (
                <>
                  <Select
                    value={formData.sans || undefined}
                    onValueChange={(value) =>
                      setFormData({ ...formData, sans: value })
                    }
                  >
                    <SelectTrigger className="bg-dark-200 border-slate-700">
                      <SelectValue placeholder="انتخاب زمان" />
                    </SelectTrigger>
                    <SelectContent>
                      {formGeneratedSlots.map((time) => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500">
                    سانس‌ها بر اساس ساعات کاری مکان تولید شده‌اند
                  </p>
                </>
              ) : (
                <>
                  <Input
                    value={formData.sans}
                    onChange={(e) =>
                      setFormData({ ...formData, sans: e.target.value })
                    }
                    placeholder="مثال: 20:00"
                    className="bg-dark-200 border-slate-700"
                  />
                  <p className="text-xs text-slate-500">
                    زمان را به فرمت HH:MM وارد کنید
                  </p>
                </>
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
                سانس فعال است
              </Label>
            </div>

            <DialogFooter>
              <div className="flex items-center gap-3 w-full">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  className="flex-1"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  انصراف
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  {editingId ? "ذخیره تغییرات" : "افزودن سانس"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
