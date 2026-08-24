"use client"

import React, { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AddressMapPicker } from "./AddressMapPicker"

export interface CustomerAddressFormValues {
  label: string
  address: string
  latitude: number | null
  longitude: number | null
  phone: string
  isDefault: boolean
}

export interface CustomerAddressFormProps {
  initial?: Partial<CustomerAddressFormValues>
  onSubmit: (values: CustomerAddressFormValues) => void
  onCancel?: () => void
  isSubmitting?: boolean
}

export function CustomerAddressForm(props: CustomerAddressFormProps) {
  const { initial, onSubmit, onCancel, isSubmitting } = props
  const [address, setAddress] = useState(initial?.address ?? "")
  const [latitude, setLatitude] = useState<number | null>(initial?.latitude ?? null)
  const [longitude, setLongitude] = useState<number | null>(initial?.longitude ?? null)
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false)

  const handleLatLngChange = useCallback((lat: number | null, lng: number | null) => {
    setLatitude(lat)
    setLongitude(lng)
  }, [])

  const handleAddressSuggest = useCallback((suggested: string) => {
    setAddress((prev) => prev || suggested)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!address.trim()) return
    onSubmit({
      label: "",
      address: address.trim(),
      latitude,
      longitude,
      phone: "",
      isDefault,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <AddressMapPicker
        latitude={latitude}
        longitude={longitude}
        onLatLngChange={handleLatLngChange}
        onAddressSuggest={handleAddressSuggest}
        height={280}
      />
      <div>
        <Label className="text-slate-300">آدرس (متن)</Label>
        <textarea
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="آدرس کامل"
          required
          className="mt-1 w-full min-h-[80px] rounded-xl border-2 border-slate-600 bg-dark-200 px-4 py-2 text-slate-100"
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="addr-default"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="rounded border-slate-600"
        />
        <Label htmlFor="addr-default" className="text-slate-300 cursor-pointer">
          آدرس پیش‌فرض
        </Label>
      </div>
      <div className="flex gap-2 justify-end pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            انصراف
          </Button>
        )}
        <Button type="submit" disabled={!address.trim() || isSubmitting}>
          {isSubmitting ? "در حال ذخیره..." : "ذخیره آدرس"}
        </Button>
      </div>
    </form>
  )
}
