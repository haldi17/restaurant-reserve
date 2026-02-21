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

export function PremiumStepIndicator({
  steps,
  currentStep,
  className,
}: PremiumStepIndicatorProps) {
  const progressPercent =
    steps.length <= 1 ? 0 : ((currentStep - 1) / (steps.length - 1)) * 100

  return (
    <div className={cn("w-full", className)}>
      {/* Progress bar - theme gradient from globals (bronze → blue) */}
      <div
        className="h-2 w-full rounded-full overflow-hidden"
        style={{ background: "#334155" }}
        role="progressbar"
        aria-valuenow={currentStep}
        aria-valuemin={1}
        aria-valuemax={steps.length}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${progressPercent}%`,
            background: "linear-gradient(90deg, #BA975F 0%, #1A7DA1 100%)",
          }}
        />
      </div>

      {/* Step X of Y - foreground + bronze from theme */}
      <p
        className="mt-3 text-center text-sm font-medium"
        style={{ color: "#64748B" }}
      >
        مرحله{" "}
        <span style={{ color: "#BA975F", fontWeight: 700 }}>{currentStep}</span>
        {" از "}
        <span style={{ color: "#F8FAFC" }}>{steps.length}</span>
      </p>

      {/* Steps grid: 2 cols on mobile (no cramming), horizontal on desktop */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:flex md:flex-wrap md:justify-between md:gap-4">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === currentStep
          const isCompleted = stepNumber < currentStep
          const isPending = stepNumber > currentStep

          return (
            <div
              key={step.id}
              className={cn(
                "flex items-center gap-3 rounded-xl border-2 px-4 py-3 transition-all duration-300",
                "min-w-0 md:flex-1 md:min-w-[120px] md:max-w-[160px] md:flex-col md:items-center md:gap-2 md:py-4",
                isActive && "border-[#BA975F] bg-[#BA975F] text-white shadow-[0_8px_32px_rgba(186,151,95,0.4)]",
                isCompleted &&
                  "border-[#1A7DA1]/50 bg-[rgba(26,125,161,0.15)] text-[#4A9FC4]",
                isPending &&
                  "border-[#334155] bg-[#1E2A47] text-[#64748B]"
              )}
            >
              {/* Icon or number circle */}
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors",
                  isActive && "bg-white/20 text-white",
                  isCompleted && "bg-[#1A7DA1] text-white",
                  isPending && "bg-[#334155] text-[#64748B]"
                )}
              >
                {isCompleted ? (
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                ) : step.icon ? (
                  <span className="[&>svg]:h-4 [&>svg]:w-4 flex items-center justify-center">
                    {step.icon}
                  </span>
                ) : (
                  stepNumber
                )}
              </div>

              {/* Label */}
              <span
                className={cn(
                  "truncate text-sm font-medium md:text-center",
                  isActive && "text-white",
                  isCompleted && "text-[#1A7DA1]",
                  isPending && "text-[#64748B]"
                )}
              >
                {step.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
