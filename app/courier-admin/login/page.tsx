"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"

export default function CourierAdminLoginPage() {
  const router = useRouter()
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const { user, isLoading, loginPassword, isLoggingInPassword } = useAuth()

  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "admin") {
        router.push("/admin")
      } else if (user.role === "courier_admin") {
        router.push("/courier-admin")
      } else {
        router.push("/")
      }
    }
  }, [user, isLoading, router])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (phone.length !== 11 || !password) return
    loginPassword({ phone, password })
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-dark-50">
        <div className="text-slate-400 animate-pulse">در حال بارگذاری...</div>
      </div>
    )
  }

  if (user) {
    return null
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-dark-50 px-4" dir="rtl">
      <Card className="w-full max-w-md bg-dark-100 border-slate-700">
        <CardHeader>
          <h1 className="text-xl font-bold text-slate-100">ورود مدیر پیک</h1>
          <CardDescription className="text-slate-400">
            شماره موبایل و رمز عبور خود را وارد کنید
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm text-slate-300 block mb-1">شماره تلفن</label>
              <Input
                type="tel"
                placeholder="09123456789"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                maxLength={11}
                dir="ltr"
                className="bg-dark-50 border-slate-600 text-slate-200"
              />
            </div>
            <div>
              <label className="text-sm text-slate-300 block mb-1">رمز عبور</label>
              <Input
                type="password"
                placeholder="رمز عبور"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
                className="bg-dark-50 border-slate-600 text-slate-200"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isLoggingInPassword || phone.length !== 11 || !password}
            >
              {isLoggingInPassword ? "در حال ورود..." : "ورود"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
