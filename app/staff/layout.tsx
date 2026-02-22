"use client"

import { useMemo } from "react"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { UserRole } from "@prisma/client"
import { Sidebar } from "@/components/layout/Sidebar"
import { useAuth } from "@/hooks/useAuth"
import { useWebSocketQueryInvalidation } from "@/hooks/useWebSocketQueryInvalidation"

const staffNavItemsBase = [
  {
    href: "/staff",
    label: "داشبورد",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM16 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM16 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
  },
  {
    href: "/staff/reservations",
    label: "رزروها",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    href: "/staff/floor-plan",
    label: "نقشه سالن",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.446-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    ),
  },
  {
    href: "/staff/order-entry",
    label: "ثبت سفارش",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    ),
  },
  {
    href: "/pos",
    label: "صندوق (POS)",
    adminOnly: true,
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2h-2m-4-1v8m4-1H10m4 0V5" />
      </svg>
    ),
  },
]

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, logout } = useAuth()
  useWebSocketQueryInvalidation()
  const staffNavItems = useMemo(
    () =>
      staffNavItemsBase.filter((item: any) => item.adminOnly !== true || user?.role === "admin"),
    [user?.role]
  )

  return (
    <ProtectedRoute allowedRoles={[UserRole.staff, UserRole.admin]}>
      <div className="min-h-screen bg-dark-50 staff-panel" data-staff-panel="true">
        <Sidebar 
          brandLabel="پنل کارکنان" 
          items={staffNavItems} 
          backToSiteHref="/" 
          className="right-0"
          onLogout={logout}
        />

        <main
          className="min-h-screen transition-all duration-300 px-4 py-8 md:px-6 md:py-10 lg:px-8 lg:py-12"
          style={{ marginRight: "16rem" }}
        >
          <div className="container-wide max-w-5xl">
            {children}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  )
}
