"use client"

import * as React from "react"
import { Clock, Calendar } from "lucide-react"
import { OpeningHours, TimeRange } from "@/lib/time-slots/generator"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { cn } from "@/lib/utils/cn"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export interface OpeningHoursDisplayProps {
  openingHours: OpeningHours | null | undefined
  className?: string
  showTitle?: boolean
  compact?: boolean
  variant?: "default" | "card"
}

const dayNames = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
  "شنبه",
]

export function OpeningHoursDisplay({
  openingHours,
  className,
  showTitle = true,
  compact = false,
  variant = "default",
}: OpeningHoursDisplayProps) {
  if (!openingHours) {
    const emptyContent = (
      <div className="text-slate-400 text-sm">
        ساعات کاری تعریف نشده است
      </div>
    )
    
    if (variant === "card") {
      return (
        <Card className={cn("glass-premium border-2 border-slate-700/50", className)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-bronze-400" />
              ساعات کاری
            </CardTitle>
          </CardHeader>
          <CardContent>{emptyContent}</CardContent>
        </Card>
      )
    }
    
    return <div className={cn(className)}>{emptyContent}</div>
  }

  const defaultRanges = openingHours.default || []
  const daySpecificHours = openingHours.days || {}
  const dateSpecificHours = openingHours.dates || {}

  // Check if we have any special hours
  const hasDaySpecific = Object.keys(daySpecificHours).length > 0
  const hasDateSpecific = Object.keys(dateSpecificHours).length > 0
  const hasSpecialHours = hasDaySpecific || hasDateSpecific

  const formatTimeRanges = (ranges: TimeRange[]): string => {
    if (ranges.length === 0) return "بسته"
    return ranges
      .map((range) => `${range.open} - ${range.close}`)
      .join(" و ")
  }

  const content = (
    <div className={cn("space-y-4 min-w-0", variant === "card" && "p-0")}>
      {showTitle && variant !== "card" && (
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-bronze-400 shrink-0" />
          <h3 className="text-lg font-semibold text-slate-100">ساعات کاری</h3>
        </div>
      )}

      {/* Default Hours */}
      {defaultRanges.length > 0 && (
        <div className="space-y-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-2 h-2 rounded-full bg-bronze-400 shrink-0" />
            <span className="text-sm font-medium text-slate-300 min-w-0 truncate">
              ساعات پیش‌فرض (همه روزها)
            </span>
          </div>
          <div className={cn("space-y-1 min-w-0", compact ? "pr-0" : "pr-6")}>
            {defaultRanges.map((range, index) => (
              <div
                key={index}
                className="flex items-center gap-3 text-slate-200 min-w-0 flex-wrap"
              >
                <span className="text-sm font-mono shrink-0">{range.open}</span>
                <span className="text-slate-500 shrink-0">تا</span>
                <span className="text-sm font-mono shrink-0">{range.close}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Day-Specific Hours */}
      {hasDaySpecific && (
        <div className="space-y-3 border-t border-slate-700/50 pt-4 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="text-sm font-medium text-slate-300 min-w-0 truncate">
              ساعات خاص روزهای هفته
            </span>
          </div>
          <div className="space-y-2 min-w-0">
            {Object.keys(daySpecificHours)
              .sort((a, b) => parseInt(a) - parseInt(b))
              .map((dayKey) => {
                const day = parseInt(dayKey)
                const ranges = daySpecificHours[day]
                return (
                  <div
                    key={day}
                    className={cn(
                      "flex items-start gap-2 sm:gap-4 bg-slate-800/30 rounded-lg p-3 min-w-0 overflow-hidden",
                      compact ? "pr-0 flex-wrap" : "pr-6"
                    )}
                  >
                    <div className={cn(compact ? "min-w-0 shrink-0" : "min-w-[100px]")}>
                      <span className="text-sm font-semibold text-slate-200 whitespace-nowrap">
                        {dayNames[day]}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      {ranges.map((range, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-2 sm:gap-3 text-slate-300 min-w-0 flex-wrap"
                        >
                          <span className="text-sm font-mono shrink-0">{range.open}</span>
                          <span className="text-slate-500 text-xs shrink-0">تا</span>
                          <span className="text-sm font-mono shrink-0">{range.close}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      )}

      {/* Date-Specific Hours */}
      {hasDateSpecific && (
        <div className="space-y-3 border-t border-slate-700/50 pt-4 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-bronze-400 shrink-0" />
            <span className="text-sm font-medium text-slate-300 min-w-0 truncate">
              ساعات خاص برای تاریخ‌های مشخص
            </span>
          </div>
          <div className="space-y-2 min-w-0">
            {Object.keys(dateSpecificHours)
              .sort()
              .map((dateKey) => {
                const ranges = dateSpecificHours[dateKey]
                const date = new Date(dateKey + "T00:00:00")
                return (
                  <div
                    key={dateKey}
                    className={cn(
                      "flex items-start gap-2 sm:gap-4 bg-slate-800/30 rounded-lg p-3 min-w-0 overflow-hidden",
                      compact ? "pr-0 flex-wrap" : "pr-6"
                    )}
                  >
                    <div className={cn(compact ? "min-w-0 shrink-0" : "min-w-[140px]")}>
                      <Badge
                        variant="bronze"
                        style="subtle"
                        size="sm"
                        className="text-xs whitespace-nowrap max-w-full truncate"
                      >
                        {format(date, "d MMMM yyyy", { locale: faIR })}
                      </Badge>
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      {ranges.map((range, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-2 sm:gap-3 text-slate-300 min-w-0 flex-wrap"
                        >
                          <span className="text-sm font-mono shrink-0">{range.open}</span>
                          <span className="text-slate-500 text-xs shrink-0">تا</span>
                          <span className="text-sm font-mono shrink-0">{range.close}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      )}

      {/* Weekly Schedule View */}
      {!hasSpecialHours && defaultRanges.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-sm font-medium text-slate-300 mb-3">
            برنامه هفتگی
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
            {dayNames.map((dayName, index) => {
              const dayRanges = daySpecificHours[index] || defaultRanges
              return (
                <div
                  key={index}
                  className={cn(
                    "p-3 rounded-lg border-2 transition-all",
                    daySpecificHours[index]
                      ? "bg-blue-500/10 border-blue-500/30"
                      : "bg-slate-800/30 border-slate-700/50"
                  )}
                >
                  <div className="text-xs font-semibold text-slate-300 mb-2 text-center">
                    {dayName}
                  </div>
                  <div className="space-y-1">
                    {dayRanges.map((range, rangeIndex) => (
                      <div
                        key={rangeIndex}
                        className="text-center text-xs text-slate-200"
                      >
                        <span className="font-mono">{range.open}</span>
                        <span className="text-slate-500 mx-1">-</span>
                        <span className="font-mono">{range.close}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )

  if (variant === "card") {
    return (
      <Card className={cn("glass-premium border-2 border-slate-700/50", className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-bronze-400" />
            ساعات کاری
          </CardTitle>
        </CardHeader>
        <CardContent>{content}</CardContent>
      </Card>
    )
  }

  return <div className={cn(className)}>{content}</div>
}
