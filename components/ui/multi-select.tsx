"use client"

import * as React from "react"
import { Check, ChevronDown } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils/cn"

export interface MultiSelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface MultiSelectProps {
  options: MultiSelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  className?: string
  maxDisplay?: number
  searchable?: boolean
  disabled?: boolean
}

export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "انتخاب کنید",
  className,
  maxDisplay = 2,
  searchable = false,
  disabled = false,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const selectedOptions = options.filter((opt) => value.includes(opt.value))

  const filteredOptions = searchable
    ? options.filter((opt) =>
        opt.label.toLowerCase().includes(search.toLowerCase())
      )
    : options

  const handleToggle = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((v) => v !== optionValue))
    } else {
      onChange([...value, optionValue])
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          dir="rtl"
          className={cn(
            "w-full rounded-xl border-2 border-slate-700 bg-dark-200 px-4 py-2.5 text-base text-slate-100 transition-all duration-200",
            "flex items-start gap-3 text-right",
            "hover:bg-dark-300 hover:border-slate-600 hover:shadow-lg",
            "focus:outline-none focus:border-bronze-500 focus:ring-2 focus:ring-bronze-500/20 focus:shadow-bronze-glow/20",
            "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-dark-200",
            "font-sans",
            value.length > 0 && "border-bronze-500/50 bg-bronze-500/5",
            className
          )}
        >
          <div className="flex-1 flex items-center gap-2.5 flex-wrap justify-start min-h-6 py-0.5">
            {selectedOptions.length === 0 ? (
              <span className="text-slate-500 text-right w-full">{placeholder}</span>
            ) : (
              <>
                {selectedOptions.slice(0, maxDisplay).map((opt) => (
                  <span
                    key={opt.value}
                    className="inline-flex items-center bg-bronze-500/25 text-bronze-300 px-3 py-1.5 rounded-lg text-sm font-semibold border border-bronze-500/50 whitespace-nowrap shrink-0 shadow-sm"
                  >
                    {opt.label}
                  </span>
                ))}
                {selectedOptions.length > maxDisplay && (
                  <span className="text-bronze-400 text-sm font-bold whitespace-nowrap shrink-0 bg-bronze-500/10 px-2 py-1 rounded-md">
                    +{selectedOptions.length - maxDisplay} مورد دیگر
                  </span>
                )}
              </>
            )}
          </div>
          <div className="flex items-center gap-2 mr-2 mt-0.5 shrink-0 self-start">
            {selectedOptions.length > 0 && (
              <span className="text-xs bg-bronze-500/20 text-bronze-400 px-2 py-0.5 rounded-full font-medium min-w-[1.5rem] text-center">
                {selectedOptions.length}
              </span>
            )}
            <ChevronDown
              className={cn(
                "h-4 w-4 opacity-50 transition-transform shrink-0",
                open && "rotate-180"
              )}
            />
          </div>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className={cn(
          "w-[var(--radix-popover-trigger-width)] rounded-xl border-2 border-slate-700 bg-slate-800 text-slate-100 shadow-lg p-2",
          "font-sans"
        )}
        align="start"
        dir="rtl"
      >
        {searchable && (
          <div className="mb-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو..."
              className="w-full rounded-lg border border-slate-600 bg-slate-700/50 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-bronze-500/20 focus:border-bronze-500"
              dir="rtl"
            />
          </div>
        )}
        <div className="max-h-60 overflow-y-auto space-y-1">
          {filteredOptions.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-400">
              موردی یافت نشد
            </div>
          ) : (
            filteredOptions.map((option) => {
              const isSelected = value.includes(option.value)
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => !option.disabled && handleToggle(option.value)}
                  disabled={option.disabled}
                  dir="rtl"
                  className={cn(
                    "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-right transition-all duration-200",
                    "hover:bg-slate-700/60 hover:shadow-sm",
                    isSelected 
                      ? "bg-gradient-to-l from-bronze-500/20 to-transparent text-bronze-300 border-r-2 border-r-bronze-500" 
                      : "text-slate-200",
                    option.disabled && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-200",
                      isSelected
                        ? "border-bronze-500 bg-bronze-500 shadow-bronze-glow/30"
                        : "border-slate-500 bg-slate-700/50 hover:border-slate-400"
                    )}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 text-white font-bold" />}
                  </div>
                  <span className="flex-1 font-medium">{option.label}</span>
                  {isSelected && (
                    <div className="h-2 w-2 rounded-full bg-bronze-400 shrink-0" />
                  )}
                </button>
              )
            })
          )}
        </div>
        {selectedOptions.length > 0 && (
          <div className="mt-2 pt-2 border-t border-slate-700">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onChange([])
                setSearch("")
              }}
              className="w-full text-xs"
            >
              پاک کردن همه
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
