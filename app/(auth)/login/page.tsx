"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function LoginPage() {
  const router = useRouter()
  const [phone, setPhone] = useState("")
  const [otp, setOtp] = useState("")
  const [step, setStep] = useState<"phone" | "otp">("phone")
  const { user, isLoading, sendOTP, verifyOTP, isSendingOTP, isVerifyingOTP } = useAuth()

  // Redirect if already authenticated
  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "admin") {
        router.push("/admin")
      } else if (user.role === "staff") {
        router.push("/staff")
      } else {
        router.push("/")
      }
    }
  }, [user, isLoading, router])

  const handleSendOTP = async () => {
    if (!phone || phone.length !== 11) {
      return
    }
    sendOTP(phone, {
      onSuccess: () => {
        setStep("otp")
      },
    })
  }

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      return
    }
    verifyOTP(
      { phone, code: otp },
      {
        onSuccess: () => {
          // Redirect handled by useAuth hook
        },
      }
    )
  }

  // Show loading while checking auth status
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-dark-50">
        <div className="text-slate-400 animate-pulse">در حال بارگذاری...</div>
      </div>
    )
  }

  // Don't render login form if already authenticated (redirect will happen)
  if (user) {
    return null
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-dark-50 bg-gradient-luxury pt-24 pb-12 px-4 md:px-6 lg:px-8">
      {/* Decorative background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-bronze-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl" />
      </div>

      <div className="page-frame w-full max-w-md flex justify-center items-start">
        <Card variant="glass" className="relative w-full animate-scale-in shadow-elevation-6">
        <CardHeader className="text-center">
          <h1 className="h1-persian text-gradient-bronze mb-2">کاوو لانژ</h1>
          <CardDescription className="text-slate-300">
            {step === "phone" ? "ورود به سیستم" : "تایید کد"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {step === "phone" ? (
            <>
              <div className="space-y-3">
                <label className="label text-slate-300 block">شماره تلفن</label>
                <Input
                  type="tel"
                  placeholder="09123456789"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={11}
                  dir="ltr"
                  className="text-left"
                  leadingIcon={
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  }
                />
              </div>
              <Button
                onClick={handleSendOTP}
                disabled={isSendingOTP || phone.length !== 11}
                isLoading={isSendingOTP}
                className="w-full"
              >
                ارسال کد تایید
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-3">
                <label className="label text-slate-300 block">کد تایید</label>
                <Input
                  type="text"
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  maxLength={6}
                  dir="ltr"
                  className="text-center text-3xl tracking-[0.5em] font-heading font-bold"
                  leadingIcon={
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  }
                />
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep("phone")
                    setOtp("")
                  }}
                  className="flex-1"
                >
                  بازگشت
                </Button>
                <Button
                  onClick={handleVerifyOTP}
                  disabled={isVerifyingOTP || otp.length !== 6}
                  isLoading={isVerifyingOTP}
                  className="flex-1"
                >
                  تایید
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  )
}
