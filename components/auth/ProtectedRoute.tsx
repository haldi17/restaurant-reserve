"use client"

import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { UserRole } from "@prisma/client"

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: UserRole[]
  redirectTo?: string
}

export function ProtectedRoute({
  children,
  allowedRoles,
  redirectTo = "/login",
}: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        const loginUrl = redirectTo + (pathname ? `?redirect=${encodeURIComponent(pathname)}` : "")
        router.push(loginUrl)
        return
      }

      if (allowedRoles && user && !allowedRoles.includes(user.role as UserRole)) {
        router.push("/")
        return
      }
    }
  }, [isLoading, isAuthenticated, user, allowedRoles, redirectTo, router])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-dark">
        <div className="text-gold">در حال بارگذاری...</div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return null
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role as UserRole)) {
    return null
  }

  return <>{children}</>
}
