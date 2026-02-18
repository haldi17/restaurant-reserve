"use client"

import { FloorPlanElement, FloorPlanData } from "@/types/floor-plan"
import { Button } from "@/components/ui/button"
import { Square, Circle, RectangleHorizontal, Users, UtensilsCrossed, DoorOpen, TrendingUp, MapPin, Music2 } from "lucide-react"

interface FloorPlanElementLibraryProps {
  onAddElement: (element: FloorPlanElement) => void
  sections?: Array<{ id: string; name: string }>
  showTables?: boolean // Whether to show table templates (default: true)
  data?: FloorPlanData // Floor plan data to check for already-added sections
  locationId?: string // Location ID for creating new sections
  onCreateSection?: () => void // Callback to open create section dialog
}

const tableTemplates = [
  { seats: 2, type: "round" as const, label: "میز 2 نفره (گرد)" },
  { seats: 4, type: "round" as const, label: "میز 4 نفره (گرد)" },
  { seats: 6, type: "round" as const, label: "میز 6 نفره (گرد)" },
  { seats: 4, type: "square" as const, label: "میز 4 نفره (مربع)" },
  { seats: 6, type: "rectangular" as const, label: "میز 6 نفره (مستطیل)" },
  { seats: 8, type: "rectangular" as const, label: "میز 8 نفره (مستطیل)" },
]

export function FloorPlanElementLibrary({
  onAddElement,
  sections = [],
  showTables = true,
  data,
  locationId,
  onCreateSection,
}: FloorPlanElementLibraryProps) {
  // Get list of section IDs that are already added to the floor plan
  const addedSectionIds = new Set(
    data?.elements
      .filter((el) => el.type === "section" && el.sectionId)
      .map((el) => el.sectionId) || []
  )

  // Filter sections to show only those not already added
  const availableSections = sections.filter((section) => !addedSectionIds.has(section.id))
  const addedSections = sections.filter((section) => addedSectionIds.has(section.id))
  const addSection = (sectionId?: string) => {
    const element: FloorPlanElement = {
      id: `section-${Date.now()}`,
      type: "section",
      layerId: "sections",
      x: 100,
      y: 100,
      width: 300,
      height: 200,
      shape: "rectangle",
      fill: "#1A7DA1",
      stroke: "#BA975F",
      strokeWidth: 3,
      sectionId: sectionId,
    }
    onAddElement(element)
  }
  const addTable = (seats: number, tableType: "round" | "square" | "rectangular") => {
    const size = tableType === "round" ? 60 : tableType === "square" ? 80 : 120
    const height = tableType === "rectangular" ? 60 : size

    const element: FloorPlanElement = {
      id: `table-${Date.now()}`,
      type: "table",
      layerId: "furniture",
      x: 100,
      y: 100,
      width: size,
      height: height,
      seats,
      tableType,
      shape: tableType === "round" ? "circle" : "rectangle",
      fill: "#374151",
      stroke: "#6B7280",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addWall = () => {
    const element: FloorPlanElement = {
      id: `wall-${Date.now()}`,
      type: "wall",
      layerId: "walls",
      x: 100,
      y: 100,
      width: 200,
      height: 20,
      shape: "rectangle",
      fill: "#4B5563",
      stroke: "#6B7280",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addDoor = () => {
    const element: FloorPlanElement = {
      id: `door-${Date.now()}`,
      type: "door",
      layerId: "walls",
      x: 100,
      y: 100,
      width: 80,
      height: 5,
      swingDirection: "right",
      shape: "rectangle",
      fill: "#92400E",
      stroke: "#B45309",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addKitchen = () => {
    const element: FloorPlanElement = {
      id: `kitchen-${Date.now()}`,
      type: "kitchen",
      layerId: "furniture",
      x: 100,
      y: 100,
      width: 200,
      height: 150,
      shape: "rectangle",
      fill: "#1E3A8A",
      stroke: "#3B82F6",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addRestroom = () => {
    const element: FloorPlanElement = {
      id: `restroom-${Date.now()}`,
      type: "restroom",
      layerId: "furniture",
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      shape: "rectangle",
      fill: "#065F46",
      stroke: "#10B981",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addStairs = () => {
    const element: FloorPlanElement = {
      id: `stairs-${Date.now()}`,
      type: "stairs",
      layerId: "furniture",
      x: 100,
      y: 100,
      width: 100,
      height: 200,
      shape: "rectangle",
      fill: "#78350F",
      stroke: "#D97706",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addStage = () => {
    const element: FloorPlanElement = {
      id: `stage-${Date.now()}`,
      type: "bar", // Using bar type for stage, or we could add stage type
      layerId: "furniture",
      x: 100,
      y: 100,
      width: 300,
      height: 150,
      shape: "rectangle",
      fill: "#7C2D12",
      stroke: "#F97316",
      strokeWidth: 3,
    }
    onAddElement(element)
  }

  return (
    <div className="p-4 space-y-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-1">
          کتابخانه عناصر
        </h3>
        <p className="text-xs text-slate-400">
          برای افزودن بخش‌ها و WC، از دکمه‌های زیر استفاده کنید
        </p>
      </div>

      {/* Sections - Show available sections and already-added ones */}
      <div>
        <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-bronze-400" />
          بخش‌ها (Sections)
        </h4>
        <div className="space-y-2">
          {/* Available sections (not yet added) */}
          {availableSections.length > 0 && (
            <div className="space-y-2">
              {availableSections.map((section) => (
                <Button
                  key={section.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => addSection(section.id)}
                  className="w-full flex items-center justify-start gap-2 h-auto py-2 border-bronze-500/30 hover:border-bronze-500"
                >
                  <MapPin className="w-4 h-4 text-bronze-400" />
                  <span className="text-xs">بخش {section.name}</span>
                </Button>
              ))}
            </div>
          )}
          
          {/* Already added sections (disabled) */}
          {addedSections.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-700">
              <p className="text-xs text-slate-400 mb-2">بخش‌های اضافه شده:</p>
              {addedSections.map((section) => (
                <Button
                  key={section.id}
                  variant="outline"
                  size="sm"
                  disabled
                  className="w-full flex items-center justify-start gap-2 h-auto py-2 text-slate-500 border-slate-700 cursor-not-allowed opacity-50"
                >
                  <MapPin className="w-4 h-4" />
                  <span className="text-xs">بخش {section.name} (اضافه شده)</span>
                </Button>
              ))}
            </div>
          )}

          {/* Create new section button */}
          {onCreateSection && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onCreateSection}
              className="w-full flex items-center justify-start gap-2 h-auto py-2 bg-gradient-to-br from-bronze-500 to-bronze-600 hover:from-bronze-400 hover:to-bronze-500 text-white shadow-bronze-glow mt-2"
            >
              <MapPin className="w-4 h-4" />
              <span className="text-xs font-semibold">+ ایجاد بخش جدید</span>
            </Button>
          )}

          {/* Show message if no sections available */}
          {sections.length === 0 && !onCreateSection && (
            <p className="text-xs text-slate-500 text-center py-2">
              هیچ بخشی تعریف نشده است
            </p>
          )}
        </div>
      </div>

      {/* Tables - Only show if showTables is true */}
      {showTables && (
        <div>
          <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
            <RectangleHorizontal className="w-4 h-4" />
            میزها
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {tableTemplates.map((template) => (
              <Button
                key={`${template.seats}-${template.type}`}
                variant="secondary"
                size="sm"
                onClick={() => addTable(template.seats, template.type)}
                className="flex flex-col items-center gap-1 h-auto py-3"
              >
                {template.type === "round" ? (
                  <Circle className="w-6 h-6" />
                ) : (
                  <Square className="w-6 h-6" />
                )}
                <span className="text-xs">{template.label}</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Architectural Elements */}
      <div>
        <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
          <Square className="w-4 h-4" />
          عناصر معماری
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={addWall}
            className="flex flex-col items-center gap-1 h-auto py-3"
          >
            <Square className="w-6 h-6" />
            <span className="text-xs">دیوار</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addDoor}
            className="flex flex-col items-center gap-1 h-auto py-3"
          >
            <DoorOpen className="w-6 h-6" />
            <span className="text-xs">در</span>
          </Button>
        </div>
      </div>

      {/* Functional Areas */}
      <div>
        <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
          <UtensilsCrossed className="w-4 h-4 text-blue-400" />
          فضاهای کاربردی
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={addRestroom}
            className="flex flex-col items-center gap-1 h-auto py-3 border-green-500/30 hover:border-green-500"
          >
            <Users className="w-6 h-6 text-green-400" />
            <span className="text-xs">WC / سرویس بهداشتی</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addStage}
            className="flex flex-col items-center gap-1 h-auto py-3 border-orange-500/30 hover:border-orange-500"
          >
            <Music2 className="w-6 h-6 text-orange-400" />
            <span className="text-xs">سن / Stage</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addKitchen}
            className="flex flex-col items-center gap-1 h-auto py-3"
          >
            <UtensilsCrossed className="w-6 h-6" />
            <span className="text-xs">آشپزخانه</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addStairs}
            className="flex flex-col items-center gap-1 h-auto py-3"
          >
            <TrendingUp className="w-6 h-6" />
            <span className="text-xs">پله</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
