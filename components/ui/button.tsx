import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "outline" | "danger" | "success"
  size?: "xs" | "sm" | "md" | "lg" | "xl"
  isLoading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, ...props }, ref) => {
    return (
      <button
        className={cn(
          "inline-flex items-center justify-center font-persian font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 relative overflow-hidden group",
          {
            // Primary - Bronze gradient with premium effects
            "bg-gradient-bronze text-white shadow-bronze-premium hover:shadow-bronze-premium hover:scale-105 active:scale-100 focus-visible:ring-bronze-500/50": variant === "primary",
            // Secondary - Blue gradient
            "bg-gradient-blue text-white shadow-blue-premium hover:shadow-blue-premium hover:scale-105 active:scale-100 focus-visible:ring-blue-500/50": variant === "secondary",
            // Ghost
            "bg-transparent text-slate-200 hover:bg-dark-200/50 hover:text-white hover:scale-105 active:scale-100": variant === "ghost",
            // Outline
            "bg-transparent border-2 border-bronze-500 text-bronze-500 hover:bg-bronze-500/10 hover:border-bronze-400 hover:text-bronze-400 hover:scale-105 active:scale-100 focus-visible:ring-bronze-500/50": variant === "outline",
            // Danger
            "bg-gradient-to-r from-error-500 to-error-600 text-white shadow-elevation-2 hover:shadow-elevation-4 hover:scale-105 active:scale-100 focus-visible:ring-error-500/50": variant === "danger",
            // Success
            "bg-gradient-to-r from-success-500 to-success-600 text-white shadow-elevation-2 hover:shadow-elevation-4 hover:scale-105 active:scale-100 focus-visible:ring-success-500/50": variant === "success",
            // Sizes
            "h-8 px-3 text-xs rounded-lg": size === "xs",
            "h-10 px-4 text-sm rounded-lg": size === "sm",
            "h-12 px-6 text-base rounded-xl": size === "md",
            "h-14 px-8 text-lg rounded-xl": size === "lg",
            "h-16 px-10 text-xl rounded-2xl": size === "xl",
          },
          className
        )}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {/* Shimmer effect on hover */}
        <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        
        {isLoading ? (
          <>
            <svg
              className="animate-spin -mr-1 ml-2 h-5 w-5 text-current"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span className="mr-2">در حال بارگذاری...</span>
          </>
        ) : (
          <span className="relative z-10">{children}</span>
        )}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button }
