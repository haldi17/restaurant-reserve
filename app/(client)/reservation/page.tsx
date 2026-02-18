"use client"

import { useState } from "react"
import { useAuth } from "@/hooks/useAuth"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { ReservationFlow } from "@/components/reservation/ReservationFlow"

export default function ReservationPage() {
  return (
    <ProtectedRoute>
      <ReservationFlow />
    </ProtectedRoute>
  )
}
