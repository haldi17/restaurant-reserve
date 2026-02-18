"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SectionFloorPlanViewer } from "./SectionFloorPlanViewer"
import { cn } from "@/lib/utils/cn"
import { CheckCircle2, XCircle } from "lucide-react"

interface TableSelectorProps {
  sectionId: string
  selectedDate: Date
  selectedSans: string
  guestCount: number
  selectedTableId?: string | null
  onTableSelect: (tableId: string | null) => void
  onSkip?: () => void
}

export function TableSelector({
  sectionId,
  selectedDate,
  selectedSans,
  guestCount,
  selectedTableId,
  onTableSelect,
  onSkip,
}: TableSelectorProps) {
  const [showFloorPlan, setShowFloorPlan] = useState(true)

  // Fetch section floor plan and tables
  const { data: sectionFloorPlanData, isLoading: isLoadingFloorPlan } = useQuery({
    queryKey: ["section-floor-plan", sectionId],
    queryFn: async () => {
      const response = await axios.get(`/api/sections/${sectionId}/floor-plan`)
      return {
        sectionFloorPlan: response.data.sectionFloorPlan,
        tables: response.data.tables || [],
      }
    },
    enabled: !!sectionId,
  })

  // Fetch table availability
  const { data: tableAvailability } = useQuery({
    queryKey: ["table-availability", sectionId, selectedDate, selectedSans],
    queryFn: async () => {
      if (!sectionFloorPlanData?.tables) return {}
      
      const availabilityMap: Record<string, boolean> = {}
      
      await Promise.all(
        sectionFloorPlanData.tables.map(async (table: any) => {
          try {
            const response = await axios.get(
              `/api/tables/${table.id}/availability?date=${selectedDate.toISOString()}&sans=${selectedSans}`
            )
            availabilityMap[table.id] = response.data.available
          } catch {
            availabilityMap[table.id] = false
          }
        })
      )
      
      return availabilityMap
    },
    enabled: !!sectionFloorPlanData?.tables && !!selectedDate && !!selectedSans,
  })

  const tables = sectionFloorPlanData?.tables || []
  const sectionFloorPlan = sectionFloorPlanData?.sectionFloorPlan

  // Filter tables by capacity
  const suitableTables = tables.filter((table: any) => table.capacity >= guestCount)
  const availableTables = suitableTables.filter(
    (table: any) => tableAvailability?.[table.id] !== false
  )
  const unavailableTables = tables.filter(
    (table: any) => !suitableTables.includes(table) || tableAvailability?.[table.id] === false
  )

  const selectedTable = tables.find((t: any) => t.id === selectedTableId)

  if (isLoadingFloorPlan) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-slate-400">در حال بارگذاری نقشه...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="h2-persian text-slate-100 mb-3">انتخاب میز</h3>
        <p className="body-large text-slate-400">
          میز مورد نظر خود را انتخاب کنید یا بدون انتخاب میز ادامه دهید
        </p>
      </div>

      {/* Toggle view */}
      <div className="flex items-center justify-center gap-2">
        <Button
          variant={showFloorPlan ? "primary" : "secondary"}
          size="sm"
          onClick={() => setShowFloorPlan(true)}
        >
          نمایش نقشه
        </Button>
        <Button
          variant={!showFloorPlan ? "primary" : "secondary"}
          size="sm"
          onClick={() => setShowFloorPlan(false)}
        >
          نمایش لیست
        </Button>
      </div>

      {showFloorPlan ? (
        /* Floor Plan View */
        <SectionFloorPlanViewer
          sectionFloorPlan={sectionFloorPlan}
          tables={tables}
          selectedTableId={selectedTableId}
          onTableSelect={onTableSelect}
          availableTables={availableTables.map((t: any) => t.id)}
          unavailableTables={unavailableTables.map((t: any) => t.id)}
          guestCount={guestCount}
          className="h-[500px]"
        />
      ) : (
        /* List View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {availableTables.map((table: any) => {
            const isSelected = selectedTableId === table.id
            const isAvailable = tableAvailability?.[table.id] !== false

            return (
              <Card
                key={table.id}
                variant="outlined"
                className={cn(
                  "cursor-pointer transition-all duration-300 hover:scale-105",
                  {
                    "border-bronze-500 bg-bronze-500/10": isSelected,
                    "border-slate-700 hover:border-bronze-500/50": !isSelected,
                  }
                )}
                onClick={() => isAvailable && onTableSelect(table.id)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-semibold text-slate-100 mb-1">{table.name}</h4>
                      <p className="text-sm text-slate-400">ظرفیت: {table.capacity} نفر</p>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-5 h-5 text-bronze-400 flex-shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="success" size="sm">
                      در دسترس
                    </Badge>
                    {table.tableType && (
                      <Badge variant="secondary" size="sm">
                        {table.tableType === "round" ? "گرد" : table.tableType === "square" ? "مربع" : "مستطیل"}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}

          {availableTables.length === 0 && (
            <div className="col-span-full text-center py-12">
              <XCircle className="w-16 h-16 mx-auto mb-4 text-slate-500" />
              <p className="text-slate-400 mb-2">
                میز در دسترسی برای {guestCount} نفر یافت نشد
              </p>
              <p className="text-sm text-slate-500">
                می‌توانید بدون انتخاب میز ادامه دهید
              </p>
            </div>
          )}
        </div>
      )}

      {/* Selected table info */}
      {selectedTable && (
        <Card variant="outlined" className="border-bronze-500 bg-bronze-500/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-100">میز انتخاب شده: {selectedTable.name}</p>
                <p className="text-sm text-slate-400">ظرفیت: {selectedTable.capacity} نفر</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onTableSelect(null)}
              >
                حذف انتخاب
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  )
}
