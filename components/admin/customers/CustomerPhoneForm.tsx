"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface CustomerPhoneFormValues {
  phone: string
  label?: string | null
  isDefault?: boolean
}

export interface CustomerPhoneFormProps {
  initial?: Partial<CustomerPhoneFormValues>
  onSubmit: (values: CustomerPhoneFormValues) => void
  onCancel?: () => void
  isSubmitting?: boolean
}

export function CustomerPhoneForm({
  initial,
  onSubmit,
  onCancel,
  isSubmitting,
}: CustomerPhoneFormProps) {
  const [phone, setPhone] = useState(initial?.phone ?? "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) return
    onSubmit({
      phone: phone.trim(),
      label: null,
      isDefault: false,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label className="text-slate-300">شماره تلفن</Label>
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="09123456789"
          required
          className="mt-1 bg-dark-200 border-slate-600"
        />
      </div>
      <div className="flex gap-2 justify-end pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            انصراف
          </Button>
        )}
        <Button type="submit" disabled={!phone.trim() || isSubmitting}>
          {isSubmitting ? "در حال ذخیره..." : "ذخیره"}
        </Button>
      </div>
    </form>
  )
}
