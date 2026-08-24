"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Phone, Pencil, Trash2, Check, X } from "lucide-react"
import toast from "react-hot-toast"

export interface CustomerPhoneRecord {
  id: string
  phone: string
  label: string | null
  isDefault: boolean
}

export interface CustomerPhoneListProps {
  customerId: string
  phones: CustomerPhoneRecord[]
  onRefresh: () => void
  /** Client's main phone from account (shown first, read-only) */
  primaryPhone?: string | null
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

export function CustomerPhoneList({
  customerId,
  phones,
  onRefresh,
  primaryPhone,
}: CustomerPhoneListProps) {
  const [showAddInput, setShowAddInput] = useState(false)
  const [newPhoneValue, setNewPhoneValue] = useState("")
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)

  const handleAddClick = () => {
    setShowAddInput(true)
    setNewPhoneValue("")
  }

  const handleAddSave = async () => {
    const num = newPhoneValue.trim()
    if (!num) return
    setAdding(true)
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/phones`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ phone: num, isDefault: false }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || "خطا")
      }
      toast.success("شماره اضافه شد")
      onRefresh()
      setShowAddInput(false)
      setNewPhoneValue("")
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "خطا در ذخیره")
    } finally {
      setAdding(false)
    }
  }

  const handleEditStart = (id: string, current: string) => {
    setEditingId(id)
    setEditingValue(current)
  }

  const handleEditCancel = () => {
    setEditingId(null)
    setEditingValue("")
  }

  const handleEditSave = async () => {
    if (!editingId) return
    const num = editingValue.trim()
    if (!num) return
    setSavingEdit(true)
    try {
      const res = await fetch(
        `/api/admin/customers/${customerId}/phones/${editingId}`,
        {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify({ phone: num }),
        }
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || "خطا")
      }
      toast.success("شماره به‌روز شد")
      onRefresh()
      setEditingId(null)
      setEditingValue("")
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "خطا در ذخیره")
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("حذف این شماره؟")) return
    try {
      const token =
        typeof document !== "undefined"
          ? document.cookie.match(/auth-token=([^;]+)/)?.[1]
          : ""
      const res = await fetch(
        `/api/admin/customers/${customerId}/phones/${id}`,
        {
          method: "DELETE",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      )
      if (!res.ok) throw new Error("خطا")
      toast.success("شماره حذف شد")
      onRefresh()
    } catch {
      toast.error("خطا در حذف")
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-slate-200 font-medium">شماره‌های تماس</h4>
        {!showAddInput && (
          <Button type="button" size="sm" onClick={handleAddClick} className="gap-1">
            <Phone className="w-4 h-4" />
            افزودن شماره
          </Button>
        )}
      </div>
      <ul className="space-y-2">
        {primaryPhone && (
          <li className="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-800/50 border border-slate-600">
            <span className="font-mono text-slate-100">{primaryPhone}</span>
            <span className="text-slate-400 text-xs">شماره ثبت شده در سیستم</span>
          </li>
        )}
        {phones.map((p) => (
          <li
            key={p.id}
            className="flex items-center justify-between gap-2 p-3 rounded-lg bg-dark-200 border border-slate-700"
          >
            {editingId === p.id ? (
              <>
                <Input
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  placeholder="09123456789"
                  className="flex-1 font-mono bg-dark-100 border-slate-600"
                  dir="ltr"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEditSave()}
                  disabled={!editingValue.trim() || savingEdit}
                >
                  <Check className="w-4 h-4 text-green-400" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleEditCancel}
                  disabled={savingEdit}
                >
                  <X className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <>
                <span className="font-mono text-slate-100">{p.phone}</span>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEditStart(p.id, p.phone)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(p.id)}
                    className="text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </>
            )}
          </li>
        ))}
        {showAddInput && (
          <li className="flex items-center gap-2 p-3 rounded-lg bg-dark-200 border border-slate-700 border-dashed">
            <Input
              value={newPhoneValue}
              onChange={(e) => setNewPhoneValue(e.target.value)}
              placeholder="شماره جدید"
              className="flex-1 font-mono bg-dark-100 border-slate-600"
              dir="ltr"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddSave()
                if (e.key === "Escape") setShowAddInput(false)
              }}
            />
            <Button
              type="button"
              size="sm"
              onClick={handleAddSave}
              disabled={!newPhoneValue.trim() || adding}
            >
              {adding ? "..." : "ذخیره"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => { setShowAddInput(false); setNewPhoneValue(""); }}
              disabled={adding}
            >
              <X className="w-4 h-4" />
            </Button>
          </li>
        )}
      </ul>
      {phones.length === 0 && !primaryPhone && !showAddInput && (
        <p className="text-slate-500 text-sm">شماره‌ای ثبت نشده. روی «افزودن شماره» کلیک کنید.</p>
      )}
    </div>
  )
}
