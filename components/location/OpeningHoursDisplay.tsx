"use client"

import * as React from "react"
import { Clock, Calendar, Info } from "lucide-react"
import { OpeningHours, TimeRange } from "@/lib/time-slots/generator"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { cn } from "@/lib/utils/cn"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface OpeningHoursDisplayProps {
  openingHours: OpeningHours | null | undefined
  className?: string
  showTitle?: boolean
  compact?: boolean
  variant?: "default" | "card"
}

// 0=Sunday … 6=Saturday (JS getDay). Used for data key (daySpecificHours[day]).
const dayNames = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
  "شنبه",
]
// Persian calendar: week starts Saturday. Display order = [Sat, Sun, Mon, …, Fri] → data indices.
const persianWeekOrder = [6, 0, 1, 2, 3, 4, 5]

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

      {/* Weekly Schedule: Shadcn-style popover so content is fully visible */}
      {!hasSpecialHours && defaultRanges.length > 0 && (
        <div className="mt-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-between gap-2 text-slate-300 hover:text-slate-100 hover:bg-slate-800/50"
              >
                <span className="text-sm font-medium">برنامه هفتگی</span>
                <Info className="w-4 h-4 shrink-0 text-slate-500" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              sideOffset={8}
              className="z-200 w-[90vw] max-w-[560px] rounded-2xl border-2 border-slate-600 p-6 shadow-2xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
              style={{ backgroundColor: "#1E2A47" }}
            >
              <div className="text-base font-semibold text-slate-100 mb-4">برنامه هفتگی</div>
              <div className="space-y-3 max-h-[70vh] overflow-y-auto">
                {persianWeekOrder.map((dataIndex) => {
                  const dayName = dayNames[dataIndex]
                  const dayRanges = daySpecificHours[dataIndex] || defaultRanges
                  return (
                    <div
                      key={dataIndex}
                      className={cn(
                        "flex items-start gap-4 rounded-lg border-2 p-3 min-h-[52px]",
                        daySpecificHours[dataIndex]
                          ? "bg-blue-500/10 border-blue-500/30"
                          : "bg-slate-800/40 border-slate-700/50"
                      )}
                    >
                      <div className="w-24 shrink-0 text-sm font-semibold text-slate-200 pt-0.5">
                        {dayName}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-wrap gap-x-4 gap-y-2">
                        {dayRanges.map((range, rangeIndex) => (
                          <div
                            key={rangeIndex}
                            className="flex items-center gap-1.5 text-sm text-slate-200 leading-relaxed"
                          >
                            <span className="font-mono">{range.open}</span>
                            <span className="text-slate-500">–</span>
                            <span className="font-mono">{range.close}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </PopoverContent>
          </Popover>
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
