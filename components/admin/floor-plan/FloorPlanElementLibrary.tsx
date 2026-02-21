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
      fill: "#0e7490",
      stroke: "#BA975F",
      strokeWidth: 2.5,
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
      fill: "#1e293b",
      stroke: "#475569",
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
      fill: "#374151",
      stroke: "#4b5563",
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
      fill: "#78350f",
      stroke: "#b45309",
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
      fill: "#1e40af",
      stroke: "#2563eb",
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
      fill: "#065f46",
      stroke: "#059669",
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
      fill: "#78350f",
      stroke: "#ea580c",
      strokeWidth: 2,
    }
    onAddElement(element)
  }

  const addStage = () => {
    const element: FloorPlanElement = {
      id: `stage-${Date.now()}`,
      type: "bar",
      layerId: "furniture",
      x: 100,
      y: 100,
      width: 300,
      height: 150,
      shape: "rectangle",
      fill: "#9a3412",
      stroke: "#ea580c",
      strokeWidth: 2.5,
    }
    onAddElement(element)
  }

  return (
    <div className="p-5 space-y-6">
      <div className="mb-5">
        <h3 className="text-base font-semibold text-slate-100 tracking-tight mb-1">
          کتابخانه عناصر
        </h3>
        <p className="text-xs text-slate-500 font-medium">
          بخش‌ها و عناصر را به نقشه اضافه کنید
        </p>
      </div>

      {/* Sections */}
      <div>
        <h4 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-bronze-500/20 text-bronze-400">
            <MapPin className="w-4 h-4" />
          </span>
          بخش‌ها
        </h4>
        <div className="space-y-2">
          {availableSections.length > 0 && (
            <div className="space-y-2">
              {availableSections.map((section) => (
                <Button
                  key={section.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => addSection(section.id)}
                  className="w-full flex items-center justify-start gap-2.5 h-auto py-2.5 rounded-xl border-bronze-500/30 bg-bronze-500/10 hover:border-bronze-500/50 hover:bg-bronze-500/20 text-slate-200 font-medium"
                >
                  <MapPin className="w-4 h-4 text-bronze-400" />
                  <span className="text-sm">بخش {section.name}</span>
                </Button>
              ))}
            </div>
          )}
          
          {addedSections.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-600/40">
              <p className="text-xs font-medium text-slate-500 mb-2">اضافه شده</p>
              {addedSections.map((section) => (
                <Button
                  key={section.id}
                  variant="outline"
                  size="sm"
                  disabled
                  className="w-full flex items-center justify-start gap-2.5 h-auto py-2.5 rounded-xl text-slate-500 border-slate-600/40 cursor-not-allowed opacity-60"
                >
                  <MapPin className="w-4 h-4" />
                  <span className="text-sm">بخش {section.name}</span>
                </Button>
              ))}
            </div>
          )}

          {onCreateSection && (
            <Button
              variant="primary"
              size="sm"
              onClick={onCreateSection}
              className="w-full flex items-center justify-start gap-2.5 h-auto py-2.5 rounded-xl font-semibold mt-2"
            >
              <MapPin className="w-4 h-4" />
              <span className="text-sm">+ ایجاد بخش جدید</span>
            </Button>
          )}

          {sections.length === 0 && !onCreateSection && (
            <p className="text-xs text-slate-500 text-center py-3 font-medium">
              هیچ بخشی تعریف نشده است
            </p>
          )}
        </div>
      </div>

      {/* Tables */}
      {showTables && (
        <div>
          <h4 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
            <RectangleHorizontal className="w-4 h-4 text-slate-400" />
            میزها
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {tableTemplates.map((template) => (
              <Button
                key={`${template.seats}-${template.type}`}
                variant="secondary"
                size="sm"
                onClick={() => addTable(template.seats, template.type)}
                className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-slate-600/40 bg-slate-800/50 hover:bg-slate-700/50 font-medium"
              >
                {template.type === "round" ? (
                  <Circle className="w-5 h-5 text-slate-400" />
                ) : (
                  <Square className="w-5 h-5 text-slate-400" />
                )}
                <span className="text-xs">{template.label}</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Architectural Elements */}
      <div>
        <h4 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
          <Square className="w-4 h-4 text-slate-400" />
          عناصر معماری
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={addWall}
            className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-slate-600/40 bg-slate-800/50 hover:bg-slate-700/50 font-medium"
          >
            <Square className="w-5 h-5 text-slate-400" />
            <span className="text-xs">دیوار</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addDoor}
            className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-slate-600/40 bg-slate-800/50 hover:bg-slate-700/50 font-medium"
          >
            <DoorOpen className="w-5 h-5 text-slate-400" />
            <span className="text-xs">در</span>
          </Button>
        </div>
      </div>

      {/* Functional Areas */}
      <div>
        <h4 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
          <UtensilsCrossed className="w-4 h-4 text-slate-400" />
          فضاهای کاربردی
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={addRestroom}
            className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-green-500/30 bg-green-500/10 hover:bg-green-500/20 font-medium"
          >
            <Users className="w-5 h-5 text-green-400" />
            <span className="text-xs">WC</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addStage}
            className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 font-medium"
          >
            <Music2 className="w-5 h-5 text-orange-400" />
            <span className="text-xs">سن</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addKitchen}
            className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-slate-600/40 bg-slate-800/50 hover:bg-slate-700/50 font-medium"
          >
            <UtensilsCrossed className="w-5 h-5 text-slate-400" />
            <span className="text-xs">آشپزخانه</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={addStairs}
            className="flex flex-col items-center gap-1.5 h-auto py-3 rounded-xl border-slate-600/40 bg-slate-800/50 hover:bg-slate-700/50 font-medium"
          >
            <TrendingUp className="w-5 h-5 text-slate-400" />
            <span className="text-xs">پله</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
