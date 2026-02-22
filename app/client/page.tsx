"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"

/**
 * Client-facing page: admins are sent to client management; logged-in clients can use this as "my account" entry.
 * All customers are clients (no separate customer_club role).
 */
export default function ClientPage() {
  const router = useRouter()
  const { user, isLoaded } = useAuth()

  useEffect(() => {
    if (!isLoaded) return
    if (user?.role === "admin") {
      router.replace("/admin/clients")
    } else if (user?.role === "client" || !user) {
      router.replace("/")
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
