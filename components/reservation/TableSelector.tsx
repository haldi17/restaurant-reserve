"use client"

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SectionFloorPlanViewer } from "./SectionFloorPlanViewer"
import { cn } from "@/lib/utils/cn"
import {
  CheckCircle2,
  XCircle,
  Users,
  Circle,
  Square,
  RectangleHorizontal,
  AlertCircle,
} from "lucide-react"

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
  const { 
    data: sectionFloorPlanData, 
    isLoading: isLoadingFloorPlan,
    error: floorPlanError,
    isFetching: isFetchingFloorPlan
  } = useQuery({
    queryKey: ["section-floor-plan", sectionId],
    queryFn: async () => {
      if (!sectionId) {
        throw new Error("Section ID is required")
      }
      console.log("[TableSelector] Fetching floor plan for section:", sectionId)
      try {
        const response = await axios.get(`/api/sections/${sectionId}/floor-plan`)
        console.log("[TableSelector] Floor plan API response:", {
          hasSectionFloorPlan: !!response.data?.sectionFloorPlan,
          tablesCount: response.data?.tables?.length || 0,
          sectionFloorPlan: response.data?.sectionFloorPlan ? "exists" : "null"
        })
        if (!response.data) {
          throw new Error("No data received from API")
        }
        return {
          sectionFloorPlan: response.data.sectionFloorPlan,
          tables: response.data.tables || [],
        }
      } catch (error: any) {
        console.error("[TableSelector] API call failed:", {
          sectionId,
          status: error.response?.status,
          message: error.message,
          url: `/api/sections/${sectionId}/floor-plan`
        })
        throw error
      }
    },
    enabled: !!sectionId,
    retry: 1,
    onError: (error: any) => {
      console.error("[TableSelector] Query error:", error)
      if (error.response?.status === 404) {
        console.log("[TableSelector] Section floor plan not found for section:", sectionId)
      } else if (error.response?.status === 403) {
        console.log("[TableSelector] Access denied for section:", sectionId)
      }
    },
  })

  // Debug log when sectionId changes
  useEffect(() => {
    console.log("[TableSelector] Section ID changed:", sectionId, "Query enabled:", !!sectionId)
  }, [sectionId])

  // Fetch table availability with reasons
  const { data: tableAvailability } = useQuery({
    queryKey: ["table-availability", sectionId, selectedDate, selectedSans],
    queryFn: async () => {
      if (!sectionFloorPlanData?.tables) return {}
      
      const availabilityMap: Record<string, { available: boolean; reason?: string; reservation?: any }> = {}
      
      await Promise.all(
        sectionFloorPlanData.tables.map(async (table: any) => {
          try {
            const response = await axios.get(
              `/api/tables/${table.id}/availability?date=${selectedDate.toISOString()}&sans=${selectedSans}`
            )
            availabilityMap[table.id] = {
              available: response.data.available,
              reason: response.data.reason,
              reservation: response.data.reservation,
            }
          } catch {
            availabilityMap[table.id] = {
              available: false,
              reason: "خطا در بررسی وضعیت میز",
            }
          }
        })
      )
      
      return availabilityMap
    },
    enabled: !!sectionFloorPlanData?.tables && !!selectedDate && !!selectedSans,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  })

  const tables = sectionFloorPlanData?.tables || []
  const sectionFloorPlan = sectionFloorPlanData?.sectionFloorPlan

  // Filter tables by capacity
  const suitableTables = tables.filter((table: any) => {
    const tableMaxCapacity = table.maxCapacity || table.capacity
    return tableMaxCapacity >= guestCount
  })
  const availableTables = suitableTables.filter(
    (table: any) => tableAvailability?.[table.id]?.available === true
  )
  const unavailableTables = tables.filter(
    (table: any) => {
      const tableMaxCapacity = table.maxCapacity || table.capacity
      const hasEnoughCapacity = tableMaxCapacity >= guestCount
      const isAvailable = tableAvailability?.[table.id]?.available === true
      return !hasEnoughCapacity || !isAvailable
    }
  )

  const selectedTable = tables.find((t: any) => t.id === selectedTableId)

  // Show loading state
  if (isLoadingFloorPlan || isFetchingFloorPlan) {
    return (
      <div className="flex flex-col items-center justify-center py-12 space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-bronze-500"></div>
        <p className="text-slate-400">در حال بارگذاری نقشه...</p>
        {sectionId && (
          <p className="text-xs text-slate-500">بخش: {sectionId}</p>
        )}
      </div>
    )
  }

  // Show message if sectionId is not provided
  if (!sectionId) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-warning-500 mx-auto mb-3" />
          <p className="text-slate-400">لطفا ابتدا بخش را انتخاب کنید</p>
        </div>
      </div>
    )
  }

  // Show error state if query failed
  if (floorPlanError) {
    const errorMessage = 
      (floorPlanError as any)?.response?.status === 404
        ? "نقشه کف برای این بخش تعریف نشده است"
        : (floorPlanError as any)?.response?.status === 403
        ? "شما دسترسی به این بخش ندارید"
        : "خطا در بارگذاری نقشه کف"

    return (
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="h2-persian text-slate-100 mb-3">انتخاب میز</h3>
          <p className="body-large text-slate-400">
            میز مورد نظر خود را انتخاب کنید یا بدون انتخاب میز ادامه دهید
          </p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <AlertCircle className="w-12 h-12 text-warning-500 mx-auto mb-3" />
            <p className="text-slate-400">{errorMessage}</p>
            <p className="text-sm text-slate-500 mt-2">می‌توانید از لیست میزها استفاده کنید</p>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowFloorPlan(false)}
          >
            نمایش لیست میزها
          </Button>
        </div>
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
          disabled={!sectionFloorPlan}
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
        sectionFloorPlan ? (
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
          <div className="flex items-center justify-center py-12 border border-slate-700 rounded-xl bg-slate-800/50">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-warning-500 mx-auto mb-3" />
              <p className="text-slate-400">نقشه کف برای این بخش تعریف نشده است</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowFloorPlan(false)}
                className="mt-4"
              >
                نمایش لیست میزها
              </Button>
            </div>
          </div>
        )
      ) : (
        /* List View – all tables with status-based coloring and property icons */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {tables.map((table: any) => {
              const isSelected = selectedTableId === table.id
              const isAvailable = tableAvailability?.[table.id] !== false
              const hasEnoughCapacity = table.capacity >= guestCount
              const canSelect = isAvailable && hasEnoughCapacity

              const status =
                !hasEnoughCapacity
                  ? { label: "ظرفیت کافی نیست", variant: "warning" as const, icon: AlertCircle }
                  : !isAvailable
                    ? { label: "رزرو شده", variant: "error" as const, icon: XCircle }
                    : { label: "در دسترس", variant: "success" as const, icon: CheckCircle2 }

              const ShapeIcon =
                table.tableType === "round"
                  ? Circle
                  : table.tableType === "square"
                    ? Square
                    : RectangleHorizontal
              const shapeLabel =
                table.tableType === "round"
                  ? "گرد"
                  : table.tableType === "square"
                    ? "مربع"
                    : "مستطیل"

              return (
                <Card
                  key={table.id}
                  variant="outlined"
                  className={cn(
                    "relative overflow-hidden transition-all duration-200 rounded-xl",
                    canSelect && "cursor-pointer hover:shadow-lg",
                    !canSelect && "cursor-not-allowed opacity-90",
                    isSelected &&
                      "ring-2 ring-bronze-500 border-bronze-500 bg-bronze-500/15 shadow-bronze-premium/20",
                    !isSelected &&
                      canSelect &&
                      "border-slate-600 bg-slate-800/50 hover:border-success-500/50 hover:bg-success-500/5",
                    !isSelected &&
                      !canSelect &&
                      !hasEnoughCapacity &&
                      "border-slate-600 bg-slate-800/30 border-r-4 border-r-warning-500/60",
                    !isSelected &&
                      !canSelect &&
                      hasEnoughCapacity &&
                      "border-slate-600 bg-slate-800/30 border-r-4 border-r-error-500/60"
                  )}
                  onClick={() => canSelect && onTableSelect(table.id)}
                >
                  {/* Status stripe (left edge) */}
                  <div
                    className={cn(
                      "absolute left-0 top-0 bottom-0 w-1 rounded-r",
                      isSelected && "bg-bronze-500",
                      !isSelected && canSelect && "bg-success-500",
                      !isSelected && !canSelect && !hasEnoughCapacity && "bg-warning-500",
                      !isSelected && !canSelect && hasEnoughCapacity && "bg-error-500"
                    )}
                  />
                  <CardContent className="p-5 pr-6">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-heading font-semibold text-slate-100 text-lg">
                        {table.name}
                      </h4>
                      {isSelected && (
                        <CheckCircle2 className="w-5 h-5 text-bronze-400 shrink-0" />
                      )}
                    </div>

                    <div className="mt-4 space-y-3">
                      {/* Capacity */}
                      <div className="flex items-center gap-2 text-slate-300">
                        <Users className="w-4 h-4 text-slate-500 shrink-0" />
                        <span className="text-sm">
                          ظرفیت: <strong className="text-slate-100">
                            {table.maxCapacity ? `${table.capacity}-${table.maxCapacity}` : table.capacity}
                          </strong> نفر
                        </span>
                        {!hasEnoughCapacity && (
                          <span className="text-xs text-warning-400">
                            (کمتر از {guestCount} نفر)
                          </span>
                        )}
                      </div>

                      {/* Shape */}
                      <div className="flex items-center gap-2 text-slate-400">
                        <ShapeIcon className="w-4 h-4 text-slate-500 shrink-0" />
                        <span className="text-sm">{shapeLabel}</span>
                      </div>

                      {/* Status */}
                      <div className="pt-2 space-y-1">
                        <Badge
                          variant={status.variant}
                          size="sm"
                          style="subtle"
                          className="inline-flex items-center gap-1.5"
                        >
                          <status.icon className="w-3.5 h-3.5 shrink-0" />
                          {status.label}
                        </Badge>
                        {status.reason && (
                          <p className="text-xs text-slate-500 mt-1">
                            {status.reason}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {tables.length === 0 && (
            <div className="text-center py-12 rounded-xl bg-slate-800/30 border border-slate-700">
              <p className="text-slate-400">میزی در این بخش تعریف نشده است.</p>
            </div>
          )}

          {tables.length > 0 && availableTables.length === 0 && (
            <div className="col-span-full text-center py-8 rounded-xl bg-slate-800/30 border border-slate-700">
              <XCircle className="w-12 h-12 mx-auto mb-3 text-slate-500" />
              <p className="text-slate-300 font-medium mb-1">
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
