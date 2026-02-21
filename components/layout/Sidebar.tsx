"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils/cn"
import { Button } from "@/components/ui/button"

export interface SidebarItem {
  href: string
  label: string
  icon: React.ReactNode
}

export interface SidebarGroup {
  label?: string
  items: SidebarItem[]
}

interface SidebarProps {
  brandLabel: string
  items: (SidebarItem | SidebarGroup)[]
  backToSiteHref?: string
  backToSiteLabel?: string
  className?: string
  onLogout?: () => void
}

export function Sidebar({ brandLabel, items, backToSiteHref, backToSiteLabel = "برگشت به سایت", className, onLogout }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside
      className={cn(
        "fixed top-0 bottom-0 z-40 w-64 flex flex-col",
        "border-l border-white/5",
        "bg-dark-100/95 backdrop-blur-xl supports-[backdrop-filter]:bg-dark-100/98",
        "transition-all duration-300",
        className
      )}
    >
      {/* Brand */}
      <div className="flex h-20 shrink-0 items-center px-6 border-b border-white/5">
        <Link
          href={items[0]?.href ?? "#"}
          className="nav-brand text-slate-100 no-underline hover:text-bronze-400 transition-colors"
        >
          <span className="text-gradient-bronze">{brandLabel}</span>
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-6 px-4">
        <p className="sidebar-nav-label px-3 mb-4">منو</p>
        <div className="space-y-4">
          {items.map((item, index) => {
            // Check if it's a group
            if ("items" in item) {
              const group = item as SidebarGroup
              const hasActiveItem = group.items.some((groupItem) => pathname === groupItem.href)
              
              return (
                <div key={`group-${index}`} className="space-y-1">
                  {/* Group Header - subtle and elegant */}
                  {group.label && (
                    <div className="px-4 py-2.5 mb-1">
                      <div className="flex items-center gap-2">
                        <div className="h-px flex-1 bg-gradient-to-l from-transparent via-slate-600 to-transparent" />
                        <p className="text-xs font-medium text-slate-500 uppercase tracking-widest whitespace-nowrap">
                          {group.label}
                        </p>
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-600 to-transparent" />
                      </div>
                    </div>
                  )}
                  {/* Submenu items - indented with connecting line */}
                  <div className="relative mr-6 space-y-0.5">
                    {/* Vertical connecting line */}
                    <div className="absolute right-0 top-0 bottom-2 w-px bg-gradient-to-b from-slate-600/50 via-slate-600/30 to-transparent" />
                    <ul className="space-y-0.5">
                      {group.items.map((groupItem, itemIndex) => {
                        const isActive = pathname === groupItem.href
                        const isLast = itemIndex === group.items.length - 1
                        return (
                          <li key={groupItem.href} className="relative">
                            {/* Horizontal connector line */}
                            <div className="absolute right-0 top-1/2 w-6 h-px bg-gradient-to-l from-slate-600/50 to-transparent" />
                            {/* Dot connector */}
                            {!isLast && (
                              <div className="absolute right-0 top-1/2 w-1.5 h-1.5 -translate-y-1/2 rounded-full bg-slate-600/40" />
                            )}
                            <Link
                              href={groupItem.href}
                              className={cn(
                                "sidebar-nav-item flex items-center gap-2.5 rounded-lg px-3 py-2 no-underline transition-all duration-200 relative",
                                "mr-6",
                                isActive
                                  ? "bg-gradient-to-l from-bronze-500/15 to-transparent text-bronze-400"
                                  : "text-slate-500 hover:bg-dark-200/50 hover:text-slate-300"
                              )}
                            >
                              <span
                                className={cn(
                                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors text-xs",
                                  isActive 
                                    ? "bg-bronze-500/20 text-bronze-400" 
                                    : "text-slate-500"
                                )}
                              >
                                {groupItem.icon}
                              </span>
                              <span className="text-sm">{groupItem.label}</span>
                              {isActive && (
                                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-bronze-500 rounded-l-full" />
                              )}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </div>
              )
            } else {
              // Regular item - more prominent styling
              const sidebarItem = item as SidebarItem
              const isActive = pathname === sidebarItem.href
              return (
                <div key={sidebarItem.href} className="space-y-1">
                  <Link
                    href={sidebarItem.href}
                    className={cn(
                      "sidebar-nav-item flex items-center gap-3 rounded-xl px-4 py-3 no-underline transition-all duration-200",
                      "border-l-2 border-transparent relative",
                      isActive
                        ? "bg-gradient-to-l from-bronze-500/20 via-bronze-500/10 to-transparent text-bronze-400 border-l-bronze-500 shadow-bronze-glow/20"
                        : "text-slate-300 hover:bg-dark-200/80 hover:text-slate-100 hover:border-l-slate-600"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
                        isActive 
                          ? "bg-gradient-bronze text-white shadow-bronze-glow/30" 
                          : "text-slate-400 bg-slate-700/40"
                      )}
                    >
                      {sidebarItem.icon}
                    </span>
                    <span className="font-medium">{sidebarItem.label}</span>
                    {isActive && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-gradient-to-b from-bronze-500 to-bronze-400 rounded-r-full shadow-bronze-glow/50" />
                    )}
                  </Link>
                </div>
              )
            }
          })}
        </div>
      </nav>

      {/* Footer: back to site + logout + accent */}
      <div className="shrink-0 border-t border-white/5 p-4 space-y-2">
        {backToSiteHref && (
          <Link
            href={backToSiteHref}
            className="sidebar-nav-item flex items-center gap-3 rounded-xl px-4 py-3 text-slate-400 no-underline hover:bg-dark-200/80 hover:text-slate-200 transition-colors"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {backToSiteLabel}
          </Link>
        )}
        {onLogout && (
          <Button
            variant="ghost"
            onClick={onLogout}
            className="w-full justify-start gap-3 rounded-xl px-4 py-3 text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            خروج
          </Button>
        )}
      </div>
      <div className="shrink-0 h-1 bg-gradient-to-l from-bronze-500/30 via-blue-500/30 to-transparent" />
    </aside>
  )
}
