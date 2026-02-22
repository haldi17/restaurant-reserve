"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import toast from "react-hot-toast"

const queryKey = ["admin", "payment-gateways"] as const

type GatewayRow = { id: string; slug: string; name: string; isActive: boolean }

export default function AdminPaymentGatewaysPage() {
  const queryClient = useQueryClient()

  const { data: listData, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await axios.get("/api/admin/payment-gateways")
      return res.data.gateways ?? []
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await axios.patch("/api/admin/payment-gateways", { id, isActive })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success("وضعیت درگاه به‌روزرسانی شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) =>
      toast.error(e.response?.data?.error || "خطا در به‌روزرسانی"),
  })

  const gateways: GatewayRow[] = listData ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">درگاه‌های پرداخت</h1>
        <p className="text-slate-400 mt-1">
          درگاه‌های پرداخت آنلاین (مثل سامان) را فعال یا غیرفعال کنید. روش‌های پرداخت از نوع «آنلاین» فقط در صورت فعال بودن درگاه نمایش داده می‌شوند.
        </p>
      </div>

      <Card className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">لیست درگاه‌ها</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-slate-400 py-4">در حال بارگذاری...</p>
          ) : gateways.length === 0 ? (
            <p className="text-slate-400 py-4">درگاهی در سیستم تعریف نشده. پس از اجرای مایگریشن/سید، درگاه‌ها اینجا نمایش داده می‌شوند.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">شناسه</th>
                    <th className="py-2 px-3 text-slate-400 font-medium">فعال</th>
                  </tr>
                </thead>
                <tbody>
                  {gateways.map((g) => (
                    <tr key={g.id} className="border-b border-slate-700/50">
                      <td className="py-2 px-3 text-slate-200">{g.name}</td>
                      <td className="py-2 px-3 text-slate-400 font-mono text-sm">{g.slug}</td>
                      <td className="py-2 px-3">
                        <Switch
                          checked={g.isActive}
                          onCheckedChange={(checked) => {
                            updateMutation.mutate({ id: g.id, isActive: checked })
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
