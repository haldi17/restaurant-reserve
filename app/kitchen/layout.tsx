"use client"

import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { UserRole } from "@prisma/client"
import { useAuth } from "@/hooks/useAuth"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function KitchenLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { logout } = useAuth()
  useWebSocketQueryInvalidation()

  return (
    <ProtectedRoute allowedRoles={[UserRole.kitchen, UserRole.admin]}>
      <div className="min-h-screen bg-dark-50 flex flex-col">
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-dark-900/80">
          <h1 className="text-lg font-bold text-slate-100">آشپزخانه</h1>
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="ghost" size="sm">
                سایت
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => logout()}>
              خروج
            </Button>
          </div>
        </header>
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </ProtectedRoute>
  )
}
