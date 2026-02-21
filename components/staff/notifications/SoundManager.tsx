"use client"

import { useEffect, useRef, useState } from "react"
import { useNotifications } from "@/hooks/useNotifications"
import { NotificationPriority } from "@/lib/notifications/types"

interface SoundManagerProps {
  enabled?: boolean
}

export function SoundManager({ enabled = true }: SoundManagerProps) {
  const { notifications } = useNotifications()
  const [isMuted, setIsMuted] = useState(false)
  const lastNotificationId = useRef<string | null>(null)

  useEffect(() => {
    if (!enabled || isMuted || notifications.length === 0) return

    const latestNotification = notifications[0]
    if (latestNotification.id === lastNotificationId.current) return

    lastNotificationId.current = latestNotification.id

    // Only play sound for new notifications (not read)
    if (latestNotification.read) return

    try {
      // Create audio context for sound playback
      const audioContext = new (window.AudioContext ||
        (window as any).webkitAudioContext)()

      // Generate a simple beep sound based on priority
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)

      // Different frequencies for different priorities
      const frequency =
        latestNotification.priority === "high"
          ? 800
          : latestNotification.priority === "medium"
          ? 600
          : 400

      oscillator.frequency.value = frequency
      oscillator.type = "sine"

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + 0.2
      )

      oscillator.start(audioContext.currentTime)
      oscillator.stop(audioContext.currentTime + 0.2)
    } catch (error) {
      // Browser may block autoplay - silently fail
      console.debug("Sound playback not available:", error)
    }
  }, [notifications, enabled, isMuted])

  // Expose mute toggle (can be used by parent component)
  return {
    isMuted,
    setIsMuted,
  }
}

// Hook version for easier use
export function useSoundManager(enabled: boolean = true) {
  const { notifications } = useNotifications()
  const [isMuted, setIsMuted] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("sound_muted") === "true"
    }
    return false
  })

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("sound_muted", String(isMuted))
    }
  }, [isMuted])

  const lastNotificationId = useRef<string | null>(null)

  useEffect(() => {
    if (!enabled || isMuted || notifications.length === 0) return

    const latestNotification = notifications[0]
    if (
      latestNotification.id === lastNotificationId.current ||
      latestNotification.read
    )
      return

    lastNotificationId.current = latestNotification.id

    try {
      const audioContext = new (window.AudioContext ||
        (window as any).webkitAudioContext)()
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)

      const frequency =
        latestNotification.priority === "high"
          ? 800
          : latestNotification.priority === "medium"
          ? 600
          : 400

      oscillator.frequency.value = frequency
      oscillator.type = "sine"

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + 0.2
      )

      oscillator.start(audioContext.currentTime)
      oscillator.stop(audioContext.currentTime + 0.2)
    } catch (error) {
      // Silently fail if autoplay is blocked
    }
  }, [notifications, enabled, isMuted])

  return { isMuted, setIsMuted }
}
