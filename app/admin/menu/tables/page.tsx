"use client"

import { Suspense, useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import toast from "react-hot-toast"
import { Copy, Download, Printer, ArrowRight } from "lucide-react"
import Link from "next/link"

function useOrderBaseUrl() {
  if (typeof window === "undefined") return "http://localhost:3000"
  return window.location.origin
}

function AdminMenuTablesPageInner() {
  const searchParams = useSearchParams()
  const highlightTableId = searchParams.get("tableId")
  const [copyTableId, setCopyTableId] = useState<string | null>(null)
  const baseUrl = useOrderBaseUrl()

  const { data: tablesData, isLoading } = useQuery({
    queryKey: ["admin", "tables"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/tables")
      return res.data.tables ?? []
    },
  })

  const tables = tablesData ?? []
  useEffect(() => {
    if (highlightTableId) {
      const el = document.getElementById(`table-card-${highlightTableId}`)
      el?.scrollIntoView({ behavior: "smooth", block: "center" })
    }
  }, [highlightTableId, tables.length])

  const tablesBySection = tables.reduce((acc: Record<string, any[]>, t: any) => {
    const sid = t.section?.id ?? "other"
    if (!acc[sid]) acc[sid] = []
    acc[sid].push(t)
    return acc
  }, {})

  const copyOrderUrl = (tableId: string) => {
    const url = `${baseUrl}/order/t/${tableId}`
    navigator.clipboard.writeText(url).then(
      () => {
        setCopyTableId(tableId)
        toast.success("لینک کپی شد")
        setTimeout(() => setCopyTableId(null), 2000)
      },
      () => toast.error("خطا در کپی")
    )
  }

  const printTableQr = async (table: any) => {
    const orderUrl = `${baseUrl}/order/t/${table.id}`
    let qrDataUrl: string
    try {
      const res = await fetch(`/api/admin/table-qr?tableId=${table.id}`, { credentials: "include" })
      if (!res.ok) throw new Error("QR load failed")
      const blob = await res.blob()
      qrDataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result as string)
        r.onerror = reject
        r.readAsDataURL(blob)
      })
    } catch {
      toast.error("بارگذاری QR برای چاپ ناموفق بود")
      return
    }
    const w = window.open("", "_blank")
    if (!w) return
    w.document.write(`
      <!DOCTYPE html>
      <html dir="rtl">
        <head><meta charset="utf-8"><title>QR میز ${(table.displayName ?? table.name).replace(/</g, "&lt;")}</title></head>
        <body style="font-family: Tahoma; padding: 24px; text-align: center;">
          <h2 style="margin-bottom: 8px;">میز ${(table.displayName ?? table.name).replace(/</g, "&lt;")}</h2>
          <p style="color: #666; font-size: 12px; margin-bottom: 16px;">اسکن کنید برای سفارش</p>
          <img src="${qrDataUrl}" alt="QR" width="280" height="280" style="display: block; margin: 0 auto;" />
          <p style="margin-top: 12px; font-size: 11px; word-break: break-all;">${orderUrl.replace(/</g, "&lt;")}</p>
        </body>
      </html>
    `)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری میزها...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/admin/menu">
          <Button variant="ghost" size="sm">
            <ArrowRight className="w-4 h-4 ml-1" />
            بازگشت به منو
          </Button>
        </Link>
      </div>
      <div>
        <h1 className="h1-persian text-gradient-bronze mb-2">لینک سفارش میز و QR</h1>
        <p className="body-large text-slate-400">برای هر میز لینک سفارش و QR چاپ/دانلود کنید و روی میز قرار دهید.</p>
      </div>

      <div className="space-y-6">
        {Object.entries(tablesBySection).map(([sectionId, sectionTables]) => {
          const section = sectionTables[0]?.section
          return (
            <Card key={sectionId} className="border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-slate-100">
                  {section?.name ?? "سکشن"} – {section?.location?.name ?? ""}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {sectionTables.map((table: any) => (
                    <div
                      key={table.id}
                      id={`table-card-${table.id}`}
                      className={`rounded-lg border p-4 flex flex-col items-center ${highlightTableId === table.id ? "border-bronze-500/60 ring-2 ring-bronze-500/30" : "border-slate-700/50"}`}
                    >
                      <p className="font-semibold text-slate-200 mb-2">
                        میز {table.displayName ?? table.name}
                      </p>
                      <div className="bg-white rounded-lg p-2 mb-3">
                        <img
                          src={`/api/admin/table-qr?tableId=${table.id}`}
                          alt={`QR میز ${table.name}`}
                          width={200}
                          height={200}
                          className="w-[200px] h-[200px]"
                        />
                      </div>
                      <div className="w-full space-y-2">
                        <div className="flex gap-2">
                          <Input
                            readOnly
                            value={`${baseUrl}/order/t/${table.id}`}
                            className="text-xs bg-dark-900 border-slate-600"
                          />
                          <Button
                            size="icon"
                            variant="outline"
                            title="کپی لینک"
                            onClick={() => copyOrderUrl(table.id)}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          <a
                            href={`/api/admin/table-qr?tableId=${table.id}&download=1`}
                            download
                            className="flex-1 inline-flex items-center justify-center h-10 px-4 text-sm rounded-lg bg-transparent border-2 border-bronze-500 text-bronze-500 hover:bg-bronze-500/10 hover:border-bronze-400 hover:text-bronze-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-bronze-500/50"
                          >
                            <Download className="w-4 h-4 ml-1" />
                            دانلود QR
                          </a>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => printTableQr(table)}
                          >
                            <Printer className="w-4 h-4 ml-1" />
                            چاپ
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )
        })}
        {tables.length === 0 && (
          <Card className="border-slate-700/50">
            <CardContent className="py-12 text-center text-slate-500">
              میزی یافت نشد. از بخش سکشن‌ها میز تعریف کنید.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

export default function AdminMenuTablesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-400">در حال بارگذاری...</div>}>
      <AdminMenuTablesPageInner />
    </Suspense>
  )
}
