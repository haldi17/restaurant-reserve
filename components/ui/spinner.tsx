import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg" | "xl"
  variant?: "bronze" | "blue" | "white"
}

const Spinner = React.forwardRef<HTMLDivElement, SpinnerProps>(
  ({ className, size = "md", variant = "bronze", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "animate-spin rounded-full border-2 border-t-transparent",
          {
            // Sizes
            "h-4 w-4 border-2": size === "sm",
            "h-6 w-6 border-2": size === "md",
            "h-8 w-8 border-3": size === "lg",
            "h-12 w-12 border-4": size === "xl",
            // Variants
            "border-bronze-500": variant === "bronze",
            "border-blue-500": variant === "blue",
            "border-white": variant === "white",
          },
          className
        )}
        {...props}
      />
    )
  }
)
Spinner.displayName = "Spinner"

export { Spinner }
