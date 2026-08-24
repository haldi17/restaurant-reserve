"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CustomerAddressForm, CustomerAddressFormValues } from "./CustomerAddressForm"
import { MapPin, Pencil, Trash2 } from "lucide-react"
import toast from "react-hot-toast"

export interface CustomerAddressRecord {
  id: string
  label: string | null
  address: string
  latitude: number | null
  longitude: number | null
  phone: string | null
  isDefault: boolean
}

export interface CustomerAddressListProps {
  customerId: string
  addresses: CustomerAddressRecord[]
  onRefresh: () => void
}

function getAuthHeaders(): Record<string, string> {
  const token =
    typeof document !== "undefined"
      ? document.cookie.match(/auth-token=([^;]+)/)?.[1]
      : ""
  const h: Record<string, string> = { "Content-Type": "application/json" }
  if (token) h["Authorization"] = `Bearer ${token}`
  return h
}

export function CustomerAddressList(props: CustomerAddressListProps) {
  const { customerId, addresses, onRefresh } = props
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleCreate = () => {
    setEditingId(null)
    setDialogOpen(true)
  }

  const handleEdit = (id: string) => {
    setEditingId(id)
    setDialogOpen(true)
  }

  const handleClose = () => {
    setDialogOpen(false)
    setEditingId(null)
  }

  const handleSubmit = async (values: CustomerAddressFormValues) => {
    setSubmitting(true)
    try {
      if (editingId) {
        const res = await fetch(
          `/api/admin/customers/${customerId}/addresses/${editingId}`,
          { method: "PATCH", headers: getAuthHeaders(), body: JSON.stringify(values) }
        )
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "خطا")
        toast.success("آدرس به‌روز شد")
      } else {
        const res = await fetch(`/api/admin/customers/${customerId}/addresses`, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(values),
        })
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "خطا")
        toast.success("آدرس اضافه شد")
      }
      onRefresh()
      handleClose()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "خطا در ذخیره")
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("حذف این آدرس؟")) return
    try {
      const token =
        typeof document !== "undefined"
          ? document.cookie.match(/auth-token=([^;]+)/)?.[1]
          : ""
      const res = await fetch(
        `/api/admin/customers/${customerId}/addresses/${id}`,
        { method: "DELETE", headers: token ? { Authorization: `Bearer ${token}` } : {} }
      )
      if (!res.ok) throw new Error("خطا")
      toast.success("آدرس حذف شد")
      onRefresh()
    } catch {
      toast.error("خطا در حذف")
    }
  }

  const editing = editingId ? addresses.find((a) => a.id === editingId) : null

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-slate-200 font-medium">آدرس‌ها</h4>
        <Button type="button" size="sm" onClick={handleCreate} className="gap-1">
          <MapPin className="w-4 h-4" />
          افزودن آدرس
        </Button>
      </div>
      <ul className="space-y-2">
        {addresses.length === 0 ? (
          <li className="text-slate-500 text-sm">آدرسی ثبت نشده</li>
        ) : (
          addresses.map((a) => (
            <li
              key={a.id}
              className="flex items-start justify-between gap-2 p-3 rounded-lg bg-dark-200 border border-slate-700"
            >
              <div className="min-w-0">
                <span className="text-slate-300 text-sm">
                  {a.label ? `${a.label}: ` : ""}
                </span>
                <span className="text-slate-100">{a.address}</span>
                {a.phone && (
                  <span className="text-slate-400 text-sm block mt-0.5">{a.phone}</span>
                )}
                {a.isDefault && (
                  <span className="text-bronze text-xs mr-2">پیش‌فرض</span>
                )}
              </div>
              <div className="flex gap-1 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEdit(a.id)}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(a.id)}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </li>
          ))
        )}
      </ul>
      <Dialog open={dialogOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent className="admin-panel bg-dark-100 border-slate-700 max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "ویرایش آدرس" : "افزودن آدرس"}
            </DialogTitle>
          </DialogHeader>
          <CustomerAddressForm
            initial={
              editing
                ? {
                    label: editing.label ?? "",
                    address: editing.address,
                    latitude: editing.latitude,
                    longitude: editing.longitude,
                    phone: editing.phone ?? "",
                    isDefault: editing.isDefault,
                  }
                : undefined
            }
            onSubmit={handleSubmit}
            onCancel={handleClose}
            isSubmitting={submitting}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
