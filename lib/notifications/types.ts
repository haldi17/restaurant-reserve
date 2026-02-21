export type NotificationType = "reservation" | "system" | "alert"
export type NotificationPriority = "low" | "medium" | "high"

export interface Notification {
  id: string
  type: NotificationType
  priority: NotificationPriority
  title: string
  message: string
  timestamp: Date
  read: boolean
  actionUrl?: string
}
