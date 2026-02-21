"use client"

import { useRef, useEffect, useState, useCallback } from "react"
import { createPortal } from "react-dom"
import { Stage, Layer, Group, Rect, Circle, Text } from "react-konva"
import Konva from "konva"
import { FloorPlanData } from "@/types/floor-plan"
import { cn } from "@/lib/utils/cn"
import { Button } from "@/components/ui/button"
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Move } from "lucide-react"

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

const MIN_SCALE = 0.25
const MAX_SCALE = 3
const ZOOM_STEP = 0.25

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
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 })
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [scale, setScale] = useState(1)
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [pixelRatio, setPixelRatio] = useState(1)
  const [isFullScreen, setIsFullScreen] = useState(false)

  useEffect(() => {
    if (isFullScreen) {
      document.body.style.overflow = "hidden"
      return () => {
        document.body.style.overflow = ""
      }
    }
  }, [isFullScreen])

  // Measure container (when fullscreen, use viewport minus toolbar/legend)
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setContainerSize({
          width: rect.width,
          height: Math.max(200, rect.height - 56), // minus toolbar
        })
      }
      setPixelRatio(window.devicePixelRatio || 1)
    }
    updateSize()
    window.addEventListener("resize", updateSize)
    return () => window.removeEventListener("resize", updateSize)
  }, [isFullScreen])

  // Reset fit when section plan changes (e.g. different section)
  useEffect(() => {
    setInitialized(false)
  }, [sectionFloorPlan?.canvas?.width, sectionFloorPlan?.canvas?.height])

  // Initial fit and center
  useEffect(() => {
    if (
      !sectionFloorPlan?.canvas ||
      containerSize.width <= 0 ||
      containerSize.height <= 0 ||
      initialized
    ) {
      return
    }
    const padding = 40
    const availableWidth = containerSize.width - padding * 2
    const availableHeight = containerSize.height - padding * 2
    const scaleX = availableWidth / sectionFloorPlan.canvas.width
    const scaleY = availableHeight / sectionFloorPlan.canvas.height
    const initialScale = Math.min(scaleX, scaleY, 1) * 0.9
    setScale(initialScale)
    const scaledWidth = sectionFloorPlan.canvas.width * initialScale
    const scaledHeight = sectionFloorPlan.canvas.height * initialScale
    setPan({
      x: (containerSize.width - scaledWidth) / 2,
      y: (containerSize.height - scaledHeight) / 2,
    })
    setInitialized(true)
  }, [
    sectionFloorPlan?.canvas?.width,
    sectionFloorPlan?.canvas?.height,
    containerSize.width,
    containerSize.height,
    initialized,
  ])

  const handleStageMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (e.target === e.target.getStage()) {
        setIsPanning(true)
        const pos = e.target.getStage()?.getPointerPosition()
        if (pos) {
          setPanStart({ x: pos.x - pan.x, y: pos.y - pan.y })
        }
      }
    },
    [pan]
  )

  const handleStageMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (!isPanning || !panStart) return
      const pos = e.target.getStage()?.getPointerPosition()
      if (pos) {
        setPan({
          x: pos.x - panStart.x,
          y: pos.y - panStart.y,
        })
      }
    },
    [isPanning, panStart]
  )

  const handleStageMouseUp = useCallback(() => {
    setIsPanning(false)
    setPanStart(null)
  }, [])

  const handleStageMouseLeave = useCallback(() => {
    setIsPanning(false)
    setPanStart(null)
  }, [])

  const handleZoomIn = useCallback(() => {
    setScale((s) => Math.min(MAX_SCALE, s + ZOOM_STEP))
  }, [])

  const handleZoomOut = useCallback(() => {
    setScale((s) => Math.max(MIN_SCALE, s - ZOOM_STEP))
  }, [])

  const handleFitToView = useCallback(() => {
    if (!sectionFloorPlan?.canvas) return
    const padding = 40
    const availableWidth = containerSize.width - padding * 2
    const availableHeight = containerSize.height - padding * 2
    const scaleX = availableWidth / sectionFloorPlan.canvas.width
    const scaleY = availableHeight / sectionFloorPlan.canvas.height
    const newScale = Math.min(scaleX, scaleY, 1) * 0.9
    setScale(newScale)
    const scaledWidth = sectionFloorPlan.canvas.width * newScale
    const scaledHeight = sectionFloorPlan.canvas.height * newScale
    setPan({
      x: (containerSize.width - scaledWidth) / 2,
      y: (containerSize.height - scaledHeight) / 2,
    })
  }, [sectionFloorPlan?.canvas, containerSize])

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault()
      const stage = stageRef.current
      if (!stage) return
      const oldScale = scale
      const pointer = stage.getPointerPosition()
      if (!pointer) return
      const direction = e.evt.deltaY > 0 ? -1 : 1
      const newScale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, oldScale + direction * ZOOM_STEP)
      )
      const mousePointTo = {
        x: (pointer.x - pan.x) / oldScale,
        y: (pointer.y - pan.y) / oldScale,
      }
      setScale(newScale)
      setPan({
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      })
    },
    [scale, pan]
  )

  const renderTable = (table: Table) => {
    const isSelected = selectedTableId === table.id
    const isAvailable = availableTables.includes(table.id)
    const isUnavailable = unavailableTables.includes(table.id)
    const hasEnoughCapacity = guestCount ? table.capacity >= guestCount : true
    const canSelect = isAvailable && hasEnoughCapacity && !isUnavailable

    // Premium palette: rich, distinctive states
    let fill: string
    let stroke: string
    let strokeWidth: number
    let shadowBlur: number
    let shadowOpacity: number
    let cornerRadius = 0

    if (isSelected) {
      fill = "#b8860b"
      stroke = "#d4a84b"
      strokeWidth = 3
      shadowBlur = 14
      shadowOpacity = 0.6
      cornerRadius = 8
    } else if (isUnavailable || !hasEnoughCapacity) {
      fill = "#3f1d1d"
      stroke = "#5c2a2a"
      strokeWidth = 2
      shadowBlur = 4
      shadowOpacity = 0.35
      cornerRadius = 6
    } else if (canSelect) {
      fill = "#064e3b"
      stroke = "#0d9488"
      strokeWidth = 2
      shadowBlur = 8
      shadowOpacity = 0.45
      cornerRadius = 6
    } else {
      fill = "#1e293b"
      stroke = "#334155"
      strokeWidth = 2
      shadowBlur = 4
      shadowOpacity = 0.3
      cornerRadius = 6
    }

    const commonProps = {
      onClick: () => {
        if (canSelect && onTableSelect && !isPanning) {
          onTableSelect(table.id)
        }
      },
      onMouseEnter: (e: Konva.KonvaEventObject<MouseEvent>) => {
        const container = e.target.getStage()?.container()
        if (container) {
          container.style.cursor = canSelect ? "pointer" : "not-allowed"
        }
      },
      onMouseLeave: (e: Konva.KonvaEventObject<MouseEvent>) => {
        const container = e.target.getStage()?.container()
        if (container) {
          container.style.cursor = isPanning ? "grabbing" : "grab"
        }
      },
      strokeScaleEnabled: false,
      shadowColor: "rgba(0,0,0,0.4)",
      shadowBlur,
      shadowOffsetY: 3,
      shadowOpacity,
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
    }
    if (table.width && table.height) {
      const cr = Math.min(cornerRadius, Math.min(table.width, table.height) / 4)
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
          cornerRadius={cr}
        />
      )
    }
    return null
  }

  if (!sectionFloorPlan) {
    return (
      <div
        className={cn(
          "w-full rounded-2xl border border-slate-600/30 bg-gradient-to-b from-slate-800/80 to-slate-900/90 p-12 flex flex-col items-center justify-center gap-4",
          className
        )}
      >
        <div className="w-16 h-16 rounded-2xl bg-slate-700/50 border border-slate-600/40 flex items-center justify-center">
          <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
        </div>
        <p className="text-slate-400 font-medium text-center max-w-xs">نقشه کف برای این بخش تعریف نشده است</p>
      </div>
    )
  }

  const scaledW = sectionFloorPlan.canvas.width * scale
  const scaledH = sectionFloorPlan.canvas.height * scale
  const buffer = 400
  const stageWidth = Math.max(containerSize.width, scaledW + buffer)
  const stageHeight = Math.max(containerSize.height, scaledH + buffer)
  // Fixed base font size in canvas space so text scales with zoom (larger when zoomed in, smaller when zoomed out)
  const baseFontSize = 12

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-800/40 border-b border-slate-600/30 shrink-0">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-0.5 rounded-xl border border-slate-600/50 bg-slate-800/60 p-0.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomOut}
            disabled={scale <= MIN_SCALE}
            className="h-8 w-8 p-0 rounded-lg shrink-0 text-slate-300 hover:text-slate-100 hover:bg-slate-600/50 disabled:opacity-40"
            title="کوچک‌نمایی"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="min-w-[3rem] text-center text-xs font-semibold text-slate-200 tabular-nums px-1">
            {Math.round(scale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomIn}
            disabled={scale >= MAX_SCALE}
            className="h-8 w-8 p-0 rounded-lg shrink-0 text-slate-300 hover:text-slate-100 hover:bg-slate-600/50 disabled:opacity-40"
            title="بزرگ‌نمایی"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleFitToView}
          className="h-8 px-3 rounded-xl gap-1.5 shrink-0 text-slate-300 hover:text-slate-100 hover:bg-slate-600/50 font-medium"
          title="جایگذاری در صفحه"
        >
          <Maximize2 className="w-4 h-4" />
          <span className="text-xs hidden sm:inline">جایگذاری</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsFullScreen((v) => !v)}
          className="h-8 px-3 rounded-xl gap-1.5 shrink-0 text-slate-300 hover:text-slate-100 hover:bg-slate-600/50 font-medium"
          title={isFullScreen ? "خروج از تمام صفحه" : "تمام صفحه"}
        >
          {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          <span className="text-xs hidden sm:inline">{isFullScreen ? "خروج" : "تمام صفحه"}</span>
        </Button>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-500 order-last w-full sm:order-0 sm:w-auto font-medium">
        <Move className="w-4 h-4 shrink-0 text-slate-500" />
        <span>کلیک و درگ برای جابجایی نقشه</span>
      </div>
    </div>
  )

  const canvasArea = (
    <div className="flex-1 min-h-0 overflow-auto bg-gradient-to-b from-slate-900/30 to-slate-950/50">
      <div
        style={{
          width: stageWidth,
          height: stageHeight,
          position: "relative",
          display: "inline-block",
        }}
      >
        <Stage
          ref={stageRef}
          width={stageWidth}
          height={stageHeight}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseUp={handleStageMouseUp}
          onMouseLeave={handleStageMouseLeave}
          onWheel={handleWheel}
          style={{
            cursor: isPanning ? "grabbing" : "grab",
            imageRendering: "crisp-edges",
          }}
          pixelRatio={Math.max(pixelRatio, 2)}
        >
          <Layer>
            <Group x={pan.x} y={pan.y} scaleX={scale} scaleY={scale}>
              <Rect
                x={0}
                y={0}
                width={sectionFloorPlan.canvas.width}
                height={sectionFloorPlan.canvas.height}
                fill={
                  sectionFloorPlan.canvas.background.type === "color" &&
                  sectionFloorPlan.canvas.background.color
                    ? sectionFloorPlan.canvas.background.color
                    : "#0f172a"
                }
                listening={false}
              />
              <Rect
                x={0}
                y={0}
                width={sectionFloorPlan.canvas.width}
                height={sectionFloorPlan.canvas.height}
                stroke="rgba(148, 163, 184, 0.15)"
                strokeWidth={1}
                fill="transparent"
                listening={false}
              />
              {tables.map((table) => renderTable(table))}
              {tables.map((table) => {
                const isSelected = selectedTableId === table.id
                const isUnavailable = unavailableTables.includes(table.id)
                const hasEnoughCapacity = guestCount ? table.capacity >= guestCount : true
                const labelX = table.tableType === "round" && table.radius ? table.x : table.x + (table.width || 0) / 2
                const labelY = table.tableType === "round" && table.radius ? table.y : table.y + (table.height || 0) / 2
                const labelText = `${table.name}\n${table.capacity} نفر`
                const lineCount = 2
                const pillH = baseFontSize * lineCount + 10
                const pillW = Math.max(60, (table.name?.length || 4) * baseFontSize * 0.6 + 16)
                const textFill =
                  isSelected ? "#fef3c7" : isUnavailable || !hasEnoughCapacity ? "#94a3b8" : "#ccfbf1"
                return (
                  <Group key={`${table.id}-label`} listening={false}>
                    <Rect
                      x={labelX - pillW / 2}
                      y={labelY - pillH / 2}
                      width={pillW}
                      height={pillH}
                      fill="rgba(15, 23, 42, 0.92)"
                      cornerRadius={pillH / 2}
                      stroke="rgba(148, 163, 184, 0.2)"
                      strokeWidth={1}
                    />
                    <Text
                      x={labelX}
                      y={labelY}
                      text={labelText}
                      fontSize={baseFontSize}
                      fontFamily="Shabnam, Vazirmatn, sans-serif"
                      fontStyle="bold"
                      fill={textFill}
                      align="center"
                      verticalAlign="middle"
                      offsetX={0}
                      offsetY={baseFontSize * 0.7}
                      listening={false}
                    />
                  </Group>
                )
              })}
            </Group>
          </Layer>
        </Stage>
      </div>
    </div>
  )

  const legend = (
    <div className="px-4 py-3 bg-slate-800/30 border-t border-slate-600/30 flex items-center justify-center gap-8 text-sm flex-wrap shrink-0">
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30">
        <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/40" />
        <span className="text-emerald-200 font-medium">در دسترس</span>
      </div>
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-600/30 border border-slate-500/30">
        <div className="w-3 h-3 rounded-full bg-rose-900/80 shadow-sm" />
        <span className="text-slate-300 font-medium">غیرقابل رزرو</span>
      </div>
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40">
        <div className="w-3 h-3 rounded-full bg-amber-400 shadow-sm shadow-amber-500/50" />
        <span className="text-amber-200 font-medium">انتخاب شده</span>
      </div>
      {guestCount && (
        <div className="flex items-center gap-2 text-slate-500 font-medium">
          <span>ظرفیت {guestCount}+ نفر</span>
        </div>
      )}
    </div>
  )

  const viewerContent = (
    <>
      {toolbar}
      {canvasArea}
      {legend}
    </>
  )

  if (isFullScreen && typeof document !== "undefined") {
    return createPortal(
      <div
        ref={containerRef}
        className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950"
      >
        {viewerContent}
      </div>,
      document.body
    )
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "w-full rounded-2xl overflow-hidden flex flex-col border border-slate-600/40 bg-gradient-to-b from-slate-800/50 to-slate-900/80 shadow-xl shadow-black/20",
        className
      )}
    >
      {viewerContent}
    </div>
  )
}
