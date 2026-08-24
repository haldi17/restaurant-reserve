"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export interface CustomerFormValues {
  name: string
  userId: string
}

export interface CustomerFormProps {
  initial?: Partial<CustomerFormValues>
  userOptions: { id: string; name: string | null; phone: string | null }[]
  onSubmit: (values: CustomerFormValues) => void
  onCancel?: () => void
  isSubmitting?: boolean
}

export function CustomerForm(props: CustomerFormProps) {
  const { initial, userOptions, onSubmit, onCancel, isSubmitting } = props
  const [name, setName] = useState(initial?.name ?? "")
  const [userId, setUserId] = useState(initial?.userId ?? "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({ name: name.trim(), userId: userId.trim() || "" })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label className="text-slate-300">نام (اختیاری)</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام مشتری" className="mt-1 bg-dark-200 border-slate-600" />
      </div>
      <div>
        <Label className="text-slate-300">کاربر سایت (اختیاری)</Label>
        <Select value={userId || "none"} onValueChange={(v) => setUserId(v === "none" ? "" : v)}>
          <SelectTrigger className="mt-1 bg-dark-200 border-slate-600">
            <SelectValue placeholder="بدون اتصال" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">بدون اتصال</SelectItem>
            {userOptions.map((u) => (
              <SelectItem key={u.id} value={u.id}>{u.name || u.phone || u.id}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2 justify-end pt-2">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>انصراف</Button>}
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "در حال ذخیره..." : "ذخیره"}</Button>
      </div>
    </form>
  )
}
