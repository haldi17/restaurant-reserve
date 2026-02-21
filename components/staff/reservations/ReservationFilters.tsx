"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MultiSelect } from "@/components/ui/multi-select"
import { useMemo } from "react"

interface ReservationFiltersProps {
  dateFilter: Date | null
  locationFilter: string | undefined
  sectionFilter: string[]
  statusFilter: string
  sections: Array<{ id: string; name: string; location?: { id: string; name: string } }>
  locations?: Array<{ id: string; name: string }>
  onDateChange: (date: Date | null) => void
  onLocationChange: (locationId: string | undefined) => void
  onSectionChange: (sectionIds: string[]) => void
  onStatusChange: (status: string) => void
  onClear: () => void
}

export function ReservationFilters({
  dateFilter,
  locationFilter,
  sectionFilter,
  statusFilter,
  sections,
  locations,
  onDateChange,
  onLocationChange,
  onSectionChange,
  onStatusChange,
  onClear,
}: ReservationFiltersProps) {
  // Filter sections based on location filter
  const filteredSections = useMemo(() => {
    if (!locationFilter) return sections
    return sections.filter((section) => section.location?.id === locationFilter)
  }, [sections, locationFilter])

  // Get unique locations from sections
  const availableLocations = useMemo(() => {
    if (locations) return locations
    const locationMap = new Map<string, { id: string; name: string }>()
    sections.forEach((section) => {
      if (section.location && !locationMap.has(section.location.id)) {
        locationMap.set(section.location.id, section.location)
      }
    })
    return Array.from(locationMap.values())
  }, [sections, locations])

  const sectionOptions = filteredSections.map((section) => ({
    value: section.id,
    label: section.location
      ? `${section.location.name} - ${section.name}`
      : section.name,
  }))

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>فیلترها</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <PersianDatePicker
              value={dateFilter}
              onChange={onDateChange}
              placeholder="فیلتر بر اساس تاریخ"
            />
          </div>
          {availableLocations.length > 0 && (
            <Select
              value={locationFilter || undefined}
              onValueChange={(value) =>
                onLocationChange(value === "all" ? undefined : value)
              }
            >
              <SelectTrigger className="flex-1 min-w-[200px]">
                <SelectValue placeholder="همه مکان‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه مکان‌ها</SelectItem>
                {availableLocations.map((location) => (
                  <SelectItem key={location.id} value={location.id}>
                    {location.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex-1 min-w-[200px]">
            <MultiSelect
              options={sectionOptions}
              value={sectionFilter}
              onChange={onSectionChange}
              placeholder="همه سکشن‌ها"
              maxDisplay={2}
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={onStatusChange}
          >
            <SelectTrigger className="flex-1 min-w-[200px]">
              <SelectValue placeholder="وضعیت" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه</SelectItem>
              <SelectItem value="pending">در انتظار</SelectItem>
              <SelectItem value="confirmed">تایید شده</SelectItem>
              <SelectItem value="seated">نشسته</SelectItem>
              <SelectItem value="payment_completed">پرداخت انجام شده</SelectItem>
              <SelectItem value="cancelled">لغو شده</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={onClear}>
            پاک کردن فیلترها
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
