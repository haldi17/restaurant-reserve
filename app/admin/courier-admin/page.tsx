"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import toast from "react-hot-toast"
import { ClipboardList, Plus, Trash2, Edit2, UserPlus } from "lucide-react"

type CourierAdminUser = {
  id: string
  phone: string
  name: string | null
  role: string
  createdAt: string
}

export default function AdminCourierAdminPage() {
  const queryClient = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [addPhone, setAddPhone] = useState("")
  const [addName, setAddName] = useState("")
  const [addPassword, setAddPassword] = useState("")
  const [addConfirmPassword, setAddConfirmPassword] = useState("")

  const [editing, setEditing] = useState<CourierAdminUser | null>(null)
  const [editName, setEditName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [editPassword, setEditPassword] = useState("")

  const [deleteUser, setDeleteUser] = useState<CourierAdminUser | null>(null)

  const { data: usersData, isLoading } = useQuery({
    queryKey: ["admin", "courier-admins"],
    queryFn: async () => {
      const res = await axios.get("/api/admin/courier-admins")
      return res.data.users ?? []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (payload: { phone: string; name: string; password: string }) => {
      const res = await axios.post("/api/admin/courier-admins", payload)
      return res.data.user
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "courier-admins"] })
      setAddOpen(false)
      setAddPhone("")
      setAddName("")
      setAddPassword("")
      setAddConfirmPassword("")
      toast.success("مدیر پیک اضافه شد")
    },
    onError: (e: unknown) => {
      const err = e as { response?: { data?: { error?: string } } }
      toast.error(err.response?.data?.error ?? "خطا")
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      name,
      phone,
      password,
    }: {
      id: string
      name: string
      phone: string
      password?: string
    }) => {
      const payload: { name?: string; phone?: string; password?: string | null } = { name, phone }
      if (password !== undefined) payload.password = password || null
      const res = await axios.patch(`/api/admin/courier-admins/${id}`, payload)
      return res.data.user
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "courier-admins"] })
      setEditing(null)
      setEditName("")
      setEditPhone("")
      setEditPassword("")
      toast.success("مدیر پیک به‌روز شد")
    },
    onError: (e: unknown) => {
      const err = e as { response?: { data?: { error?: string } } }
      toast.error(err.response?.data?.error ?? "خطا")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/courier-admins/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "courier-admins"] })
      setDeleteUser(null)
      toast.success("مدیر پیک حذف شد")
    },
    onError: (e: unknown) => {
      const err = e as { response?: { data?: { error?: string } } }
      toast.error(err.response?.data?.error ?? "خطا")
    },
  })

  const users = (usersData ?? []) as CourierAdminUser[]

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const phone = addPhone.trim().replace(/\D/g, "")
    if (phone.length !== 11 || !addPassword.trim() || addPassword.length < 6) {
      toast.error("شماره موبایل و رمز عبور (حداقل 6 کاراکتر) الزامی است")
      return
    }
    if (addPassword !== addConfirmPassword) {
      toast.error("رمز عبور و تکرار آن یکسان نیستند")
      return
    }
    createMutation.mutate({
      phone,
      name: addName.trim(),
      password: addPassword,
    })
  }

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const phone = editPhone.trim().replace(/\D/g, "")
    if (phone.length !== 11) {
      toast.error("شماره موبایل باید 11 رقم باشد")
      return
    }
    if (editPassword !== undefined && editPassword.length > 0 && editPassword.length < 6) {
      toast.error("رمز عبور باید حداقل 6 کاراکتر باشد")
      return
    }
    updateMutation.mutate({
      id: editing.id,
      name: editName.trim(),
      phone,
      password: editPassword || undefined,
    })
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">مدیران پیک</h1>
        <div className="flex items-center gap-2">
          <Link href="/courier-admin">
            <Button variant="outline" size="sm" className="border-slate-600 text-slate-300">
              <ClipboardList className="ml-2 h-4 w-4" />
              پنل تخصیص سفارش پیک
            </Button>
          </Link>
          <Button onClick={() => setAddOpen(true)}>
            <UserPlus className="ml-2 h-4 w-4" />
            افزودن مدیر پیک
          </Button>
        </div>
      </div>

      <Card className="bg-dark-100 border-slate-700">
        <CardHeader>
          <CardTitle className="text-slate-200">لیست مدیران پیک</CardTitle>
          <p className="text-sm text-slate-400">
            کاربرانی با نقش مدیر پیک می‌توانند از پنل تخصیص سفارش پیک استفاده کنند.
          </p>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-slate-400">در حال بارگذاری...</p>
          ) : users.length === 0 ? (
            <p className="text-slate-400">هنوز مدیر پیکی ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400 text-sm">
                    <th className="py-2 px-3">نام</th>
                    <th className="py-2 px-3">شماره موبایل</th>
                    <th className="py-2 px-3 w-32">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-slate-700/50">
                      <td className="py-3 px-3 text-slate-200">{u.name || "—"}</td>
                      <td className="py-3 px-3 text-slate-200" dir="ltr">
                        {u.phone}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditing(u)
                              setEditName(u.name ?? "")
                              setEditPhone(u.phone)
                              setEditPassword("")
                            }}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-400 hover:text-red-300"
                            onClick={() => setDeleteUser(u)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-dark-100 border-slate-700 text-slate-200">
          <DialogHeader>
            <DialogTitle>افزودن مدیر پیک</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <Label>شماره موبایل</Label>
              <Input
                value={addPhone}
                onChange={(e) => setAddPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="09123456789"
                dir="ltr"
                className="mt-1 bg-dark-50 border-slate-600"
              />
            </div>
            <div>
              <Label>نام (اختیاری)</Label>
              <Input
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder="نام"
                className="mt-1 bg-dark-50 border-slate-600"
              />
            </div>
            <div>
              <Label>رمز عبور (حداقل 6 کاراکتر)</Label>
              <Input
                type="password"
                value={addPassword}
                onChange={(e) => setAddPassword(e.target.value)}
                placeholder="رمز عبور"
                className="mt-1 bg-dark-50 border-slate-600"
              />
            </div>
            <div>
              <Label>تکرار رمز عبور</Label>
              <Input
                type="password"
                value={addConfirmPassword}
                onChange={(e) => setAddConfirmPassword(e.target.value)}
                placeholder="تکرار رمز عبور"
                className="mt-1 bg-dark-50 border-slate-600"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                انصراف
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                افزودن
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="bg-dark-100 border-slate-700 text-slate-200">
          <DialogHeader>
            <DialogTitle>ویرایش مدیر پیک</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleEdit} className="space-y-4">
              <div>
                <Label>شماره موبایل</Label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="09123456789"
                  dir="ltr"
                  className="mt-1 bg-dark-50 border-slate-600"
                />
              </div>
              <div>
                <Label>نام (اختیاری)</Label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="نام"
                  className="mt-1 bg-dark-50 border-slate-600"
                />
              </div>
              <div>
                <Label>رمز عبور جدید (خالی = بدون تغییر)</Label>
                <Input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="رمز عبور جدید"
                  className="mt-1 bg-dark-50 border-slate-600"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  انصراف
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  ذخیره
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteUser} onOpenChange={(open) => !open && setDeleteUser(null)}>
        <DialogContent className="bg-dark-100 border-slate-700 text-slate-200">
          <DialogHeader>
            <DialogTitle>حذف مدیر پیک</DialogTitle>
          </DialogHeader>
          {deleteUser && (
            <p className="text-slate-300">
              آیا از حذف «{deleteUser.name || deleteUser.phone}» از لیست مدیران پیک اطمینان دارید؟ نقش کاربر به
              مشتری تغییر می‌کند.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteUser(null)}>
              انصراف
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteUser && deleteMutation.mutate(deleteUser.id)}
              disabled={deleteMutation.isPending}
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
