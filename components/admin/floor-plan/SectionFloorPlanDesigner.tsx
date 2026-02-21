"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useImmer } from "use-immer"
import { FloorPlanData } from "@/types/floor-plan"
import { FloorPlanCanvas } from "./FloorPlanCanvas"
import { FloorPlanPropertiesPanel } from "./FloorPlanPropertiesPanel"
import { FloorPlanToolbar } from "./FloorPlanToolbar"
import { TableBulkCreator } from "./TableBulkCreator"
import { useHotkeys } from "react-hotkeys-hook"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Save, Undo2, Redo2, ZoomIn, ZoomOut, Maximize2, Plus } from "lucide-react"
import toast from "react-hot-toast"
import axios from "axios"

interface SectionFloorPlanDesignerProps {
  sectionId: string
  sectionName: string
  initialData?: FloorPlanData | null
  onSave?: (data: FloorPlanData) => Promise<void>
  readOnly?: boolean
}

export function SectionFloorPlanDesigner({
  sectionId,
  sectionName,
  initialData,
  onSave,
  readOnly = false,
}: SectionFloorPlanDesignerProps) {
  const queryClient = useQueryClient()
  const [data, setData] = useImmer<FloorPlanData | null>(
    initialData || {
      version: "1.0",
      canvas: {
        width: 1000,
        height: 700,
        scale: 1,
        grid: {
          enabled: true,
          size: 20,
          color: "#374151",
        },
        background: {
          type: "color",
          color: "#1F2937",
        },
      },
      layers: [
        { id: "bg", name: "پس‌زمینه", visible: true, locked: false, zIndex: 0 },
        { id: "tables", name: "میزها", visible: true, locked: false, zIndex: 1 },
        { id: "labels", name: "برچسب‌ها", visible: true, locked: false, zIndex: 2 },
      ],
      elements: [],
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    }
  )

  const [selectedElementId, setSelectedElementId] = useState<string | null>(null)
  const [activeTool, setActiveTool] = useState<"select">("select")
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [history, setHistory] = useState<FloorPlanData[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [isSaving, setIsSaving] = useState(false)
  const [showBulkCreator, setShowBulkCreator] = useState(false)
  const stageRef = useRef<any>(null)

  // Fetch tables from database
  const { data: tablesData, refetch: refetchTables } = useQuery({
    queryKey: ["tables", sectionId],
    queryFn: async () => {
      const response = await axios.get(`/api/tables?sectionId=${sectionId}`)
      return response.data.tables || []
    },
  })

  // Convert tables to floor plan elements - merge intelligently to preserve positions
  useEffect(() => {
    if (tablesData && data) {
      setData((draft) => {
        if (draft) {
          // Create a map of existing table elements by ID to preserve their positions
          const existingTables = new Map(
            draft.elements
              .filter((el) => el.type === "table")
              .map((el) => [el.id, el])
          )

          // Remove old table elements
          draft.elements = draft.elements.filter((el) => el.type !== "table")
          
          // Add/update table elements from database, preserving positions if they exist locally
          tablesData.forEach((table: any) => {
            const existingTable = existingTables.get(table.id)
            
            // If table exists locally, preserve its position (user might have moved it)
            // Otherwise, use database position
            const x = existingTable?.x ?? table.x
            const y = existingTable?.y ?? table.y
            const rotation = existingTable?.rotation ?? table.rotation ?? 0
            
            draft.elements.push({
              id: table.id,
              type: "table",
              layerId: "tables",
              x,
              y,
              width: table.width || undefined,
              height: table.height || undefined,
              radius: table.radius || undefined,
              rotation,
              shape: table.tableType === "round" ? "circle" : "rectangle",
              fill: existingTable?.fill || "#1e293b",
              stroke: existingTable?.stroke || "#475569",
              strokeWidth: existingTable?.strokeWidth || 2,
              seats: table.capacity,
              maxSeats: table.maxCapacity || undefined,
              tableType: table.tableType,
              text: table.name || existingTable?.text || "",
            })
          })
          
          // Only update metadata if we actually added new tables
          if (tablesData.length > existingTables.size) {
            draft.metadata.updatedAt = new Date().toISOString()
          }
        }
      })
    }
  }, [tablesData])

  // Initialize history
  useEffect(() => {
    if (data) {
      setHistory([data])
      setHistoryIndex(0)
    }
  }, [])

  // Keyboard shortcuts
  useHotkeys("ctrl+z", () => handleUndo(), { preventDefault: true })
  useHotkeys("ctrl+y", () => handleRedo(), { preventDefault: true })
  useHotkeys("ctrl+s", (e) => {
    e.preventDefault()
    handleSave()
  })

  const addToHistory = useCallback((newData: FloorPlanData) => {
    setHistory((prevHistory) => {
      const newHistory = prevHistory.slice(0, historyIndex + 1)
      newHistory.push(newData)
      return newHistory.slice(-50)
    })
    setHistoryIndex((prev) => Math.min(prev + 1, 49))
  }, [historyIndex])

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevData = history[historyIndex - 1]
      setData(prevData)
      setHistoryIndex((prev) => prev - 1)
    }
  }

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextData = history[historyIndex + 1]
      setData(nextData)
      setHistoryIndex((prev) => prev + 1)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedElementId && data) {
      const element = data.elements.find((el) => el.id === selectedElementId)
      if (element && element.type === "table") {
        try {
          await axios.delete(`/api/tables/${selectedElementId}`)
          toast.success("میز حذف شد")
          refetchTables()
          setSelectedElementId(null)
        } catch (error: any) {
          toast.error(error.response?.data?.error || "خطا در حذف میز")
        }
      }
    }
  }

  const handleSave = async () => {
    if (!data || isSaving) return

    setIsSaving(true)
    try {
      // First, save all table changes to database
      const tableElements = data.elements.filter((el) => el.type === "table")
      for (const tableEl of tableElements) {
        try {
          const tableUpdates: any = {}
          
          // Always include position and rotation
          const xNum = parseFloat(String(tableEl.x))
          const yNum = parseFloat(String(tableEl.y))
          const rotationNum = parseFloat(String(tableEl.rotation || 0))
          
          if (!isNaN(xNum)) tableUpdates.x = xNum
          if (!isNaN(yNum)) tableUpdates.y = yNum
          if (!isNaN(rotationNum)) tableUpdates.rotation = rotationNum
          
          // Optional fields
          if (tableEl.text) tableUpdates.name = String(tableEl.text)
          if (tableEl.seats !== undefined && tableEl.seats !== null) {
            const seatsNum = parseInt(String(tableEl.seats))
            if (!isNaN(seatsNum) && seatsNum > 0) {
              tableUpdates.capacity = seatsNum
            }
          }
          // Handle maxCapacity: only send if explicitly set (not undefined)
          // Skip if field doesn't exist in database yet (will be handled by API)
          if (tableEl.maxSeats !== undefined) {
            if (tableEl.maxSeats === null || tableEl.maxSeats === "") {
              tableUpdates.maxCapacity = null
            } else {
              const maxSeatsNum = parseInt(String(tableEl.maxSeats))
              if (!isNaN(maxSeatsNum) && maxSeatsNum > 0) {
                tableUpdates.maxCapacity = maxSeatsNum
              }
            }
          }
          if (tableEl.tableType) tableUpdates.tableType = String(tableEl.tableType)
          if (tableEl.width !== undefined) {
            tableUpdates.width = tableEl.width ? parseFloat(String(tableEl.width)) : null
          }
          if (tableEl.height !== undefined) {
            tableUpdates.height = tableEl.height ? parseFloat(String(tableEl.height)) : null
          }
          if (tableEl.radius !== undefined) {
            tableUpdates.radius = tableEl.radius ? parseFloat(String(tableEl.radius)) : null
          }

          // Only send request if we have data to update
          if (Object.keys(tableUpdates).length > 0) {
            await axios.patch(`/api/tables/${tableEl.id}`, tableUpdates)
          }
        } catch (error: any) {
          console.error(`Failed to save table ${tableEl.id}:`, error)
          console.error("Error response:", error.response?.data)
          // If it's a schema mismatch, show a helpful message
          if (error.response?.data?.code === "SCHEMA_MISMATCH") {
            toast.error("خطا: لطفا دستور 'npx prisma db push' را در ترمینال اجرا کنید")
          } else {
            toast.error(`خطا در ذخیره میز ${tableEl.text || tableEl.id}: ${error.response?.data?.error || error.message}`)
          }
        }
      }

      // Then save floor plan data
      if (onSave) {
        await onSave(data)
      } else {
        await axios.patch(`/api/sections/${sectionId}/floor-plan`, {
          sectionFloorPlan: data,
        })
      }
      
      // Refetch tables to ensure sync
      await refetchTables()
      
      toast.success("نقشه با موفقیت ذخیره شد")
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در ذخیره نقشه")
    } finally {
      setIsSaving(false)
    }
  }

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.1, 3))
  }

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.1, 0.5))
  }

  const handleFitToScreen = () => {
    if (!data) return
    
    const container = document.getElementById("section-floor-plan-canvas-container")
    if (!container) return

    const containerWidth = container.clientWidth
    const containerHeight = container.clientHeight
    const canvasWidth = data.canvas.width
    const canvasHeight = data.canvas.height

    const scaleX = containerWidth / canvasWidth
    const scaleY = containerHeight / canvasHeight
    const newZoom = Math.min(scaleX, scaleY) * 0.9

    const scaledWidth = canvasWidth * newZoom
    const scaledHeight = canvasHeight * newZoom
    const newPan = {
      x: (containerWidth - scaledWidth) / 2,
      y: (containerHeight - scaledHeight) / 2,
    }

    setZoom(newZoom)
    setPan(newPan)
  }

  const handleTableUpdate = async (tableId: string, updates: any) => {
    try {
      // Extract position and dimension updates
      const tableUpdates: any = {}
      if (updates.x !== undefined) tableUpdates.x = updates.x
      if (updates.y !== undefined) tableUpdates.y = updates.y
      if (updates.width !== undefined) tableUpdates.width = updates.width
      if (updates.height !== undefined) tableUpdates.height = updates.height
      if (updates.radius !== undefined) tableUpdates.radius = updates.radius
      if (updates.rotation !== undefined) tableUpdates.rotation = updates.rotation
      if (updates.seats !== undefined) tableUpdates.capacity = updates.seats
      if (updates.maxSeats !== undefined) {
        if (updates.maxSeats === null || updates.maxSeats === "") {
          tableUpdates.maxCapacity = null
        } else {
          const maxSeatsNum = parseInt(String(updates.maxSeats))
          if (!isNaN(maxSeatsNum)) {
            tableUpdates.maxCapacity = maxSeatsNum
          }
        }
      }
      if (updates.tableType !== undefined) tableUpdates.tableType = updates.tableType
      // Handle name field (from text or tableName)
      if (updates.text !== undefined) tableUpdates.name = updates.text
      if (updates.name !== undefined) tableUpdates.name = updates.name

      await axios.patch(`/api/tables/${tableId}`, tableUpdates)
      
      // Update local floor plan data immediately for responsive UI
      setData((draft) => {
        if (draft) {
          const index = draft.elements.findIndex((el) => el.id === tableId)
          if (index !== -1) {
            Object.assign(draft.elements[index], updates)
            // Also update text field for display when name changes
            if (updates.text !== undefined) {
              draft.elements[index].text = updates.text
            }
            if (updates.name !== undefined) {
              draft.elements[index].text = updates.name
            }
            draft.metadata.updatedAt = new Date().toISOString()
            addToHistory(draft)
          }
        }
      })
      
      // Only refetch if name was updated (to sync with database), but don't refetch for other updates
      if (updates.name !== undefined || updates.text !== undefined) {
        // Refetch after a short delay to avoid interrupting typing
        setTimeout(() => {
          refetchTables()
        }, 500)
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی میز")
    }
  }

  // Handle table drag end - save position immediately
  const handleTableDragEnd = useCallback(async (tableId: string, newPos: { x: number; y: number }) => {
    // Update local state first for immediate feedback
    setData((draft) => {
      if (draft) {
        const element = draft.elements.find((el) => el.id === tableId)
        if (element) {
          element.x = newPos.x
          element.y = newPos.y
          draft.metadata.updatedAt = new Date().toISOString()
        }
      }
    })
    
    // Save to database in background
    try {
      await axios.patch(`/api/tables/${tableId}`, {
        x: newPos.x,
        y: newPos.y,
      })
    } catch (error: any) {
      console.error("Failed to save table position:", error)
      // Don't show error toast for drag operations to avoid spam
    }
  }, [setData])


  const selectedElement = data?.elements.find(
    (el) => el.id === selectedElementId
  )

  // Calculate total capacity from tables
  const totalCapacity = tablesData?.reduce((sum: number, table: any) => sum + (table.capacity || 0), 0) || 0
  const totalMaxCapacity = tablesData?.reduce((sum: number, table: any) => sum + (table.maxCapacity || table.capacity || 0), 0) || 0
  const tableCount = tablesData?.length || 0

  if (!data) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400">
        در حال بارگذاری...
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-dark-100">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-600/40 bg-slate-800/40">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-bronze-500/15 border border-bronze-500/25 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">بخش</span>
              <span className="text-sm font-semibold text-bronze-300 tracking-tight">{sectionName}</span>
            </div>
            <div className="w-px h-5 bg-slate-600/50 rounded-full" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">میز</span>
              <span className="text-sm font-semibold text-slate-200 tabular-nums">{tableCount}</span>
            </div>
            <div className="w-px h-5 bg-slate-600/50 rounded-full" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">ظرفیت پایه</span>
              <span className="text-sm font-semibold text-slate-200 tabular-nums">{totalCapacity} نفر</span>
            </div>
            <div className="w-px h-5 bg-slate-600/50 rounded-full" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">حداکثر</span>
              <span className="text-sm font-semibold text-bronze-300 tabular-nums">{totalMaxCapacity} نفر</span>
            </div>
          </div>
          <div className="w-px h-7 bg-slate-600/50 rounded-full" />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium"
          >
            <Undo2 className="w-4 h-4 ml-2" />
            بازگشت
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium"
          >
            <Redo2 className="w-4 h-4 ml-2" />
            تکرار
          </Button>
          <div className="w-px h-7 bg-slate-600/50 rounded-full" />
          <Button variant="secondary" size="sm" onClick={handleZoomOut} className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50">
            <ZoomOut className="w-4 h-4 ml-2" />
          </Button>
          <span className="text-sm font-medium text-slate-300 min-w-[52px] text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button variant="secondary" size="sm" onClick={handleZoomIn} className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50">
            <ZoomIn className="w-4 h-4 ml-2" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleFitToScreen} className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium">
            <Maximize2 className="w-4 h-4 ml-2" />
            مناسب صفحه
          </Button>
        </div>
        <div className="flex items-center gap-3">
          {!readOnly && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowBulkCreator(true)}
                className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium"
              >
                <Plus className="w-4 h-4 ml-2" />
                ایجاد میز گروهی
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
                className="rounded-xl font-semibold shadow-md"
              >
                <Save className="w-4 h-4 ml-2" />
                {isSaving ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden h-full">
        {/* Left Sidebar - Toolbar */}
        {!readOnly && (
          <div className="w-[72px] border-l border-slate-600/40 bg-slate-800/30 shrink-0 overflow-y-auto py-3">
            <FloorPlanToolbar
              activeTool={activeTool}
              onToolChange={setActiveTool}
            />
          </div>
        )}

        {/* Center - Canvas */}
        <div
          className="flex-1 relative overflow-hidden min-w-0 w-full h-full"
          id="section-floor-plan-canvas-container"
        >
          <FloorPlanCanvas
            data={data}
            setData={setData}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            activeTool={activeTool}
            zoom={zoom}
            pan={pan}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onAddToHistory={addToHistory}
            readOnly={readOnly}
            stageRef={stageRef}
            sections={[]}
            onTableDragEnd={handleTableDragEnd}
          />
        </div>

        {/* Right Sidebar - Properties */}
        <div className="w-72 border-r border-slate-600/40 bg-slate-800/25 flex flex-col shrink-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {selectedElement && !readOnly ? (
              <FloorPlanPropertiesPanel
                element={selectedElement}
                data={data}
                sections={[]}
                onUpdate={async (updates) => {
                  if (selectedElement.type === "table") {
                    // Always update local state first for immediate UI feedback
                    setData((draft) => {
                      if (draft) {
                        const index = draft.elements.findIndex(
                          (el) => el.id === selectedElementId
                        )
                        if (index !== -1) {
                          Object.assign(draft.elements[index], updates)
                          // If updating name, also update text field
                          if (updates.name !== undefined) {
                            draft.elements[index].text = updates.name
                          }
                          draft.metadata.updatedAt = new Date().toISOString()
                        }
                      }
                    })
                    
                    // For table name (text field), update local state immediately but don't save to DB yet
                    if (updates.text !== undefined && !updates.name) {
                      // Local state already updated above, just return
                      return
                    }
                    
                    // For other updates or explicit name save, update table in database
                    if (updates.name !== undefined || updates.seats !== undefined || updates.tableType !== undefined) {
                      await handleTableUpdate(selectedElement.id, updates)
                    }
                  } else {
                    // Update floor plan element
                    setData((draft) => {
                      if (draft) {
                        const index = draft.elements.findIndex(
                          (el) => el.id === selectedElementId
                        )
                        if (index !== -1) {
                          Object.assign(draft.elements[index], updates)
                          draft.metadata.updatedAt = new Date().toISOString()
                          addToHistory(draft)
                        }
                      }
                    })
                  }
                }}
                onDelete={handleDeleteSelected}
              />
            ) : (
              <div className="p-6 text-center">
                <p className="text-slate-400 font-medium text-sm mb-1">ویژگی‌های میز</p>
                <p className="text-slate-500 text-xs">یک میز را روی نقشه انتخاب کنید تا ویرایش کنید</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bulk Creator Modal */}
      <TableBulkCreator
        sectionId={sectionId}
        open={showBulkCreator}
        onOpenChange={setShowBulkCreator}
        onTablesCreated={async () => {
          // Refetch tables to get the new ones, but positions will be preserved
          await refetchTables()
          setShowBulkCreator(false)
        }}
      />
    </div>
  )
}
