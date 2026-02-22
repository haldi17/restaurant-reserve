"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/** Redirect legacy customer-club URL to client page (all customers are clients). */
export default function CustomerClubRedirectPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/client")
  }, [router])
  return (
    <div className="min-h-screen bg-dark-50 flex items-center justify-center">
      <p className="text-slate-400">در حال انتقال...</p>
    </div>
  )
}
