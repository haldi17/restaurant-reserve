import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
  success?: boolean
  leadingIcon?: React.ReactNode
  trailingIcon?: React.ReactNode
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, success, leadingIcon, trailingIcon, ...props }, ref) => {
    return (
      <div className="relative w-full">
        {leadingIcon && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
            {leadingIcon}
          </div>
        )}
        <input
          type={type}
          className={cn(
            "flex h-12 w-full rounded-xl border-2 bg-dark-200 px-5 py-3 text-base text-slate-50 placeholder:text-slate-500 transition-all duration-200",
            "focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-offset-dark-50",
            "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-dark-300",
            {
              // Default state
              "border-slate-700 focus:border-bronze-500 focus:ring-bronze-500/20": !error && !success,
              // Error state
              "border-error-500 bg-error-50/5 focus:border-error-500 focus:ring-error-500/20": error,
              // Success state
              "border-success-500 bg-success-50/5 focus:border-success-500 focus:ring-success-500/20": success,
              // Icon padding
              "pr-12": leadingIcon,
              "pl-12": trailingIcon,
            },
            className
          )}
          ref={ref}
          {...props}
        />
        {trailingIcon && (
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
            {trailingIcon}
          </div>
        )}
      </div>
    )
  }
)
Input.displayName = "Input"

export { Input }
