"use client"

import { RestaurantLayout } from "@/components/reservation/RestaurantLayout"

export default function StaffLayoutPage() {
  return (
    <div className="p-6">
      <h1 className="mb-6 text-3xl font-bold text-gold">نقشه سالن</h1>
      <RestaurantLayout />
    </div>
  )
}
