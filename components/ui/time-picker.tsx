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

function pad2(n: string | number | undefined): string {
  if (n === undefined || n === null || n === "") return ""
  const num = Number.parseInt(String(n), 10)
  if (Number.isNaN(num)) return ""
  return String(num).padStart(2, "0")
}

function parseTime(value?: string): { hour: string; minute: string } {
  if (!value) return { hour: "", minute: "" }
  const [h, m] = value.split(":")
  return { hour: pad2(h), minute: pad2(m) }
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"))

function useWheelScroll(ref: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  React.useEffect(() => {
    if (!enabled) return

    let detach: (() => void) | undefined
    let raf = 0
    let tries = 0

    const attach = () => {
      const el = ref.current
      if (!el) {
        if (tries++ < 20) raf = window.requestAnimationFrame(attach)
        return
      }
      const onWheel = (e: WheelEvent) => {
        e.preventDefault()
        e.stopPropagation()
        el.scrollTop += e.deltaY
      }
      el.addEventListener("wheel", onWheel, { passive: false })
      detach = () => el.removeEventListener("wheel", onWheel)
    }

    attach()
    return () => {
      window.cancelAnimationFrame(raf)
      detach?.()
    }
  }, [ref, enabled])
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
    const parsed = parseTime(value)
    const [hour, setHour] = React.useState(parsed.hour)
    const [minute, setMinute] = React.useState(parsed.minute)
    const hourListRef = React.useRef<HTMLDivElement>(null)
    const minuteListRef = React.useRef<HTMLDivElement>(null)

    useWheelScroll(hourListRef, open)
    useWheelScroll(minuteListRef, open)

    React.useEffect(() => {
      const next = parseTime(value)
      setHour(next.hour)
      setMinute(next.minute)
    }, [value])

    // Scroll selected hour/minute into view when the popover opens
    React.useEffect(() => {
      if (!open) return
      const id = window.requestAnimationFrame(() => {
        hourListRef.current
          ?.querySelector<HTMLElement>('[data-selected="true"]')
          ?.scrollIntoView({ block: "center", inline: "nearest" })
        minuteListRef.current
          ?.querySelector<HTMLElement>('[data-selected="true"]')
          ?.scrollIntoView({ block: "center", inline: "nearest" })
      })
      return () => window.cancelAnimationFrame(id)
    }, [open, hour, minute])

    const handleHourChange = (h: string) => {
      setHour(h)
      if (minute) onChange?.(`${h}:${minute}`)
    }

    const handleMinuteChange = (m: string) => {
      setMinute(m)
      if (hour) onChange?.(`${hour}:${m}`)
    }

    const handleClear = () => {
      setHour("")
      setMinute("")
      onChange?.("")
    }

    const displayValue = value || ""

    const listClassName = cn(
      "flex w-16 flex-col gap-1 max-h-64 overflow-y-auto overflow-x-hidden overscroll-contain",
      "pr-1 scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-slate-800"
    )

    const optionClassName = (selected: boolean) =>
      cn(
        "w-14 h-10 shrink-0 rounded-lg text-sm font-medium transition-colors duration-150",
        "hover:bg-bronze-500/25 hover:text-bronze-200",
        selected
          ? "bg-bronze-500 text-slate-900 font-bold ring-2 ring-bronze-300/80 shadow-md"
          : "text-slate-300 bg-slate-700/50"
      )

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
                  "border-slate-700 text-slate-100 focus-visible:border-bronze-500 focus-visible:ring-bronze-500/20":
                    !error && !success,
                  "border-error-500 text-error-200 focus-visible:ring-error-500/20":
                    error,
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
            onOpenAutoFocus={(e) => e.preventDefault()}
            onWheel={(e) => e.stopPropagation()}
          >
            <div className="p-4">
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center gap-2">
                  <label className="text-xs font-medium text-slate-400 mb-1">
                    ساعت
                  </label>
                  <div
                    ref={hourListRef}
                    className={listClassName}
                  >
                    {HOURS.map((h) => {
                      const selected = hour === h
                      return (
                        <button
                          key={h}
                          type="button"
                          data-selected={selected ? "true" : undefined}
                          onClick={() => handleHourChange(h)}
                          className={optionClassName(selected)}
                        >
                          {h}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex items-center h-64">
                  <span className="text-3xl font-bold text-bronze-400">:</span>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <label className="text-xs font-medium text-slate-400 mb-1">
                    دقیقه
                  </label>
                  <div
                    ref={minuteListRef}
                    className={listClassName}
                  >
                    {MINUTES.map((m) => {
                      const selected = minute === m
                      return (
                        <button
                          key={m}
                          type="button"
                          data-selected={selected ? "true" : undefined}
                          onClick={() => handleMinuteChange(m)}
                          className={optionClassName(selected)}
                        >
                          {m}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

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
