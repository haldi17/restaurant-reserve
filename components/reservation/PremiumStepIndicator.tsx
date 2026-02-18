"use client"

import { cn } from "@/lib/utils/cn"

interface Step {
  id: string
  label: string
  icon?: React.ReactNode
}

interface PremiumStepIndicatorProps {
  steps: Step[]
  currentStep: number
  className?: string
}

export function PremiumStepIndicator({ steps, currentStep, className }: PremiumStepIndicatorProps) {
  return (
    <div className={cn("w-full relative", className)}>
      {/* Animated background line */}
      <div className="absolute top-6 right-0 left-0 h-1 bg-gradient-to-l from-slate-800 via-slate-700 to-slate-800 rounded-full overflow-hidden">
        <div 
          className="h-full bg-gradient-to-l from-bronze-500 via-blue-500 to-bronze-500 rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
        />
      </div>

      <div className="relative flex items-center justify-between">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === currentStep
          const isCompleted = stepNumber < currentStep
          const isPending = stepNumber > currentStep

          return (
            <div key={step.id} className="flex items-center flex-1 relative z-10">
              <div className="flex flex-col items-center flex-1">
                {/* Step Circle with premium effects */}
                <div
                  className={cn(
                    "relative flex items-center justify-center w-16 h-16 rounded-full border-2 transition-all duration-500 ease-out",
                    {
                      // Active state - premium glow
                      "bg-gradient-bronze border-bronze-400 shadow-bronze-premium scale-110": isActive,
                      // Completed state - blue gradient
                      "bg-gradient-blue border-blue-400 shadow-blue-premium": isCompleted,
                      // Pending state
                      "bg-dark-200 border-slate-600": isPending,
                    }
                  )}
                >
                  {/* Inner glow for active */}
                  {isActive && (
                    <div className="absolute inset-0 rounded-full bg-bronze-500/30 animate-pulse-glow blur-xl" />
                  )}
                  
                  {/* Icon or number */}
                  {isCompleted ? (
                    <div className="relative z-10">
                      <svg
                        className="w-7 h-7 text-white animate-scale-in-bounce"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={3}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                  ) : (
                    <span
                      className={cn("relative z-10 font-heading font-bold text-lg transition-all duration-300", {
                        "text-white": isActive || isCompleted,
                        "text-slate-500": isPending,
                      })}
                    >
                      {step.icon || stepNumber}
                    </span>
                  )}
                </div>
                
                {/* Step Label with animation */}
                <span
                  className={cn("mt-3 text-sm font-heading font-semibold text-center transition-all duration-300", {
                    "text-bronze-400 scale-105": isActive,
                    "text-blue-400": isCompleted,
                    "text-slate-500": isPending,
                  })}
                >
                  {step.label}
                </span>
              </div>
              
              {/* Connector Line - only show between steps */}
              {index < steps.length - 1 && (
                <div className="flex-1 mx-4 h-0.5 relative overflow-hidden">
                  <div
                    className={cn(
                      "absolute inset-0 transition-all duration-700 ease-out",
                      {
                        "bg-gradient-to-l from-bronze-500 via-blue-500 to-bronze-500": isCompleted || isActive,
                        "bg-slate-700": isPending && !isActive,
                      }
                    )}
                    style={{
                      width: isCompleted ? "100%" : isActive ? "50%" : "0%",
                    }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
