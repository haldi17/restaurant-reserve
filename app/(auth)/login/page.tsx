"use client"

import { Suspense, useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

function isSafeRedirect(path: string | null): path is string {
  if (!path || typeof path !== "string") return false
  return path.startsWith("/") && !path.startsWith("//")
}

function LoginPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [phone, setPhone] = useState("")
  const [otp, setOtp] = useState("")
  const [password, setPassword] = useState("")
  const [loginMode, setLoginMode] = useState<"otp" | "password">("otp")
  const [step, setStep] = useState<"phone" | "otp">("phone")
  const { user, isLoading, sendOTP, verifyOTP, loginPassword, isSendingOTP, isVerifyingOTP, isLoggingInPassword } = useAuth()

  // Redirect if already authenticated (respect ?redirect= for regular users)
  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "admin") {
        router.push("/admin")
      } else if (user.role === "staff") {
        router.push("/staff")
      } else if (user.role === "kitchen") {
        router.push("/kitchen")
      } else if (user.role === "courier_admin") {
        router.push("/courier-admin")
      } else if (user.role === "courier") {
        router.push("/courier")
      } else {
        const redirect = searchParams.get("redirect")
        router.push(isSafeRedirect(redirect) ? redirect : "/")
      }
    }
  }, [user, isLoading, router, searchParams])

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

  const handlePasswordLogin = async () => {
    if (!phone || phone.length !== 11 || !password) {
      return
    }
    loginPassword(
      { phone, password },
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

      <div className="page-frame w-full max-w-md flex justify-center items-start login-page-card">
        <Card variant="glass" className="relative w-full animate-scale-in shadow-elevation-6">
        <CardHeader className="text-center">
          <h1 className="h1-persian text-gradient-bronze mb-2">کاوو لانژ</h1>
          <CardDescription className="text-slate-300">
            {loginMode === "otp" 
              ? (step === "phone" ? "ورود به سیستم" : "تایید کد")
              : "ورود با رمز عبور"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Login Mode Toggle */}
          <div className="flex gap-2 p-1 bg-slate-800/50 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setLoginMode("otp")
                setStep("phone")
                setOtp("")
                setPassword("")
              }}
              className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                loginMode === "otp"
                  ? "bg-bronze-500 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ورود با کد تایید
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode("password")
                setStep("phone")
                setOtp("")
                setPassword("")
              }}
              className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                loginMode === "password"
                  ? "bg-bronze-500 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ورود با رمز عبور
            </button>
          </div>

          {loginMode === "otp" ? (
            step === "phone" ? (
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
            )
          ) : (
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
              <div className="space-y-3">
                <label className="label text-slate-300 block">رمز عبور</label>
                <Input
                  type="password"
                  placeholder="رمز عبور خود را وارد کنید"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  dir="ltr"
                  className="text-left"
                  leadingIcon={
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  }
                />
              </div>
              <Button
                onClick={handlePasswordLogin}
                disabled={isLoggingInPassword || phone.length !== 11 || !password}
                isLoading={isLoggingInPassword}
                className="w-full"
              >
                ورود
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">در حال بارگذاری...</div>}>
      <LoginPageInner />
    </Suspense>
  )
}
