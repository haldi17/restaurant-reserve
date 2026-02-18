"use client"

import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { UserRole } from "@prisma/client"
import { Sidebar } from "@/components/layout/Sidebar"

const staffNavItems = [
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
    href: "/staff/layout",
    label: "نقشه سالن",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.446-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    ),
  },
]

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute allowedRoles={[UserRole.staff, UserRole.admin]}>
      <div className="min-h-screen bg-dark-50">
        <Sidebar brandLabel="پنل کارکنان" items={staffNavItems} backToSiteHref="/" className="right-0" />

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
