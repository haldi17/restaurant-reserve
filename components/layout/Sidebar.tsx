"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils/cn"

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
}

export function Sidebar({ brandLabel, items, backToSiteHref, backToSiteLabel = "برگشت به سایت", className }: SidebarProps) {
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
        <div className="space-y-6">
          {items.map((item, index) => {
            // Check if it's a group
            if ("items" in item) {
              const group = item as SidebarGroup
              return (
                <div key={`group-${index}`} className="space-y-2">
                  {group.label && (
                    <p className="sidebar-nav-label px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      {group.label}
                    </p>
                  )}
                  <ul className="space-y-1">
                    {group.items.map((groupItem) => {
                      const isActive = pathname === groupItem.href
                      return (
                        <li key={groupItem.href}>
                          <Link
                            href={groupItem.href}
                            className={cn(
                              "sidebar-nav-item flex items-center gap-3 rounded-xl px-4 py-3 no-underline transition-all duration-200",
                              "border-l-2 border-transparent",
                              isActive
                                ? "bg-bronze-500/15 text-bronze-400 border-l-bronze-500"
                                : "text-slate-400 hover:bg-dark-200/80 hover:text-slate-200"
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                                isActive ? "bg-bronze-500/20 text-bronze-400" : "text-slate-500"
                              )}
                            >
                              {groupItem.icon}
                            </span>
                            <span>{groupItem.label}</span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            } else {
              // Regular item
              const sidebarItem = item as SidebarItem
              const isActive = pathname === sidebarItem.href
              return (
                <ul key={sidebarItem.href} className="space-y-1">
                  <li>
                    <Link
                      href={sidebarItem.href}
                      className={cn(
                        "sidebar-nav-item flex items-center gap-3 rounded-xl px-4 py-3 no-underline transition-all duration-200",
                        "border-l-2 border-transparent",
                        isActive
                          ? "bg-bronze-500/15 text-bronze-400 border-l-bronze-500"
                          : "text-slate-400 hover:bg-dark-200/80 hover:text-slate-200"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                          isActive ? "bg-bronze-500/20 text-bronze-400" : "text-slate-500"
                        )}
                      >
                        {sidebarItem.icon}
                      </span>
                      <span>{sidebarItem.label}</span>
                    </Link>
                  </li>
                </ul>
              )
            }
          })}
        </div>
      </nav>

      {/* Footer: back to site + accent */}
      {backToSiteHref && (
        <div className="shrink-0 border-t border-white/5 p-4">
          <Link
            href={backToSiteHref}
            className="sidebar-nav-item flex items-center gap-3 rounded-xl px-4 py-3 text-slate-400 no-underline hover:bg-dark-200/80 hover:text-slate-200 transition-colors"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {backToSiteLabel}
          </Link>
        </div>
      )}
      <div className="shrink-0 h-1 bg-gradient-to-l from-bronze-500/30 via-blue-500/30 to-transparent" />
    </aside>
  )
}
