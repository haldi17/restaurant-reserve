"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils/cn"
import { useState } from "react"

const mainNav: { href: string; label: string; primary?: boolean; authOnly?: boolean }[] = [
  { href: "/", label: "خانه" },
  { href: "/reservation", label: "رزرو میز", primary: true },
  { href: "/my-reservations", label: "رزروهای من", authOnly: true },
]

export function SiteHeader() {
  const pathname = usePathname()
  const { user, isAuthenticated, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  if (pathname?.startsWith("/admin") || pathname?.startsWith("/staff")) {
    return null
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-dark-50/80 backdrop-blur-xl">
      <div className="page-frame flex h-20 items-center justify-between gap-4">
        {/* Brand */}
        <Link
          href="/"
          className="nav-brand flex shrink-0 items-center gap-3 text-slate-100 no-underline transition-colors hover:text-bronze-400"
        >
          <span className="text-gradient-bronze">کاوو لانژ</span>
        </Link>

        {/* Desktop nav – centered */}
        <nav className="hidden flex-1 items-center justify-center gap-1 md:flex md:gap-2">
          {mainNav.map((item) => {
            if (item.authOnly && !isAuthenticated) return null
            const isActive = pathname === item.href
            const isReservation = item.primary
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group nav-link relative px-4 py-3 rounded-xl text-slate-300 no-underline transition-colors duration-200",
                  "hover:text-slate-100",
                  isActive && "text-bronze-400",
                  isReservation && "font-semibold"
                )}
              >
                <span className="relative z-10">{item.label}</span>
                {isActive ? (
                  <span
                    className="absolute bottom-2 right-4 left-4 h-0.5 rounded-full bg-bronze-500"
                    aria-hidden
                  />
                ) : (
                  <span
                    className="absolute bottom-2 right-4 left-4 h-0.5 scale-x-0 rounded-full bg-bronze-500/60 transition-transform duration-300 origin-center group-hover:scale-x-100"
                    aria-hidden
                  />
                )}
              </Link>
            )
          })}
        </nav>

        {/* Right side (RTL: start): auth + CTA */}
        <div className="flex shrink-0 items-center gap-3">
          {isAuthenticated ? (
            <>
              {user?.role === "admin" && (
                <Link href="/admin" className="hidden sm:block">
                  <Button variant="ghost" size="sm" className="nav-link-sm">
                    پنل مدیریت
                  </Button>
                </Link>
              )}
              {user?.role === "staff" && (
                <Link href="/staff" className="hidden sm:block">
                  <Button variant="ghost" size="sm" className="nav-link-sm">
                    پنل کارکنان
                  </Button>
                </Link>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => logout()}
                className="nav-link-sm"
              >
                خروج
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button size="md" className="nav-link-sm shadow-bronze-premium">
                ورود
              </Button>
            </Link>
          )}
          <Link href="/reservation" className="hidden sm:block">
            <Button size="md" className="nav-link shadow-bronze-premium">
              رزرو میز
            </Button>
          </Link>

          {/* Mobile menu button */}
          <button
            type="button"
            className="md:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 text-slate-300 hover:bg-dark-200 hover:text-slate-100"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label="منو"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-white/5 bg-dark-50/95 backdrop-blur-xl">
          <div className="page-frame flex flex-col gap-1 py-4">
            {mainNav.map((item) => {
              if (item.authOnly && !isAuthenticated) return null
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "nav-link block px-4 py-3 rounded-xl no-underline transition-colors",
                    isActive ? "bg-bronze-500/20 text-bronze-400" : "text-slate-300 hover:bg-dark-200 hover:text-slate-100"
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
            {isAuthenticated && user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="nav-link block px-4 py-3 rounded-xl text-slate-300 no-underline hover:bg-dark-200 hover:text-slate-100"
              >
                پنل مدیریت
              </Link>
            )}
            {isAuthenticated && user?.role === "staff" && (
              <Link
                href="/staff"
                onClick={() => setMobileMenuOpen(false)}
                className="nav-link block px-4 py-3 rounded-xl text-slate-300 no-underline hover:bg-dark-200 hover:text-slate-100"
              >
                پنل کارکنان
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
