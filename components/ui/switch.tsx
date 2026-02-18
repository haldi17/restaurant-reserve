"use client"

import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface SwitchProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  size?: "sm" | "md" | "lg"
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ className, checked = false, onCheckedChange, disabled, size = "md", ...props }, ref) => {
    const handleClick = () => {
      if (!disabled && onCheckedChange) {
        onCheckedChange(!checked)
      }
    }

    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-disabled={disabled}
        ref={ref}
        disabled={disabled}
        onClick={handleClick}
        dir="rtl"
        className={cn(
          "relative inline-flex items-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-offset-2 focus-visible:ring-offset-dark-50 disabled:cursor-not-allowed disabled:opacity-50",
          {
            // Active state - Bronze gradient with premium shadow
            "bg-gradient-bronze shadow-bronze-premium": checked,
            // Inactive state - Slate background with border
            "bg-slate-700 border-2 border-slate-600": !checked,
            // Sizes
            "h-6 w-11": size === "sm",
            "h-7 w-12": size === "md",
            "h-8 w-14": size === "lg",
          },
          className
        )}
        {...props}
      >
        {/* Thumb */}
        <span
          className={cn(
            "pointer-events-none absolute rounded-full bg-white shadow-lg transition-all duration-300",
            {
              // Active - move to right side (start in RTL)
              "right-1": checked,
              // Inactive - stay on left side (end in RTL)
              "left-1": !checked,
              // Sizes
              "h-4 w-4 top-[2px]": size === "sm",
              "h-5 w-5 top-1": size === "md",
              "h-6 w-6 top-1": size === "lg",
            }
          )}
        />
        
        {/* Active glow effect */}
        {checked && (
          <span className="absolute inset-0 rounded-full bg-bronze-500/30 blur-md animate-pulse-glow" />
        )}
      </button>
    )
  }
)
Switch.displayName = "Switch"

export { Switch }
