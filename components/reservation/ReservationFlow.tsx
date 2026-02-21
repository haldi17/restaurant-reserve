"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import axios from "axios"
import toast from "react-hot-toast"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import { PremiumStepIndicator } from "./PremiumStepIndicator"
import { cn } from "@/lib/utils/cn"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { TableSelector } from "./TableSelector"
import { FloorPlanViewer } from "./FloorPlanViewer"

type Step = "location" | "date" | "section" | "datetime" | "gueststable" | "confirm"

export function ReservationFlow() {
  const router = useRouter()
  const { user, sendOTP, verifyOTPNoRedirectAsync, isSendingOTP, isVerifyingOTPNoRedirect } = useAuth()
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
  const [step, setStep] = useState<Step>("location")
  const [selectedLocationId, setSelectedLocationId] = useState<string>("")
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    searchParams?.get("date") ? new Date(searchParams.get("date")!) : null
  )
  const [selectedSans, setSelectedSans] = useState<string>(searchParams?.get("sans") || "")
  const [guestCount, setGuestCount] = useState<number>(
    searchParams?.get("guests") ? parseInt(searchParams.get("guests")!) : 2
  )

  // Auto-advance to date step if params are provided
  useEffect(() => {
    if (selectedDate && selectedSans) {
      setStep("date")
    }
  }, [])
  const [selectedSectionId, setSelectedSectionId] = useState<string>("")
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [name, setName] = useState<string>(user?.name || "")
  const [guestNotes, setGuestNotes] = useState<string>("")
  const [promoCode, setPromoCode] = useState<string>("")
  const [loginPhone, setLoginPhone] = useState("")
  const [loginOtp, setLoginOtp] = useState("")
  const [loginStep, setLoginStep] = useState<"phone" | "otp">("phone")
  const [isTransitioning, setIsTransitioning] = useState(false)

  // Fetch locations first (needed for time slots query)
  const { data: locationsData } = useQuery({
    queryKey: ["locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations?active=1")
      return response.data.locations || []
    },
  })

  // Fetch available time slots dynamically with availability info
  // REQUIRES sectionId because closures are section-specific
  const { data: timeSlotsData, isLoading: isLoadingTimeSlots } = useQuery({
    queryKey: ["time-slots", selectedDate?.toISOString(), selectedLocationId, selectedSectionId],
    queryFn: async () => {
      if (!selectedDate || !selectedLocationId || !selectedSectionId) {
        return { timeSlots: [], timeSlotsWithAvailability: [] }
      }
      
      const params = new URLSearchParams()
      params.append("date", selectedDate.toISOString())
      params.append("locationId", selectedLocationId)
      params.append("sectionId", selectedSectionId)
      const response = await axios.get(`/api/time-slots?${params.toString()}`)
      return {
        timeSlots: response.data.timeSlots || [],
        timeSlotsWithAvailability: response.data.timeSlotsWithAvailability || []
      }
    },
    enabled: !!selectedDate && !!selectedLocationId && !!selectedSectionId, // Require date, location, AND section
  })

  // Filter to only show available slots (not closed)
  const timeSlotsWithAvailability = (timeSlotsData?.timeSlotsWithAvailability || []).filter(
    (slot: any) => slot.isAvailable && !slot.isClosed
  )
  const timeSlots = timeSlotsWithAvailability.map((slot: any) => slot.sans)

  // Fetch location floor plan (for section selection step)
  const { data: locationFloorPlanData } = useQuery({
    queryKey: ["location-floor-plan", selectedLocationId],
    queryFn: async () => {
      if (!selectedLocationId) return null
      const response = await axios.get(`/api/locations/${selectedLocationId}`)
      return response.data.location?.floorPlan || null
    },
    enabled: !!selectedLocationId,
  })

  // Fetch sections for selected location
  const { data: sectionsData } = useQuery({
    queryKey: ["sections", selectedLocationId],
    queryFn: async () => {
      if (!selectedLocationId) return []
      const response = await axios.get(
        `/api/sections?locationId=${selectedLocationId}`
      )
      return response.data.sections || []
    },
    enabled: !!selectedLocationId,
  })

  // Fetch section floor plan data (for table info display)
  const { data: sectionFloorPlanData } = useQuery({
    queryKey: ["section-floor-plan", selectedSectionId],
    queryFn: async () => {
      if (!selectedSectionId) return null
      const response = await axios.get(`/api/sections/${selectedSectionId}/floor-plan`)
      return {
        sectionFloorPlan: response.data.sectionFloorPlan,
        tables: response.data.tables || [],
      }
    },
    enabled: !!selectedSectionId,
  })

  // Fetch capacity for selected section
  const { data: capacityData } = useQuery({
    queryKey: ["capacity", selectedSectionId, selectedDate, selectedSans],
    queryFn: async () => {
      if (!selectedSectionId || !selectedDate || !selectedSans) return null
      const response = await axios.get(
        `/api/sections/${selectedSectionId}/capacity?date=${selectedDate.toISOString()}&sans=${selectedSans}`
      )
      return response.data
    },
    enabled: !!selectedSectionId && !!selectedDate && !!selectedSans,
  })

  // Fetch active event for selected date
  const { data: eventData } = useQuery({
    queryKey: ["event", selectedDate],
    queryFn: async () => {
      if (!selectedDate) return null
      const response = await axios.get("/api/events?active=1")
      const event = response.data.event
      if (event) {
        const eventDate = new Date(event.date)
        const selected = new Date(selectedDate)
        if (
          eventDate.toDateString() === selected.toDateString() &&
          event.isActive
        ) {
          return event
        }
      }
      return null
    },
    enabled: !!selectedDate,
  })

  // Calculate price (with sans)
  const { data: priceData } = useQuery({
    queryKey: [
      "price",
      selectedDate,
      guestCount,
      selectedSectionId,
      selectedSans,
      eventData?.id,
    ],
    queryFn: async () => {
      if (!selectedDate || !selectedSectionId) return null
      const response = await axios.post("/api/pricing/calculate", {
        date: selectedDate.toISOString(),
        guestCount,
        sectionId: selectedSectionId,
        sans: selectedSans || null,
        eventId: eventData?.id || null,
      })
      return response.data.price
    },
    enabled: !!selectedDate && !!selectedSectionId,
  })

  const createReservationMutation = useMutation({
    mutationFn: async () => {
      if (
        !selectedLocationId ||
        !selectedDate ||
        !selectedSans ||
        !selectedSectionId ||
        !name
      ) {
        throw new Error("تمام فیلدها الزامی است")
      }

      const response = await axios.post("/api/reservations", {
        locationId: selectedLocationId,
        date: selectedDate.toISOString(),
        sans: selectedSans,
        guestCount,
        sectionId: selectedSectionId,
        tableId: selectedTableId || null,
        name,
        eventId: eventData?.id || null,
        guestNotes: guestNotes.trim() || null,
        promoCode: promoCode.trim() || null,
      })
      return response.data
    },
    onSuccess: (data) => {
      toast.success("رزرو با موفقیت ثبت شد")
      router.push(`/reservation/${data.reservation.id}`)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ثبت رزرو")
    },
  })

  const handleNext = () => {
    setIsTransitioning(true)
    setTimeout(() => {
      if (step === "location" && selectedLocationId) {
        setStep("date")
      } else if (step === "date" && selectedDate) {
        setStep("section")
      } else if (step === "section" && selectedSectionId) {
        setStep("datetime")
      } else if (step === "datetime" && selectedDate && selectedSans) {
        setStep("gueststable")
      } else if (step === "gueststable" && guestCount > 0) {
        setStep("confirm")
      }
      setIsTransitioning(false)
    }, 300)
  }

  const handleBack = () => {
    setIsTransitioning(true)
    setTimeout(() => {
      if (step === "date") {
        setStep("location")
      } else if (step === "section") {
        setStep("date")
      } else if (step === "datetime") {
        setStep("section")
      } else if (step === "gueststable") {
        setStep("datetime")
      } else if (step === "confirm") {
        setStep("gueststable")
      }
      setIsTransitioning(false)
    }, 300)
  }

  const handleSubmit = () => {
    createReservationMutation.mutate()
  }

  const steps = [
    {
      id: "location",
      label: "مکان",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
    { 
      id: "date", 
      label: "تاریخ",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      )
    },
    { 
      id: "section", 
      label: "سکشن",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
        </svg>
      )
    },
    { 
      id: "datetime", 
      label: "سانس",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    { 
      id: "gueststable", 
      label: "مهمان و میز",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      )
    },
    { 
      id: "confirm", 
      label: "تایید",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
  ]

  const currentStepIndex = steps.findIndex((s) => s.id === step) + 1

  return (
    <div className="min-h-screen bg-dark-50 bg-gradient-mesh relative overflow-hidden">
      {/* Animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-radial-bronze rounded-full blur-3xl animate-float opacity-30" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-gradient-radial-blue rounded-full blur-3xl animate-float opacity-30" style={{ animationDelay: "2s" }} />
      </div>

      <div className="page-frame content-canvas relative z-10 pt-24 pb-12 lg:pt-28 lg:pb-16">
        <div className="mx-auto max-w-4xl">
          {/* Premium Step Indicator */}
          <div className="mb-16 animate-fade-in-down">
            <PremiumStepIndicator steps={steps} currentStep={currentStepIndex} />
          </div>

          {/* Main Card */}
          <Card variant="glass" className="glass-premium shadow-luxury animate-scale-in">
          <CardHeader className="border-b border-white/10 pb-8">
            <div className="text-center">
              <h1 className="h1-persian text-gradient-luxury mb-2 animate-pulse-glow">
                رزرو میز
              </h1>
              <p className="body text-slate-400 mt-2">تجربه‌ای لوکس و منحصر به فرد</p>
            </div>
          </CardHeader>
          
          <CardContent className="p-8 lg:p-12">
            <div className={cn("transition-all duration-500", {
              "opacity-0 scale-95": isTransitioning,
              "opacity-100 scale-100": !isTransitioning,
            })}>
              {/* Step 1: Location Selection */}
              {step === "location" && (
                <div className="space-y-8 animate-fade-in">
                  <div className="text-center">
                    <h3 className="h2-persian text-slate-100 mb-3">انتخاب مکان</h3>
                    <p className="body-large text-slate-400">مکان مورد نظر خود را انتخاب کنید</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {locationsData?.map((location: any, index: number) => (
                      <button
                        key={location.id}
                        onClick={() => setSelectedLocationId(location.id)}
                        className={cn(
                          "group relative rounded-2xl border-2 p-6 transition-all duration-300 text-right overflow-hidden",
                          {
                            "bg-gradient-bronze border-bronze-400 text-white shadow-bronze-premium scale-105 z-10": selectedLocationId === location.id,
                            "bg-dark-200/50 border-slate-700 text-slate-300 hover:border-bronze-500/50 hover:bg-dark-200 hover:scale-102": selectedLocationId !== location.id,
                          }
                        )}
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        {selectedLocationId === location.id && (
                          <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/20 to-transparent animate-gradient" />
                        )}
                        <div className="relative z-10">
                          <h4 className="h4 font-heading font-bold mb-2">{location.name}</h4>
                          {location.description && (
                            <p className="body text-slate-400">{location.description}</p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>

                  <Button
                    onClick={handleNext}
                    disabled={!selectedLocationId}
                    className="w-full h-16 text-lg shadow-bronze-premium hover:shadow-bronze-premium hover:scale-[1.02] transition-all duration-300"
                    size="lg"
                  >
                    ادامه به انتخاب تاریخ
                  </Button>
                </div>
              )}


              {/* Step 2: Date Selection */}
              {step === "date" && (
                <div className="space-y-8 animate-slide-in-right">
                  <div className="text-center">
                    <h3 className="h2-persian text-slate-100 mb-3">انتخاب تاریخ</h3>
                    <p className="body-large text-slate-400">تاریخ مورد نظر خود را انتخاب کنید</p>
                  </div>

                  {/* Date Selection */}
                  <div className="space-y-4">
                    <Label className="text-slate-300 text-lg">تاریخ *</Label>
                    <PersianDatePicker
                      value={selectedDate}
                      onChange={(date) => {
                        setSelectedDate(date)
                        setSelectedSans("") // Reset sans when date changes
                      }}
                      placeholder="تاریخ را انتخاب کنید"
                      className="w-full"
                      minDate={new Date()}
                    />
                    {selectedDate && (
                      <div className="glass-light rounded-xl border-2 border-bronze-500/30 p-4 text-center">
                        <p className="h4 font-heading font-bold text-bronze-400">
                          {format(selectedDate, "EEEE، d MMMM yyyy", { locale: faIR })}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4">
                    <Button 
                      variant="outline" 
                      onClick={handleBack} 
                      className="flex-1 h-14"
                    >
                      بازگشت
                    </Button>
                    <Button
                      onClick={handleNext}
                      disabled={!selectedDate}
                      className="flex-1 h-14 shadow-bronze-premium"
                      size="lg"
                    >
                      ادامه
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 3: Section Selection (with floor plan) */}
              {step === "section" && selectedDate && (
                <div className="space-y-8 animate-slide-in-right">
                  <div className="text-center">
                    <h3 className="h2-persian text-slate-100 mb-3">انتخاب سکشن</h3>
                    <p className="body-large text-slate-400">سکشن مورد نظر خود را بر اساس نوع دید و نقشه انتخاب کنید</p>
                  </div>

                  {/* Floor Plan Viewer */}
                  {locationFloorPlanData && (
                    <Card variant="glass" className="border-2 border-slate-700">
                      <CardContent className="p-6">
                        <FloorPlanViewer
                          data={locationFloorPlanData}
                          selectedSectionId={selectedSectionId}
                          onSectionSelect={setSelectedSectionId}
                          sections={sectionsData || []}
                          className="w-full h-[400px]"
                        />
                      </CardContent>
                    </Card>
                  )}

                  {/* Section List */}
                  <div className="grid grid-cols-1 gap-4">
                    {sectionsData?.map((section: any, index: number) => (
                      <button
                        key={section.id}
                        onClick={() => setSelectedSectionId(section.id)}
                        className={cn(
                          "group relative rounded-2xl border-2 p-6 text-right transition-all duration-300 hover:-translate-y-1 overflow-hidden",
                          {
                            "bg-gradient-bronze/20 border-bronze-500 shadow-bronze-premium scale-[1.02]": selectedSectionId === section.id,
                            "bg-dark-200/50 border-slate-700 hover:border-bronze-500/50 hover:shadow-elevation-4": selectedSectionId !== section.id,
                          }
                        )}
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                        {selectedSectionId === section.id && (
                          <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/10 to-transparent" />
                        )}
                        <div className="relative flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-3 flex-wrap">
                              <h4 className="h3 font-heading font-bold text-slate-100">
                                سکشن {section.name}
                              </h4>
                              {section.viewType && (
                                <Badge variant="outline" size="sm" className="border-bronze-500/50 text-bronze-300">
                                  {section.viewType}
                                </Badge>
                              )}
                              {section.isBestView && (
                                <Badge variant="outline" size="sm" className="border-amber-500/60 text-amber-300 bg-amber-500/10">
                                  بهترین دید
                                </Badge>
                              )}
                            </div>
                            {section.description && (
                              <p className="body text-slate-400 mb-4">{section.description}</p>
                            )}
                          </div>
                          {selectedSectionId === section.id && (
                            <div className="w-10 h-10 rounded-full bg-gradient-bronze flex items-center justify-center shadow-bronze-premium animate-scale-in-bounce">
                              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-4">
                    <Button variant="outline" onClick={handleBack} className="flex-1 h-14">
                      بازگشت
                    </Button>
                    <Button
                      onClick={handleNext}
                      disabled={!selectedSectionId}
                      className="flex-1 h-14 shadow-bronze-premium"
                      size="lg"
                    >
                      ادامه
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 4: Time Slot Selection */}
              {step === "datetime" && selectedDate && selectedSectionId && (
                <div className="space-y-8 animate-slide-in-right">
                  <div className="text-center">
                    <h3 className="h2-persian text-slate-100 mb-3">انتخاب سانس</h3>
                    <p className="body-large text-slate-400">سانس مورد نظر خود را انتخاب کنید</p>
                  </div>

                  {/* Time Slot Selection */}
                  <div className="space-y-4">
                    <Label className="text-slate-300 text-lg">سانس *</Label>
                    {isLoadingTimeSlots ? (
                      <div className="text-center py-8 text-slate-500">
                        <p>در حال بارگذاری سانس‌ها...</p>
                      </div>
                    ) : timeSlots.length === 0 && timeSlotsWithAvailability.length === 0 ? (
                      <div className="text-center py-8 text-slate-500">
                        <p>سانسی برای این تاریخ و سکشن در دسترس نیست</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                        {timeSlotsWithAvailability.length > 0 ? (
                          timeSlotsWithAvailability
                            .filter((slot: any) => slot.isAvailable && !slot.isClosed) // Only show available slots
                            .map((slot: any, index: number) => (
                              <button
                                key={slot.sans}
                                onClick={() => setSelectedSans(slot.sans)}
                                className={cn(
                                  "group relative rounded-2xl border-2 p-6 transition-all duration-300 font-heading font-bold text-xl overflow-hidden",
                                  {
                                    "bg-gradient-bronze border-bronze-400 text-white shadow-bronze-premium scale-105 z-10": selectedSans === slot.sans,
                                    "bg-dark-200/50 border-slate-700 text-slate-300 hover:border-bronze-500/50 hover:bg-dark-200 hover:scale-102": selectedSans !== slot.sans,
                                  }
                                )}
                                style={{ animationDelay: `${index * 50}ms` }}
                              >
                                {selectedSans === slot.sans && (
                                  <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/20 to-transparent animate-gradient" />
                                )}
                                <span className="relative z-10">{slot.sans}</span>
                              </button>
                            ))
                        ) : (
                          timeSlots.map((sans: string, index: number) => (
                            <button
                              key={sans}
                              onClick={() => setSelectedSans(sans)}
                              className={cn(
                                "group relative rounded-2xl border-2 p-6 transition-all duration-300 font-heading font-bold text-xl overflow-hidden",
                                {
                                  "bg-gradient-bronze border-bronze-400 text-white shadow-bronze-premium scale-105 z-10": selectedSans === sans,
                                  "bg-dark-200/50 border-slate-700 text-slate-300 hover:border-bronze-500/50 hover:bg-dark-200 hover:scale-102": selectedSans !== sans,
                                }
                              )}
                              style={{ animationDelay: `${index * 50}ms` }}
                            >
                              {selectedSans === sans && (
                                <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/20 to-transparent animate-gradient" />
                              )}
                              <span className="relative z-10">{sans}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4">
                    <Button 
                      variant="outline" 
                      onClick={handleBack} 
                      className="flex-1 h-14"
                    >
                      بازگشت
                    </Button>
                    <Button
                      onClick={handleNext}
                      disabled={!selectedSans}
                      className="flex-1 h-14 shadow-bronze-premium"
                      size="lg"
                    >
                      ادامه
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 5: Guests & Table Selection (Combined) */}
              {step === "gueststable" && selectedSectionId && selectedDate && selectedSans && (
                <div className="space-y-8 animate-slide-in-right">
                  <div className="text-center">
                    <h3 className="h2-persian text-slate-100 mb-3">تعداد مهمان و انتخاب میز</h3>
                    <p className="body-large text-slate-400">تعداد نفرات را مشخص و در صورت تمایل میز انتخاب کنید</p>
                  </div>

                  {/* Guest Count */}
                  <div className="space-y-4">
                    <Label className="text-slate-300 text-lg">تعداد مهمان *</Label>
                    <div className="flex items-center justify-center gap-8">
                      <Button
                        variant="outline"
                        size="xl"
                        onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
                        className="w-20 h-20 rounded-2xl text-3xl font-bold hover:scale-110 transition-transform"
                      >
                        −
                      </Button>
                      
                      <div className="text-center">
                        <div className="glass-light rounded-3xl border-2 border-bronze-500/30 p-8 min-w-[200px]">
                          <Input
                            type="number"
                            value={guestCount}
                            onChange={(e) =>
                              setGuestCount(Math.max(1, parseInt(e.target.value) || 1))
                            }
                            min={1}
                            className="text-center text-5xl font-heading font-bold h-auto border-0 bg-transparent p-0"
                          />
                          <p className="body-large text-slate-400 mt-2">نفر</p>
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        size="xl"
                        onClick={() => setGuestCount(guestCount + 1)}
                        className="w-20 h-20 rounded-2xl text-3xl font-bold hover:scale-110 transition-transform"
                      >
                        +
                      </Button>
                    </div>
                  </div>

                  {/* Table Selection - pass sectionId so TableSelector can fetch floor plan */}
                  <div className="space-y-4">
                    <Label className="text-slate-300 text-lg">انتخاب میز (اختیاری)</Label>
                    <TableSelector
                      sectionId={selectedSectionId}
                      selectedDate={selectedDate!}
                      selectedSans={selectedSans}
                      guestCount={guestCount}
                      selectedTableId={selectedTableId}
                      onTableSelect={setSelectedTableId}
                    />
                  </div>

                  {priceData && (
                    <Card variant="outlined" className="border-bronze-500/30 glass-light animate-scale-in-bounce">
                      <CardContent className="p-6">
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">حداقل رزرو به ازای هر نفر</span>
                            <span className="h4 font-heading font-semibold text-slate-200">
                              {priceData.minReservePerPerson.toLocaleString()} تومان
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">
                              حداقل سفارش به ازای هر نفر
                            </span>
                            <span className="h4 font-heading font-semibold text-slate-200">
                              {priceData.minOrderPerPerson.toLocaleString()} تومان
                            </span>
                          </div>
                          <div className="h-px bg-gradient-to-l from-transparent via-bronze-500/30 to-transparent" />
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">قیمت پایه به ازای هر نفر</span>
                            <span className="h3 font-heading font-bold text-gradient-bronze">
                              {priceData.basePerPerson.toLocaleString()} تومان
                            </span>
                          </div>
                          {priceData.eventPricePerPerson && (
                            <>
                              <div className="flex justify-between items-center">
                                <span className="body text-slate-400">قیمت رویداد به ازای هر نفر</span>
                                <span className="h4 font-heading font-semibold text-blue-400">
                                  {priceData.eventPricePerPerson.toLocaleString()} تومان
                                </span>
                              </div>
                              <div className="h-px bg-gradient-to-l from-transparent via-blue-500/30 to-transparent" />
                            </>
                          )}
                          <div className="flex justify-between items-center pt-2 border-t border-bronze-500/30">
                            <span className="h4 font-heading font-bold text-slate-100">جمع کل</span>
                            <span className="h2 font-heading font-bold text-gradient-bronze">
                              {priceData.finalAmount.toLocaleString()} تومان
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <div className="flex gap-4">
                    <Button variant="outline" onClick={handleBack} className="flex-1 h-14">
                      بازگشت
                    </Button>
                    <Button onClick={handleNext} className="flex-1 h-14 shadow-bronze-premium" size="lg">
                      ادامه
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 5: Confirmation */}
              {step === "confirm" && (
                <div className="space-y-8 animate-slide-in-right">
                  <div className="text-center">
                    <h3 className="h2-persian text-slate-100 mb-3">تایید اطلاعات</h3>
                    <p className="body-large text-slate-400">لطفا اطلاعات خود را بررسی و تایید کنید</p>
                  </div>

                  {/* Inline login when not authenticated */}
                  {!user && (
                    <Card variant="outlined" className="border-slate-700/50 bg-dark-200/30">
                      <CardHeader>
                        <CardTitle className="text-slate-100 text-lg">ورود / ثبت نام</CardTitle>
                        <CardDescription className="text-slate-400">
                          برای ثبت رزرو وارد شوید یا ثبت نام کنید
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {loginStep === "phone" ? (
                          <>
                            <div>
                              <Label className="text-slate-300">شماره موبایل (۱۱ رقم)</Label>
                              <Input
                                value={loginPhone}
                                onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                                placeholder="09xxxxxxxxx"
                                className="mt-1 h-12 bg-dark-200 border-slate-600"
                                maxLength={11}
                              />
                            </div>
                            <Button
                              onClick={() => {
                                if (loginPhone.length === 11) {
                                  sendOTP(loginPhone)
                                  setLoginStep("otp")
                                } else {
                                  toast.error("شماره موبایل باید ۱۱ رقم باشد")
                                }
                              }}
                              disabled={isSendingOTP || loginPhone.length !== 11}
                              className="w-full h-12"
                            >
                              {isSendingOTP ? "در حال ارسال..." : "ارسال کد تایید"}
                            </Button>
                          </>
                        ) : (
                          <>
                            <div>
                              <Label className="text-slate-300">کد تایید</Label>
                              <Input
                                value={loginOtp}
                                onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                placeholder="۶ رقم"
                                className="mt-1 h-12 bg-dark-200 border-slate-600"
                                maxLength={6}
                              />
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                onClick={() => setLoginStep("phone")}
                                className="flex-1 h-12"
                              >
                                تغییر شماره
                              </Button>
                              <Button
                                onClick={async () => {
                                  if (loginOtp.length === 6) {
                                    try {
                                      await verifyOTPNoRedirectAsync({ phone: loginPhone, code: loginOtp })
                                      setLoginOtp("")
                                    } catch (_) {
                                      // Error already shown by mutation
                                    }
                                  } else {
                                    toast.error("کد تایید ۶ رقم است")
                                  }
                                }}
                                disabled={isVerifyingOTPNoRedirect || loginOtp.length !== 6}
                                className="flex-1 h-12"
                              >
                                {isVerifyingOTPNoRedirect ? "در حال تایید..." : "تایید و ادامه"}
                              </Button>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {!user && (
                    <div className="flex justify-center">
                      <Button variant="outline" onClick={handleBack} className="h-12">
                        بازگشت
                      </Button>
                    </div>
                  )}

                  {/* Info form and summary - show when logged in */}
                  {user && (
                  <>
                  <div className="space-y-6">
                    <div>
                      <label className="label text-slate-300 block mb-3">نام و نام خانوادگی *</label>
                      <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="نام و نام خانوادگی"
                        required
                        className="h-14 text-lg"
                        leadingIcon={
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        }
                      />
                    </div>
                    <div>
                      <label className="label text-slate-300 block mb-3">درخواست خاص (اختیاری)</label>
                      <textarea
                        value={guestNotes}
                        onChange={(e) => setGuestNotes(e.target.value)}
                        placeholder="مثلاً: جشن تولد، میز کنار پنجره، محدودیت غذایی"
                        className="w-full min-h-[80px] rounded-xl border-2 border-slate-700 bg-dark-200/50 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:border-bronze-500 focus:outline-none"
                        rows={3}
                      />
                    </div>
                    <div>
                      <label className="label text-slate-300 block mb-3">کد تخفیف (اختیاری)</label>
                      <Input
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder="کد تخفیف را وارد کنید"
                        className="border-slate-700 bg-dark-200/50"
                      />
                    </div>

                    {/* Reservation Summary */}
                    <Card variant="outlined" className="border-slate-700/50 glass-light">
                      <CardContent className="p-6">
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">تاریخ</span>
                            <span className="body-large font-heading font-semibold text-slate-100">
                              {selectedDate &&
                                format(selectedDate, "EEEE، d MMMM yyyy", {
                                  locale: faIR,
                                })}
                            </span>
                          </div>
                          <div className="h-px bg-gradient-to-l from-transparent via-slate-700 to-transparent" />
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">سانس</span>
                            <span className="body-large font-heading font-semibold text-slate-100">{selectedSans}</span>
                          </div>
                          <div className="h-px bg-gradient-to-l from-transparent via-slate-700 to-transparent" />
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">تعداد مهمان</span>
                            <span className="body-large font-heading font-semibold text-slate-100">{guestCount} نفر</span>
                          </div>
                          <div className="h-px bg-gradient-to-l from-transparent via-slate-700 to-transparent" />
                          <div className="flex justify-between items-center">
                            <span className="body text-slate-400">سکشن</span>
                            <span className="body-large font-heading font-semibold text-slate-100">
                              {
                                sectionsData?.find(
                                  (s: any) => s.id === selectedSectionId
                                )?.name
                              }
                            </span>
                          </div>
                          {selectedTableId && sectionFloorPlanData?.tables?.find((t: any) => t.id === selectedTableId) && (
                            <>
                              <div className="h-px bg-gradient-to-l from-transparent via-slate-700 to-transparent" />
                              <div className="flex justify-between items-center">
                                <span className="body text-slate-400">میز</span>
                                <span className="body-large font-heading font-semibold text-bronze-400">
                                  {sectionFloorPlanData.tables.find((t: any) => t.id === selectedTableId)?.name}
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    {priceData && (
                      <Card variant="gradient" className="border-bronze-500/50 shadow-bronze-premium animate-scale-in-bounce">
                        <CardContent className="p-8">
                          <h4 className="h3 font-heading font-bold text-gradient-bronze mb-6 text-center">
                            خلاصه هزینه
                          </h4>
                          <div className="space-y-4">
                            <div className="flex justify-between items-center">
                              <span className="body text-slate-300">حداقل رزرو ({guestCount} نفر)</span>
                              <span className="h4 font-heading font-semibold text-slate-100">
                                {(priceData.minReservePerPerson * guestCount).toLocaleString()} تومان
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="body text-slate-300">
                                حداقل سفارش ({guestCount} نفر)
                              </span>
                              <span className="h4 font-heading font-semibold text-slate-100">
                                {(priceData.minOrderPerPerson * guestCount).toLocaleString()} تومان
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="body text-slate-300">قیمت پایه ({guestCount} نفر)</span>
                              <span className="h4 font-heading font-semibold text-bronze-400">
                                {priceData.totalBase.toLocaleString()} تومان
                              </span>
                            </div>
                            {priceData.eventPricePerPerson && (
                              <>
                                <div className="flex justify-between items-center">
                                  <span className="body text-slate-300">قیمت رویداد ({guestCount} نفر)</span>
                                  <span className="h4 font-heading font-semibold text-blue-400">
                                    {priceData.eventTotal?.toLocaleString()} تومان
                                  </span>
                                </div>
                                {eventData && (
                                  <Badge variant="blue" size="sm" className="w-full justify-center">
                                    رویداد: {eventData.name}
                                  </Badge>
                                )}
                              </>
                            )}
                            <div className="h-px bg-gradient-to-l from-transparent via-bronze-500/50 to-transparent my-6" />
                            <div className="flex justify-between items-center">
                              <span className="h3 font-heading font-bold text-gradient-bronze">جمع کل</span>
                              <span className="text-4xl font-heading font-black text-gradient-luxury">
                                {priceData.finalAmount.toLocaleString()}
                              </span>
                            </div>
                            <p className="text-center body-small text-slate-400 mt-2">تومان</p>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>

                  <div className="flex gap-4">
                    <Button variant="outline" onClick={handleBack} className="flex-1 h-16 text-lg">
                      بازگشت
                    </Button>
                    <Button
                      onClick={handleSubmit}
                      disabled={!name?.trim() || createReservationMutation.isPending}
                      isLoading={createReservationMutation.isPending}
                      className="flex-1 h-16 text-lg shadow-bronze-premium hover:scale-[1.02] transition-all duration-300"
                      size="lg"
                    >
                      ثبت رزرو و پرداخت
                    </Button>
                  </div>
                  </>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  )
}
