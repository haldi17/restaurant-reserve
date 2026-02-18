"use client"

import { cn } from "@/lib/utils/cn"

interface Step {
  id: string
  label: string
}

interface StepIndicatorProps {
  steps: Step[]
  currentStep: number
  className?: string
}

export function StepIndicator({ steps, currentStep, className }: StepIndicatorProps) {
  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === currentStep
          const isCompleted = stepNumber < currentStep
          const isPending = stepNumber > currentStep

          return (
            <div key={step.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                {/* Step Circle */}
                <div
                  className={cn(
                    "relative flex items-center justify-center w-12 h-12 rounded-full border-2 transition-all duration-300",
                    {
                      "bg-gradient-bronze border-bronze-500 shadow-bronze-glow scale-110": isActive,
                      "bg-gradient-blue border-blue-500 shadow-blue-glow": isCompleted,
                      "bg-dark-200 border-slate-600": isPending,
                    }
                  )}
                >
                  {isCompleted ? (
                    <svg
                      className="w-6 h-6 text-white"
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
                  ) : (
                    <span
                      className={cn("font-heading font-bold text-sm", {
                        "text-white": isActive || isCompleted,
                        "text-slate-500": isPending,
                      })}
                    >
                      {stepNumber}
                    </span>
                  )}
                </div>
                {/* Step Label */}
                <span
                  className={cn("mt-2 text-xs font-heading font-medium text-center", {
                    "text-bronze-400": isActive,
                    "text-blue-400": isCompleted,
                    "text-slate-500": isPending,
                  })}
                >
                  {step.label}
                </span>
              </div>
              {/* Connector Line */}
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    "flex-1 h-0.5 mx-2 transition-all duration-300",
                    {
                      "bg-gradient-to-l from-bronze-500 to-blue-500": isCompleted,
                      "bg-gradient-to-l from-bronze-500 to-slate-600": isActive,
                      "bg-slate-700": isPending,
                    }
                  )}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
