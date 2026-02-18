"use client"

import * as React from "react"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils/cn"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"

export interface TimePickerProps {
  value?: string // Format: "HH:MM" (24-hour format)
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  error?: boolean
  success?: boolean
  className?: string
  label?: string
}

const TimePicker = React.forwardRef<HTMLButtonElement, TimePickerProps>(
  (
    {
      value,
      onChange,
      placeholder = "انتخاب زمان",
      disabled,
      error,
      success,
      className,
      label,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false)
    const [hour, setHour] = React.useState<string>("")
    const [minute, setMinute] = React.useState<string>("")

    // Parse value when it changes
    React.useEffect(() => {
      if (value) {
        const [h, m] = value.split(":")
        setHour(h || "")
        setMinute(m || "")
      } else {
        setHour("")
        setMinute("")
      }
    }, [value])

    // Generate hour options (00-23)
    const hours = Array.from({ length: 24 }, (_, i) =>
      String(i).padStart(2, "0")
    )

    // Generate minute options (00, 15, 30, 45 or 00-59)
    const minutes = Array.from({ length: 60 }, (_, i) =>
      String(i).padStart(2, "0")
    )

    const handleHourChange = (h: string) => {
      setHour(h)
      if (minute) {
        onChange?.(`${h}:${minute}`)
      }
    }

    const handleMinuteChange = (m: string) => {
      setMinute(m)
      if (hour) {
        onChange?.(`${hour}:${m}`)
      }
    }

    const handleClear = () => {
      setHour("")
      setMinute("")
      onChange?.("")
    }

    const displayValue = value ? value : ""

    return (
      <div className={cn("w-full space-y-2", className)}>
        {label && (
          <label className="text-sm font-medium text-slate-300 block">
            {label}
          </label>
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              ref={ref}
              disabled={disabled}
              dir="rtl"
              className={cn(
                "group relative flex h-12 w-full items-center justify-between rounded-xl border-2 px-4 text-base transition-all duration-200",
                "bg-dark-200/80 backdrop-blur-sm hover:bg-dark-200",
                "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-offset-2 focus-visible:ring-offset-dark-50",
                "disabled:cursor-not-allowed disabled:opacity-50",
                {
                  // Default state
                  "border-slate-700 text-slate-100 focus-visible:border-bronze-500 focus-visible:ring-bronze-500/20":
                    !error && !success,
                  // Error state
                  "border-error-500 text-error-200 focus-visible:ring-error-500/20":
                    error,
                  // Success state
                  "border-success-500 text-success-200 focus-visible:ring-success-500/20":
                    success,
                }
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-slate-400 pointer-events-none">
                  <Clock className="h-4 w-4" />
                </span>
                <span
                  className={cn(
                    "truncate text-right",
                    !displayValue && "text-slate-500"
                  )}
                >
                  {displayValue || placeholder}
                </span>
              </div>
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-auto p-0 bg-slate-800 border-2 border-slate-700 rounded-xl shadow-lg"
            align="start"
            dir="rtl"
          >
            <div className="p-4">
              <div className="flex items-center gap-4">
                {/* Hour Selector */}
                <div className="flex flex-col items-center gap-2">
                  <label className="text-xs font-medium text-slate-400 mb-1">
                    ساعت
                  </label>
                  <div className="flex flex-col gap-1 max-h-64 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-slate-800">
                    {hours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleHourChange(h)}
                        className={cn(
                          "w-14 h-10 rounded-lg text-sm font-medium transition-all duration-200",
                          "hover:bg-bronze-500/20 hover:text-bronze-300 hover:scale-105",
                          hour === h
                            ? "bg-gradient-to-br from-bronze-500 to-bronze-600 text-slate-900 font-bold shadow-lg scale-105"
                            : "text-slate-300 bg-slate-700/50"
                        )}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Separator */}
                <div className="flex items-center h-64">
                  <span className="text-3xl font-bold text-bronze-400">:</span>
                </div>

                {/* Minute Selector */}
                <div className="flex flex-col items-center gap-2">
                  <label className="text-xs font-medium text-slate-400 mb-1">
                    دقیقه
                  </label>
                  <div className="flex flex-col gap-1 max-h-64 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-slate-800">
                    {minutes.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleMinuteChange(m)}
                        className={cn(
                          "w-14 h-10 rounded-lg text-sm font-medium transition-all duration-200",
                          "hover:bg-bronze-500/20 hover:text-bronze-300 hover:scale-105",
                          minute === m
                            ? "bg-gradient-to-br from-bronze-500 to-bronze-600 text-slate-900 font-bold shadow-lg scale-105"
                            : "text-slate-300 bg-slate-700/50"
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 mt-4 pt-4 border-t border-slate-700">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClear}
                  className="flex-1"
                >
                  پاک کردن
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setOpen(false)}
                  className="flex-1 bg-gradient-to-br from-bronze-500 to-bronze-600 hover:from-bronze-400 hover:to-bronze-500"
                >
                  تایید
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    )
  }
)
TimePicker.displayName = "TimePicker"

export { TimePicker }
