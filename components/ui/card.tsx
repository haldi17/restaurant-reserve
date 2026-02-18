import * as React from "react"
import { cn } from "@/lib/utils/cn"

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "elevated" | "outlined" | "gradient" | "glass"
  hover?: boolean
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "default", hover = false, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-2xl text-slate-50 transition-all duration-500 relative overflow-hidden",
      {
        // Default
        "bg-dark-200 border border-slate-700 shadow-elevation-3": variant === "default",
        // Elevated
        "bg-dark-100 border border-slate-600 shadow-elevation-5": variant === "elevated",
        // Outlined
        "bg-transparent border-2 border-bronze-500/30 shadow-none": variant === "outlined",
        // Gradient
        "bg-gradient-luxury border border-slate-700/50 shadow-elevation-4": variant === "gradient",
        // Glass - premium glass morphism
        "glass-premium": variant === "glass",
        // Hover effects
        "hover:-translate-y-2 hover:shadow-luxury hover:border-bronze-500/50 hover:scale-[1.01]": hover,
      },
      className
    )}
    {...props}
  >
    {/* Subtle gradient overlay for depth */}
    {variant === "glass" && (
      <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/5 via-transparent to-blue-500/5 pointer-events-none" />
    )}
    <div className="relative z-10 h-full flex flex-col">{children}</div>
  </div>
))
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-2 p-8 pb-6", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "font-heading text-h4 font-semibold text-gradient-bronze",
      className
    )}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-body-small text-slate-400 leading-relaxed", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-8 pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-8 pt-6 border-t border-slate-700", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
