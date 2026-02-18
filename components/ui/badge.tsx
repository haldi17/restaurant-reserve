import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "bronze" | "blue" | "success" | "error" | "warning" | "info" | "slate"
  size?: "sm" | "md" | "lg"
  style?: "solid" | "outline" | "subtle"
}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = "bronze", size = "md", style = "solid", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-heading font-medium transition-colors",
          {
            // Sizes
            "px-2 py-0.5 text-xs rounded-md": size === "sm",
            "px-3 py-1 text-sm rounded-lg": size === "md",
            "px-4 py-1.5 text-base rounded-lg": size === "lg",
            // Solid variants
            "bg-bronze-500 text-white": variant === "bronze" && style === "solid",
            "bg-blue-500 text-white": variant === "blue" && style === "solid",
            "bg-success-500 text-white": variant === "success" && style === "solid",
            "bg-error-500 text-white": variant === "error" && style === "solid",
            "bg-warning-500 text-white": variant === "warning" && style === "solid",
            "bg-info-500 text-white": variant === "info" && style === "solid",
            "bg-slate-700 text-slate-100": variant === "slate" && style === "solid",
            // Outline variants
            "border-2 border-bronze-500 text-bronze-500 bg-transparent": variant === "bronze" && style === "outline",
            "border-2 border-blue-500 text-blue-500 bg-transparent": variant === "blue" && style === "outline",
            "border-2 border-success-500 text-success-500 bg-transparent": variant === "success" && style === "outline",
            "border-2 border-error-500 text-error-500 bg-transparent": variant === "error" && style === "outline",
            "border-2 border-warning-500 text-warning-500 bg-transparent": variant === "warning" && style === "outline",
            "border-2 border-info-500 text-info-500 bg-transparent": variant === "info" && style === "outline",
            "border-2 border-slate-600 text-slate-300 bg-transparent": variant === "slate" && style === "outline",
            // Subtle variants
            "bg-bronze-500/20 text-bronze-400 border border-bronze-500/30": variant === "bronze" && style === "subtle",
            "bg-blue-500/20 text-blue-400 border border-blue-500/30": variant === "blue" && style === "subtle",
            "bg-success-500/20 text-success-400 border border-success-500/30": variant === "success" && style === "subtle",
            "bg-error-500/20 text-error-400 border border-error-500/30": variant === "error" && style === "subtle",
            "bg-warning-500/20 text-warning-400 border border-warning-500/30": variant === "warning" && style === "subtle",
            "bg-info-500/20 text-info-400 border border-info-500/30": variant === "info" && style === "subtle",
            "bg-slate-700/30 text-slate-300 border border-slate-600": variant === "slate" && style === "subtle",
          },
          className
        )}
        {...props}
      />
    )
  }
)
Badge.displayName = "Badge"

export { Badge }
