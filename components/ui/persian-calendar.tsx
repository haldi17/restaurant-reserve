"use client"

import * as React from "react"
import { cn } from "@/lib/utils/cn"
import { ChevronRight, ChevronLeft } from "lucide-react"
import { format, getDaysInMonth, startOfMonth, getDay, addMonths, subMonths, addDays, isSameDay, isSameMonth, isToday as isTodayJalali, getYear, getMonth, getDate } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"

export interface PersianCalendarProps {
  value?: Date | null
  onChange?: (date: Date | null) => void
  minDate?: Date
  maxDate?: Date
  disabled?: boolean
  className?: string
  highlightDates?: Date[]
  showTodayButton?: boolean
  format?: string
}

const PersianCalendar = React.forwardRef<HTMLDivElement, PersianCalendarProps>(
  (
    {
      value,
      onChange,
      minDate,
      maxDate,
      disabled,
      className,
      highlightDates = [],
      showTodayButton = true,
      format: dateFormat = "yyyy/MM/dd",
      ...props
    },
    ref
  ) => {
    const [currentMonth, setCurrentMonth] = React.useState(value || new Date())

    const handleDateSelect = (date: Date) => {
      if (!disabled) {
        onChange?.(date)
      }
    }

    const isDateDisabled = (date: Date) => {
      if (disabled) return true
      if (minDate && date < minDate) return true
      if (maxDate && date > maxDate) return true
      return false
    }

    const isDateHighlighted = (date: Date) => {
      return highlightDates.some((highlightDate) => isSameDay(date, highlightDate))
    }

    const [currentMonth, setCurrentMonth] = React.useState(value || new Date())

    const monthStart = startOfMonth(currentMonth)
    const daysInMonth = getDaysInMonth(currentMonth)
    const startDayOfWeek = getDay(monthStart)
    
    // Generate calendar days
    const calendarDays: (Date | null)[] = []
    
    // Add empty cells for days before month starts
    for (let i = 0; i < startDayOfWeek; i++) {
      calendarDays.push(null)
    }
    
    // Add days of the month using addDays to properly handle Jalali dates
    for (let day = 1; day <= daysInMonth; day++) {
      const date = addDays(monthStart, day - 1)
      calendarDays.push(date)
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

    const handleToday = () => {
      const today = new Date()
      setCurrentMonth(today)
      if (!isDateDisabled(today)) {
        onChange?.(today)
      }
    }

    return (
      <div
        ref={ref}
        className={cn(
          "persian-calendar-container rounded-2xl bg-dark-200 border-2 border-slate-700 p-6 shadow-luxury",
          "backdrop-blur-xl bg-gradient-to-br from-dark-200/95 to-dark-100/95",
          className
        )}
        {...props}
      >
        {/* Calendar Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={handlePrevMonth}
            disabled={disabled}
            className="p-2 rounded-lg hover:bg-dark-300 transition-colors text-bronze-500 hover:text-bronze-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="text-center">
            <div className="h3-persian text-slate-100">
              {monthNames[getMonth(currentMonth)]} {getYear(currentMonth)}
            </div>
          </div>
          <button
            onClick={handleNextMonth}
            disabled={disabled}
            className="p-2 rounded-lg hover:bg-dark-300 transition-colors text-bronze-500 hover:text-bronze-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Week Days */}
        <div className="grid grid-cols-7 gap-2 mb-4">
          {weekDays.map((day) => (
            <div
              key={day}
              className="text-center text-sm font-semibold text-slate-400 py-2"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 gap-2">
          {calendarDays.map((date, index) => {
            if (!date) {
              return <div key={`empty-${index}`} className="aspect-square" />
            }

            const isSelected = value && isSameDay(date, value)
            const isToday = isTodayJalali(date)
            const isDisabled = isDateDisabled(date)
            const isCurrentMonth = isSameMonth(date, currentMonth)
            const isHighlighted = isDateHighlighted(date)

            return (
              <button
                key={index}
                onClick={() => handleDateSelect(date)}
                disabled={isDisabled}
                className={cn(
                  "aspect-square rounded-lg flex items-center justify-center text-sm font-medium transition-all duration-200",
                  {
                    "bg-gradient-bronze text-dark-900 font-bold shadow-bronze-glow": isSelected,
                    "border-2 border-blue-500 text-blue-400": isToday && !isSelected,
                    "ring-2 ring-bronze-400 ring-offset-2 ring-offset-dark-200": isHighlighted && !isSelected,
                    "text-slate-400 opacity-50 cursor-not-allowed": isDisabled,
                    "text-slate-300 hover:bg-dark-300 hover:text-slate-100": !isSelected && !isDisabled && isCurrentMonth,
                    "text-slate-600": !isCurrentMonth,
                  }
                )}
              >
                {getDate(date)}
              </button>
            )
          })}
        </div>

        {/* Today Button */}
        {showTodayButton && (
          <div className="mt-6 pt-6 border-t border-slate-700">
            <button
              onClick={handleToday}
              disabled={disabled}
              className="w-full py-2 px-4 rounded-lg bg-bronze-500/10 hover:bg-bronze-500/20 text-bronze-400 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              امروز
            </button>
          </div>
        )}
      </div>
    )
  }
)
PersianCalendar.displayName = "PersianCalendar"

export { PersianCalendar }
