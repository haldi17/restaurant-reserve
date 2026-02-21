"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Calendar as CalendarIcon, ChevronRight, ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils/cn"
import { format, getDaysInMonth, startOfMonth, getDay, addMonths, subMonths, addDays, isSameDay, isSameMonth, isToday as isTodayJalali, getYear, getMonth, getDate } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface PersianDatePickerProps {
  value?: Date | null
  onChange?: (date: Date | null) => void
  placeholder?: string
  minDate?: Date
  maxDate?: Date
  disabled?: boolean
  error?: boolean
  success?: boolean
  className?: string
  leadingIcon?: React.ReactNode
  label?: string
  format?: string
}

const PersianDatePicker = React.forwardRef<HTMLDivElement, PersianDatePickerProps>(
  (
    {
      value,
      onChange,
      placeholder = "تاریخ را انتخاب کنید",
      minDate,
      maxDate,
      disabled,
      error,
      success,
      className,
      leadingIcon,
      label,
      format: dateFormat = "yyyy/MM/dd",
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false)
    const [currentMonth, setCurrentMonth] = React.useState(value || new Date())

    // Sync currentMonth when value prop changes (for editing scenarios)
    React.useEffect(() => {
      if (value) {
        // Normalize the value date to midnight to ensure consistent month calculation
        const normalizedValue = new Date(
          value.getFullYear(),
          value.getMonth(),
          value.getDate(),
          0, 0, 0, 0
        )
        setCurrentMonth(normalizedValue)
      }
    }, [value])

    // Calculate date range for fetching events (current month +/- 1 month for smooth navigation)
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = addMonths(monthStart, 1)
    const rangeStart = subMonths(monthStart, 1)
    const rangeEnd = addMonths(monthEnd, 1)

    // Helper to convert Date to YYYY-MM-DD string using local components
    const dateToLocalString = (date: Date): string => {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, "0")
      const day = String(date.getDate()).padStart(2, "0")
      return `${year}-${month}-${day}`
    }

    // Fetch events for the visible date range
    const { data: eventsData } = useQuery({
      queryKey: ["calendar-events", format(rangeStart, "yyyy-MM-dd"), format(rangeEnd, "yyyy-MM-dd")],
      queryFn: async () => {
        try {
          const response = await axios.get("/api/events/calendar", {
            params: {
              startDate: dateToLocalString(rangeStart),
              endDate: dateToLocalString(rangeEnd),
            },
          })
          return response.data.eventsByDate || {}
        } catch (error) {
          console.error("Failed to fetch calendar events:", error)
          return {}
        }
      },
      enabled: open, // Only fetch when calendar is open
      staleTime: 60000, // Cache for 1 minute
    })

    // Fetch holidays from public API
    const { data: holidaysData } = useQuery({
      queryKey: ["calendar-holidays"],
      queryFn: async () => {
        try {
          const response = await axios.get("/api/site-content/holidays")
          return response.data.holidaysByDate || {}
        } catch (error) {
          console.error("Failed to fetch holidays:", error)
          return {}
        }
      },
      enabled: open,
      staleTime: 300000, // Cache for 5 minutes (holidays don't change often)
    })

    const handleDateSelect = (date: Date) => {
      onChange?.(date)
      setOpen(false)
    }

    const isDateDisabled = (date: Date) => {
      if (disabled) return true
      // Compare by calendar day only so that "today" is selectable when minDate is today
      const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
      if (minDate) {
        const minDay = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate(), 0, 0, 0, 0)
        if (dayStart < minDay) return true
      }
      if (maxDate) {
        const maxDay = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate(), 0, 0, 0, 0)
        if (dayStart > maxDay) return true
      }
      return false
    }

    // Generate calendar days for current month
    // Normalize currentMonth to midnight to ensure consistent calculations
    const normalizedCurrentMonth = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      currentMonth.getDate(),
      0, 0, 0, 0
    )
    const calendarMonthStart = startOfMonth(normalizedCurrentMonth)
    const daysInMonth = getDaysInMonth(normalizedCurrentMonth)
    
    // IMPORTANT: getDay() from date-fns-jalali returns Gregorian weekday (0=Sunday), not Jalali weekday (0=Saturday)
    // Convert Gregorian weekday to Jalali weekday: jalaliWeekday = (gregorianWeekday + 1) % 7
    // Gregorian: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
    // Jalali:    0=Sat, 1=Sun, 2=Mon, 3=Tue, 4=Wed, 5=Thu, 6=Fri
    const gregorianWeekday = getDay(calendarMonthStart)
    const startDayOfWeek = (gregorianWeekday + 1) % 7
    const normalizedMonthStart = new Date(
      calendarMonthStart.getFullYear(),
      calendarMonthStart.getMonth(),
      calendarMonthStart.getDate(),
      0, 0, 0, 0
    )
    
    // Generate calendar days
    const calendarDays: (Date | null)[] = []
    
    // Add empty cells for days before month starts
    for (let i = 0; i < startDayOfWeek; i++) {
      calendarDays.push(null)
    }
    
    // Add days of the month using addDays to properly handle Jalali dates
    // CRITICAL: addDays preserves the time component, which can cause timezone issues
    // We need to extract the date components from the result of addDays, then create a new Date
    // at midnight local time to ensure correct date matching
    for (let day = 1; day <= daysInMonth; day++) {
      const date = addDays(normalizedMonthStart, day - 1)
      // Extract date components directly from the result (these are correct for the Jalali date)
      // Then create a new Date at midnight local time to avoid timezone issues
      const year = date.getFullYear()
      const month = date.getMonth()
      const dayOfMonth = date.getDate()
      const normalizedDate = new Date(year, month, dayOfMonth, 0, 0, 0, 0)
      calendarDays.push(normalizedDate)
    }

    // Helper function to get date key (YYYY-MM-DD) from a Date object
    const getDateKey = (date: Date): string => {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, "0")
      const day = String(date.getDate()).padStart(2, "0")
      return `${year}-${month}-${day}`
    }

    // Helper function to check if a date has events
    const getEventsForDate = (date: Date): any[] => {
      const dateKey = getDateKey(date)
      return eventsData?.[dateKey] || []
    }

    // Helper function to check if a date has holidays
    const getHolidaysForDate = (date: Date): any[] => {
      const dateKey = getDateKey(date)
      return holidaysData?.[dateKey] || []
    }

    const monthNames = [
      "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
      "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
    ]

    const weekDays = ["ش", "ی", "د", "س", "چ", "پ", "ج"]

    const handlePrevMonth = () => {
      setCurrentMonth(subMonths(currentMonth, 1))
    }

    const handleNextMonth = () => {
      setCurrentMonth(addMonths(currentMonth, 1))
    }

    return (
      <div className={cn("w-full space-y-2", className)} ref={ref}>
        {label && (
          <label className="text-sm font-medium text-slate-300 block">{label}</label>
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              dir="rtl"
              className={cn(
                "group relative flex h-11 w-full items-center justify-between rounded-md border px-3 text-sm transition-colors",
                "bg-dark-200/80 backdrop-blur-sm hover:bg-dark-200",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze-500/60 focus-visible:ring-offset-0",
                "disabled:cursor-not-allowed disabled:opacity-50",
                {
                  "border-slate-700 text-slate-100": !error && !success,
                  "border-error-500 text-error-200 focus-visible:ring-error-500/50": error,
                  "border-success-500 text-success-200 focus-visible:ring-success-500/50": success,
                }
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                {leadingIcon && (
                  <span className="text-slate-400 pointer-events-none">
                    {leadingIcon}
                  </span>
                )}
                <span className={cn("truncate text-right", !value && "text-slate-500")}>
                  {value ? format(value, dateFormat, { locale: faIR }) : placeholder}
                </span>
              </div>
              <span className="pointer-events-none shrink-0 rounded-md bg-dark-300/70 p-1.5 text-slate-400 transition-colors group-hover:text-slate-200">
                <CalendarIcon className="h-4 w-4" />
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-88 border border-slate-700/80 bg-dark-200/95 p-0 shadow-2xl backdrop-blur-xl"
            align="end"
            side="bottom"
            sideOffset={8}
          >
            <div className="rounded-md" dir="rtl">
              <div className="border-b border-slate-700/70 p-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-dark-300 hover:text-slate-100"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div className="text-sm font-semibold text-slate-100">
                    {monthNames[getMonth(currentMonth)]} {getYear(currentMonth)}
                  </div>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-dark-300 hover:text-slate-100"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {(eventsData && Object.keys(eventsData).length > 0) || (holidaysData && Object.keys(holidaysData).length > 0) ? (
                <div className="flex items-center justify-center gap-4 border-b border-slate-700/70 px-4 py-2 text-[11px] text-slate-400 flex-wrap">
                  {(eventsData && Object.keys(eventsData).length > 0) && (
                    <div className="flex items-center gap-1.5">
                      <div className="h-1.5 w-1.5 rounded-full bg-bronze-400" />
                      <span>رویداد</span>
                    </div>
                  )}
                  {holidaysData && Object.values(holidaysData).some((holidays: any) => 
                    Array.isArray(holidays) && holidays.some((h: any) => h.isDayOff !== false)
                  ) && (
                    <div className="flex items-center gap-1.5">
                      <div className="h-1.5 w-1.5 rounded-full bg-red-400" />
                      <span>تعطیل</span>
                    </div>
                  )}
                  {holidaysData && Object.values(holidaysData).some((holidays: any) => 
                    Array.isArray(holidays) && holidays.some((h: any) => h.isDayOff === false)
                  ) && (
                    <div className="flex items-center gap-1.5">
                      <div className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                      <span>مناسبت مهم</span>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="p-4">
                <div className="mb-2 grid grid-cols-7 gap-1.5">
                  {weekDays.map((day) => (
                    <div
                      key={day}
                      className="flex h-8 items-center justify-center text-xs font-medium text-slate-500"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {calendarDays.map((date, index) => {
                    if (!date) {
                      return <div key={`empty-${index}`} className="h-10 w-10" />
                    }

                    const isSelected = value && isSameDay(date, value)
                    const isToday = isTodayJalali(date)
                    const isDisabled = isDateDisabled(date)
                    const isCurrentMonth = isSameMonth(date, currentMonth)
                    const eventsForDate = getEventsForDate(date)
                    const holidaysForDate = getHolidaysForDate(date)
                    const hasEvent = eventsForDate.length > 0
                    const hasHoliday = holidaysForDate.length > 0
                    // Check if any holiday is an actual day off
                    const hasDayOff = holidaysForDate.some((h: any) => h.isDayOff !== false)
                    const hasImportantDay = holidaysForDate.some((h: any) => h.isDayOff === false)

                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => !isDisabled && handleDateSelect(date)}
                        disabled={isDisabled}
                        className={cn(
                          "relative inline-flex h-10 w-10 items-center justify-center rounded-md text-sm font-medium transition-colors",
                          {
                            "bg-bronze-500 text-dark-900 hover:bg-bronze-400": isSelected,
                            "ring-1 ring-blue-400/80": isToday && !isSelected,
                            "text-slate-500": !isCurrentMonth,
                            "text-slate-200 hover:bg-dark-300": !isSelected && !isDisabled && isCurrentMonth,
                            "cursor-not-allowed text-slate-600": isDisabled,
                            "font-semibold": hasDayOff && !isSelected,
                            "bg-red-500/20 border border-red-500/50": hasDayOff && !isSelected && isCurrentMonth,
                            "bg-orange-500/15 border border-orange-500/40": hasImportantDay && !hasDayOff && !isSelected && isCurrentMonth,
                          }
                        )}
                        title={
                          hasEvent
                            ? `رویداد: ${eventsForDate.map((e) => e.name || e.heroTitle).join(", ")}`
                            : hasHoliday
                            ? `${hasDayOff ? "تعطیل" : "مناسبت مهم"}: ${holidaysForDate.map((h: any) => h.name || h.title).join(", ")}`
                            : undefined
                        }
                      >
                        <span>{getDate(date)}</span>
                        <span className="absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5">
                          {hasEvent && <span className="h-1 w-1 rounded-full bg-bronze-400" />}
                          {hasDayOff && <span className="h-1 w-1 rounded-full bg-red-400" title="تعطیل" />}
                          {hasImportantDay && !hasDayOff && <span className="h-1 w-1 rounded-full bg-orange-400" title="مناسبت مهم" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    )
  }
)
PersianDatePicker.displayName = "PersianDatePicker"

export { PersianDatePicker }
