"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function AdminCustomersRedirectPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/admin/clients")
  }, [router])
  return (
    <div className="flex items-center justify-center min-h-[200px] text-slate-400">
      در حال انتقال به صفحه مشتریان...
    </div>
  )
}
