"use client"

import { Badge } from "@/components/ui/badge"
import { Bell } from "lucide-react"
import { useNotifications } from "@/hooks/useNotifications"
import { cn } from "@/lib/utils/cn"

interface NotificationBadgeProps {
  onClick?: () => void
  className?: string
}

export function NotificationBadge({ onClick, className }: NotificationBadgeProps) {
  const { unreadCount } = useNotifications()

  if (unreadCount === 0) {
    return null
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative inline-flex items-center justify-center",
        className
      )}
    >
      <Bell className="h-5 w-5 text-slate-300" />
      <Badge
        variant="error"
        size="sm"
        className="absolute -top-2 -right-2 min-w-[20px] h-5 flex items-center justify-center px-1.5 animate-pulse"
      >
        {unreadCount > 99 ? "99+" : unreadCount}
      </Badge>
    </button>
  )
}
