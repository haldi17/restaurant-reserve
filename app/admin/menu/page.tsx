"use client"

import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { LayoutList, UtensilsCrossed, QrCode } from "lucide-react"

export default function AdminMenuPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1-persian text-gradient-bronze mb-2">منو</h1>
        <p className="body-large text-slate-400">دسته‌ها، آیتم‌ها و لینک سفارش میز</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Link href="/admin/menu/categories">
          <Card className="border-slate-700/50 hover:border-bronze-500/40 transition-colors cursor-pointer h-full">
            <CardContent className="p-6 flex flex-col items-center text-center">
              <LayoutList className="w-12 h-12 text-bronze-400 mb-3" />
              <h2 className="text-lg font-semibold text-slate-100">دسته‌های منو</h2>
              <p className="text-slate-400 text-sm mt-1">مدیریت دسته‌های منو</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/menu/items">
          <Card className="border-slate-700/50 hover:border-bronze-500/40 transition-colors cursor-pointer h-full">
            <CardContent className="p-6 flex flex-col items-center text-center">
              <UtensilsCrossed className="w-12 h-12 text-bronze-400 mb-3" />
              <h2 className="text-lg font-semibold text-slate-100">آیتم‌های منو</h2>
              <p className="text-slate-400 text-sm mt-1">مدیریت آیتم‌ها و گونه‌ها</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/menu/tables">
          <Card className="border-slate-700/50 hover:border-bronze-500/40 transition-colors cursor-pointer h-full">
            <CardContent className="p-6 flex flex-col items-center text-center">
              <QrCode className="w-12 h-12 text-bronze-400 mb-3" />
              <h2 className="text-lg font-semibold text-slate-100">لینک و QR میزها</h2>
              <p className="text-slate-400 text-sm mt-1">چاپ و دانلود QR سفارش میز</p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  )
}
