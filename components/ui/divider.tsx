import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface DividerProps extends React.HTMLAttributes<HTMLHRElement> {
  orientation?: "horizontal" | "vertical"
  variant?: "solid" | "gradient" | "dashed"
  withText?: boolean
  children?: React.ReactNode
}

const Divider = React.forwardRef<HTMLHRElement, DividerProps>(
  ({ className, orientation = "horizontal", variant = "solid", withText, children, ...props }, ref) => {
    if (orientation === "vertical") {
      return (
        <div
          ref={ref as any}
          className={cn(
            "w-px self-stretch",
            {
              "bg-slate-700": variant === "solid",
              "bg-gradient-to-b from-bronze-500 to-blue-500": variant === "gradient",
              "bg-slate-700 border-dashed": variant === "dashed",
            },
            className
          )}
          {...props}
        />
      )
    }

    if (withText && children) {
      return (
        <div className={cn("flex items-center gap-4", className)} {...props}>
          <hr
            ref={ref}
            className={cn(
              "flex-1 border-0 h-px",
              {
                "bg-slate-700": variant === "solid",
                "bg-gradient-to-r from-transparent via-bronze-500 to-transparent": variant === "gradient",
                "bg-slate-700 border-dashed": variant === "dashed",
              }
            )}
          />
          <span className="text-sm text-slate-400 font-heading font-medium">
            {children}
          </span>
          <hr
            className={cn(
              "flex-1 border-0 h-px",
              {
                "bg-slate-700": variant === "solid",
                "bg-gradient-to-r from-transparent via-bronze-500 to-transparent": variant === "gradient",
                "bg-slate-700 border-dashed": variant === "dashed",
              }
            )}
          />
        </div>
      )
    }

    return (
      <hr
        ref={ref}
        className={cn(
          "border-0 h-px",
          {
            "bg-slate-700": variant === "solid",
            "bg-gradient-to-r from-transparent via-bronze-500 to-transparent": variant === "gradient",
            "bg-slate-700 border-dashed": variant === "dashed",
          },
          className
        )}
        {...props}
      />
    )
  }
)
Divider.displayName = "Divider"

export { Divider }
