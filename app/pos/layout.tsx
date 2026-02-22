"use client"

import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { UserRole } from "@prisma/client"
import { useAuth } from "@/hooks/useAuth"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function POSLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  useWebSocketQueryInvalidation()

  return (
    <ProtectedRoute allowedRoles={[UserRole.pos, UserRole.admin]}>
      <div className="min-h-screen bg-dark-50 flex flex-col" data-pos-panel="true">
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-dark-900/80">
          <h1 className="text-lg font-bold text-slate-100">صندوق (POS)</h1>
          <div className="flex items-center gap-2">
            {user?.role === "admin" && (
              <Link href="/staff">
                <Button variant="ghost" size="sm">پنل کارکنان</Button>
              </Link>
            )}
            <Link href="/">
              <Button variant="ghost" size="sm">سایت</Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => logout()}>خروج</Button>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 md:p-6">
          <div className="w-full max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </ProtectedRoute>
  )
}
