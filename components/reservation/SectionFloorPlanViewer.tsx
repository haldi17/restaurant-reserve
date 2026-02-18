"use client"

import { useMemo } from "react"
import { Stage, Layer, Rect, Circle, Text } from "react-konva"
import { FloorPlanData } from "@/types/floor-plan"
import { cn } from "@/lib/utils/cn"

interface Table {
  id: string
  name: string
  capacity: number
  tableType: string
  x: number
  y: number
  width?: number | null
  height?: number | null
  radius?: number | null
  rotation?: number
}

interface SectionFloorPlanViewerProps {
  sectionFloorPlan: FloorPlanData | null
  tables: Table[]
  selectedTableId?: string | null
  onTableSelect?: (tableId: string) => void
  availableTables?: string[]
  unavailableTables?: string[]
  guestCount?: number
  className?: string
}

export function SectionFloorPlanViewer({
  sectionFloorPlan,
  tables,
  selectedTableId,
  onTableSelect,
  availableTables = [],
  unavailableTables = [],
  guestCount,
  className,
}: SectionFloorPlanViewerProps) {
  const scale = useMemo(() => {
    if (!sectionFloorPlan) return 1
    const containerWidth = 800
    const containerHeight = 600
    const scaleX = containerWidth / sectionFloorPlan.canvas.width
    const scaleY = containerHeight / sectionFloorPlan.canvas.height
    return Math.min(scaleX, scaleY, 1) * 0.9
  }, [sectionFloorPlan])

  const renderTable = (table: Table) => {
    const isSelected = selectedTableId === table.id
    const isAvailable = availableTables.includes(table.id)
    const isUnavailable = unavailableTables.includes(table.id)
    const hasEnoughCapacity = guestCount ? table.capacity >= guestCount : true

    // Determine if table should be shown as available
    const canSelect = isAvailable && hasEnoughCapacity && !isUnavailable

    let fill = "#374151"
    let stroke = "#6B7280"
    let strokeWidth = 2

    if (isSelected) {
      fill = "#BA975F"
      stroke = "#D4AF37"
      strokeWidth = 3
    } else if (isUnavailable || !hasEnoughCapacity) {
      fill = "#7F1D1D"
      stroke = "#991B1B"
      strokeWidth = 2
    } else if (canSelect) {
      fill = "#065F46"
      stroke = "#10B981"
      strokeWidth = 2
    }

    const commonProps = {
      onClick: () => {
        if (canSelect && onTableSelect) {
          onTableSelect(table.id)
        }
      },
      style: {
        cursor: canSelect ? "pointer" : "not-allowed",
      },
    }

    if (table.tableType === "round" && table.radius) {
      return (
        <Circle
          key={table.id}
          {...commonProps}
          x={table.x}
          y={table.y}
          radius={table.radius}
          rotation={table.rotation || 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )
    } else if (table.width && table.height) {
      return (
        <Rect
          key={table.id}
          {...commonProps}
          x={table.x}
          y={table.y}
          width={table.width}
          height={table.height}
          rotation={table.rotation || 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )
    }

    return null
  }

  if (!sectionFloorPlan) {
    return (
      <div className={cn("w-full bg-slate-900 rounded-xl p-8 flex items-center justify-center", className)}>
        <p className="text-slate-400">نقشه کف برای این بخش تعریف نشده است</p>
      </div>
    )
  }

  return (
    <div className={cn("w-full bg-slate-900 rounded-xl overflow-hidden", className)}>
      <Stage
        width={sectionFloorPlan.canvas.width * scale}
        height={sectionFloorPlan.canvas.height * scale}
        scaleX={scale}
        scaleY={scale}
      >
        <Layer>
          {/* Background */}
          {sectionFloorPlan.canvas.background.type === "color" && sectionFloorPlan.canvas.background.color && (
            <Rect
              x={0}
              y={0}
              width={sectionFloorPlan.canvas.width}
              height={sectionFloorPlan.canvas.height}
              fill={sectionFloorPlan.canvas.background.color}
              listening={false}
            />
          )}

          {/* Render tables */}
          {tables.map((table) => renderTable(table))}

          {/* Table labels */}
          {tables.map((table) => {
            const isSelected = selectedTableId === table.id
            const isUnavailable = unavailableTables.includes(table.id)
            const hasEnoughCapacity = guestCount ? table.capacity >= guestCount : true

            const labelX = table.tableType === "round" && table.radius
              ? table.x
              : table.x + (table.width || 0) / 2
            const labelY = table.tableType === "round" && table.radius
              ? table.y
              : table.y + (table.height || 0) / 2

            return (
              <Text
                key={`${table.id}-label`}
                x={labelX}
                y={labelY}
                text={`${table.name}\n${table.capacity} نفر`}
                fontSize={12}
                fontFamily="Shabnam, Vazirmatn, sans-serif"
                fill={isSelected ? "#F8FAFC" : isUnavailable || !hasEnoughCapacity ? "#9CA3AF" : "#E5E7EB"}
                align="center"
                verticalAlign="middle"
                offsetX={0}
                offsetY={8}
                listening={false}
              />
            )
          })}
        </Layer>
      </Stage>

      {/* Legend */}
      <div className="p-4 bg-slate-800/50 border-t border-slate-700 flex items-center justify-center gap-6 text-sm flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-green-600 border-2 border-green-400" />
          <span className="text-slate-300">در دسترس</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-red-900 border-2 border-red-700" />
          <span className="text-slate-300">غیرقابل رزرو</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-bronze-500 border-2 border-bronze-400" />
          <span className="text-slate-300">انتخاب شده</span>
        </div>
        {guestCount && (
          <div className="flex items-center gap-2">
            <span className="text-slate-400">فقط میزهای با ظرفیت {guestCount}+ نفر نمایش داده می‌شوند</span>
          </div>
        )}
      </div>
    </div>
  )
}
