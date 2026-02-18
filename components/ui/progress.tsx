import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number
  max?: number
  variant?: "bronze" | "blue" | "success" | "error"
  showLabel?: boolean
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value, max = 100, variant = "bronze", showLabel = false, ...props }, ref) => {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100)

    return (
      <div ref={ref} className={cn("w-full", className)} {...props}>
        <div className="flex items-center justify-between mb-2">
          {showLabel && (
            <span className="text-sm font-heading font-medium text-slate-300">
              {Math.round(percentage)}%
            </span>
          )}
        </div>
        <div className="h-2 w-full bg-dark-300 rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full transition-all duration-500 ease-out rounded-full",
              {
                "bg-gradient-bronze": variant === "bronze",
                "bg-gradient-blue": variant === "blue",
                "bg-gradient-to-r from-success-500 to-success-600": variant === "success",
                "bg-gradient-to-r from-error-500 to-error-600": variant === "error",
              }
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    )
  }
)
Progress.displayName = "Progress"

export { Progress }
