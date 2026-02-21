"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"

/**
 * Customer club is an admin-only feature. There is no public frontend.
 * Admins manage customers at /admin/clients (filter, SMS, promos).
 */
export default function CustomerClubPage() {
  const router = useRouter()
  const { user, isLoaded } = useAuth()

  useEffect(() => {
    if (!isLoaded) return
    if (user?.role === "admin") {
      router.replace("/admin/clients")
    } else {
      router.replace("/")
    }
  }, [user?.role, isLoaded, router])

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-dark-50 flex items-center justify-center">
        <p className="text-slate-400">در حال انتقال...</p>
      </div>
    </ProtectedRoute>
  )
}
