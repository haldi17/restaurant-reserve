"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function StaffPOSRedirectPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/staff/order-entry")
  }, [router])
  return (
    <div className="flex items-center justify-center min-h-[40vh]">
      <div className="text-slate-400">در حال انتقال به صندوق...</div>
    </div>
  )
}
