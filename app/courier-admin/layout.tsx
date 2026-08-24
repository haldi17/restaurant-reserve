"use client"

import { usePathname } from "next/navigation"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { UserRole } from "@prisma/client"
import { useAuth } from "@/hooks/useAuth"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ClipboardList } from "lucide-react"

export default function CourierAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const isLoginPage = pathname === "/courier-admin/login"
  const { logout } = useAuth()

  if (isLoginPage) {
    return <>{children}</>
  }

  return (
    <ProtectedRoute
      allowedRoles={[UserRole.admin, UserRole.courier_admin]}
      redirectTo="/courier-admin/login"
    >
      <div className="min-h-screen bg-dark-50 flex flex-col" data-courier-admin-panel="true">
        <header className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-700/50 bg-dark-100/95">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-bronze-500/15 border border-bronze-500/30">
              <ClipboardList className="h-6 w-6 text-bronze-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-100">مدیر پیک</h1>
              <p className="text-slate-500 text-sm">تخصیص سفارش پیک</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-slate-100">
                سایت
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => logout()} className="text-slate-400 hover:text-slate-100">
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
