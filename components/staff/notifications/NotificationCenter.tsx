"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useNotifications } from "@/hooks/useNotifications"
import { Notification } from "@/lib/notifications/types"
import { format, formatDistanceToNow } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { X, Check, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils/cn"

interface NotificationCenterProps {
  open: boolean
  onClose: () => void
}

export function NotificationCenter({ open, onClose }: NotificationCenterProps) {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
  } = useNotifications()

  // Group notifications by date
  const groupedNotifications = notifications.reduce(
    (groups: Record<string, Notification[]>, notif) => {
      const dateKey = format(new Date(notif.timestamp), "yyyy-MM-dd", {
        locale: faIR,
      })
      if (!groups[dateKey]) {
        groups[dateKey] = []
      }
      groups[dateKey].push(notif)
      return groups
    },
    {}
  )

  const sortedDates = Object.keys(groupedNotifications).sort(
    (a, b) => new Date(b).getTime() - new Date(a).getTime()
  )

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [open])

  if (!open) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-dark-900 border-l border-slate-700 z-50 flex flex-col shadow-2xl">
        <CardHeader className="border-b border-slate-700 flex-shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              اعلان‌ها
              {unreadCount > 0 && (
                <Badge variant="error" size="sm">
                  {unreadCount}
                </Badge>
              )}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={markAllAsRead}
              className="mt-2 w-full"
            >
              <Check className="h-4 w-4 ml-1" />
              علامت‌گذاری همه به عنوان خوانده شده
            </Button>
          )}
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-0">
          {notifications.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-slate-400">هیچ اعلانی وجود ندارد</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-700">
              {sortedDates.map((dateKey) => {
                const dateNotifications = groupedNotifications[dateKey]
                const date = new Date(dateKey)

                return (
                  <div key={dateKey}>
                    <div className="px-4 py-2 bg-slate-800/50 sticky top-0 z-10">
                      <p className="text-sm font-medium text-slate-300">
                        {format(date, "EEEE، d MMMM yyyy", { locale: faIR })}
                      </p>
                    </div>
                    {dateNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className={cn(
                          "px-4 py-3 hover:bg-slate-800/50 transition-colors cursor-pointer border-r-4",
                          notif.read
                            ? "border-transparent"
                            : notif.priority === "high"
                            ? "border-error-500"
                            : notif.priority === "medium"
                            ? "border-warning-500"
                            : "border-blue-500"
                        )}
                        onClick={() => {
                          if (!notif.read) {
                            markAsRead(notif.id)
                          }
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <p className="font-medium text-slate-100 mb-1">
                              {notif.title}
                            </p>
                            <p className="text-sm text-slate-400 mb-2">
                              {notif.message}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatDistanceToNow(new Date(notif.timestamp), {
                                addSuffix: true,
                                locale: faIR,
                              })}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={(e) => {
                              e.stopPropagation()
                              removeNotification(notif.id)
                            }}
                            className="shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </div>
    </>
  )
}
