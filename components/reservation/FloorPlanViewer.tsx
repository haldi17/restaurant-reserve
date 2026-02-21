"use client"

import { useMemo, useRef, useEffect, useState, useCallback } from "react"
import { createPortal } from "react-dom"
import { Stage, Layer, Group, Rect, Circle, Line, Text } from "react-konva"
import Konva from "konva"
import { FloorPlanData, FloorPlanElement } from "@/types/floor-plan"
import { cn } from "@/lib/utils/cn"
import { Button } from "@/components/ui/button"
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Move } from "lucide-react"

const MIN_SCALE = 0.25
const MAX_SCALE = 3
const ZOOM_STEP = 0.25

interface SectionInfo {
  id: string
  name: string
}

interface FloorPlanViewerProps {
  data: FloorPlanData
  selectedSectionId?: string | null
  onSectionSelect?: (sectionId: string) => void
  availableSections?: string[]
  unavailableSections?: string[]
  sections?: SectionInfo[] // Sections data with id and name
  className?: string
}

export function FloorPlanViewer({
  data,
  selectedSectionId,
  onSectionSelect,
  availableSections = [],
  unavailableSections = [],
  sections = [],
  className,
}: FloorPlanViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 })
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null)
  const [scale, setScale] = useState(1)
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

  // Measure container size and pixel ratio
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setContainerSize({
          width: rect.width,
          height: Math.max(200, rect.height - 56),
        })
      }
      setPixelRatio(window.devicePixelRatio || 1)
    }

    updateSize()
    window.addEventListener("resize", updateSize)
    return () => window.removeEventListener("resize", updateSize)
  }, [isFullScreen])

  useEffect(() => {
    setInitialized(false)
  }, [data?.canvas?.width, data?.canvas?.height])

  // Calculate initial scale to fit the floor plan in the viewport (only once)
  useEffect(() => {
    if (
      !data?.canvas ||
      containerSize.width === 0 ||
      containerSize.height === 0 ||
      initialized
    ) {
      return
    }

    const padding = 40
    const availableWidth = containerSize.width - padding * 2
    const availableHeight = containerSize.height - padding * 2

    const scaleX = availableWidth / data.canvas.width
    const scaleY = availableHeight / data.canvas.height
    const initialScale = Math.min(scaleX, scaleY, 1) * 0.9 // 90% to leave some margin

    setScale(initialScale)
    // Center the floor plan initially
    const scaledWidth = data.canvas.width * initialScale
    const scaledHeight = data.canvas.height * initialScale
    setPan({
      x: (containerSize.width - scaledWidth) / 2,
      y: (containerSize.height - scaledHeight) / 2,
    })
    setInitialized(true)
  }, [
    data?.canvas?.width,
    data?.canvas?.height,
    containerSize.width,
    containerSize.height,
    initialized,
  ])

  // Handle mouse down for panning
  const handleStageMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const stage = e.target.getStage()
      if (!stage) return

      // Only pan if clicking on the stage background or empty space
      if (e.target === stage || e.target.getType() === "Stage") {
        setIsPanning(true)
        const pointerPos = stage.getPointerPosition()
        if (pointerPos) {
          setPanStart({
            x: pointerPos.x - pan.x,
            y: pointerPos.y - pan.y,
          })
        }
      }
    },
    [pan]
  )

  // Handle mouse move for panning
  const handleStageMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (!isPanning || !panStart) return

      const stage = e.target.getStage()
      if (!stage) return

      const pointerPos = stage.getPointerPosition()
      if (pointerPos) {
        setPan({
          x: pointerPos.x - panStart.x,
          y: pointerPos.y - panStart.y,
        })
      }
    },
    [isPanning, panStart]
  )

  // Handle mouse up for panning
  const handleStageMouseUp = useCallback(() => {
    setIsPanning(false)
    setPanStart(null)
  }, [])

  // Handle mouse leave (in case mouse leaves the stage while panning)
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
    if (!data?.canvas) return
    const padding = 40
    const availableWidth = containerSize.width - padding * 2
    const availableHeight = containerSize.height - padding * 2
    const scaleX = availableWidth / data.canvas.width
    const scaleY = availableHeight / data.canvas.height
    const newScale = Math.min(scaleX, scaleY, 1) * 0.9
    setScale(newScale)
    const scaledWidth = data.canvas.width * newScale
    const scaledHeight = data.canvas.height * newScale
    setPan({
      x: (containerSize.width - scaledWidth) / 2,
      y: (containerSize.height - scaledHeight) / 2,
    })
  }, [data?.canvas, containerSize])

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

  // Helper function to get label text for elements
  const getElementLabel = (element: FloorPlanElement): string | null => {
    switch (element.type) {
      case "section":
        if (element.sectionId) {
          const section = sections.find((s) => s.id === element.sectionId)
          return section ? `بخش ${section.name}` : "بخش"
        }
        return element.text || "بخش"
      case "table":
        return element.text || (element.seats ? `میز (${element.seats})` : "میز")
      case "bar":
        return element.text || "Stage"
      case "restroom":
        return element.text || "WC"
      case "kitchen":
        return element.text || "آشپزخانه"
      case "stairs":
        return element.text || "پله"
      case "door":
        return element.text || "در"
      case "wall":
        return element.text || null
      case "window":
        return element.text || "پنجره"
      default:
        return element.text || null
    }
  }

  // Helper function to get center position for label
  const getLabelPosition = (element: FloorPlanElement): { x: number; y: number } => {
    if (element.shape === "rectangle" && element.width && element.height) {
      return {
        x: element.x + element.width / 2,
        y: element.y + element.height / 2,
      }
    }
    if (element.shape === "circle" && element.radius) {
      return {
        x: element.x,
        y: element.y,
      }
    }
    // For other shapes, use element position
    return {
      x: element.x,
      y: element.y,
    }
  }

  const renderElement = (element: FloorPlanElement) => {
    const layer = data.layers.find((l) => l.id === element.layerId)
    if (!layer || !layer.visible) return null

    const isSection = element.type === "section" && element.sectionId
    const isSelected = isSection && element.sectionId === selectedSectionId
    const isAvailable =
      isSection && availableSections.includes(element.sectionId || "")
    const isUnavailable =
      isSection && unavailableSections.includes(element.sectionId || "")

    const commonProps = {
      onClick: () => {
        if (isSection && element.sectionId && onSectionSelect && !isPanning) {
          onSectionSelect(element.sectionId)
        }
      },
      onMouseEnter: (e: any) => {
        if (isSection) {
          const container = e.target.getStage()?.container()
          if (container) {
            container.style.cursor = "pointer"
          }
        }
      },
      onMouseLeave: (e: any) => {
        const container = e.target.getStage()?.container()
        if (container) {
          container.style.cursor = isPanning ? "grabbing" : "default"
        }
      },
    }

    const isNonReservable =
      element.type === "restroom" ||
      element.type === "bar" ||
      element.type === "kitchen" ||
      element.type === "stairs" ||
      element.type === "door" ||
      element.type === "wall" ||
      element.type === "window"

    // Premium palette: rich fills, strokes, shadows, corner radius
    let fill = element.fill || "#334155"
    let stroke = element.stroke || "#475569"
    let strokeWidth = element.strokeWidth || 2
    let shadowBlur = 6
    let shadowOpacity = 0.4
    let cornerRadius = 0

    if (isSection) {
      if (isSelected) {
        fill = "#b8860b"
        stroke = "#d4a84b"
        strokeWidth = 3
        shadowBlur = 14
        shadowOpacity = 0.6
        cornerRadius = 12
      } else if (isUnavailable) {
        fill = "#3f1d1d"
        stroke = "#5c2a2a"
        strokeWidth = 2
        shadowBlur = 4
        shadowOpacity = 0.35
        cornerRadius = 8
      } else if (isAvailable) {
        fill = "#064e3b"
        stroke = "#0d9488"
        strokeWidth = 2
        shadowBlur = 10
        shadowOpacity = 0.5
        cornerRadius = 10
      } else {
        cornerRadius = 8
      }
    } else if (isNonReservable) {
      fill = "#2d1f1f"
      stroke = "#4a2c2c"
      strokeWidth = 2
      shadowBlur = 4
      shadowOpacity = 0.35
      cornerRadius = 6
    }

    const label = getElementLabel(element)
    const labelPos = getLabelPosition(element)
    const elements: JSX.Element[] = []
    const shapeProps = {
      strokeScaleEnabled: false,
      shadowColor: "rgba(0,0,0,0.4)",
      shadowBlur,
      shadowOffsetY: 3,
      shadowOpacity,
    }

    if (element.shape === "rectangle" && element.width && element.height) {
      const cr = Math.min(cornerRadius, Math.min(element.width, element.height) / 4)
      elements.push(
        <Rect
          key={`${element.id}-shape`}
          {...commonProps}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          rotation={element.rotation || 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          cornerRadius={cr}
          opacity={element.opacity || 1}
          {...shapeProps}
        />
      )
    } else if (element.shape === "circle" && element.radius) {
      elements.push(
        <Circle
          key={`${element.id}-shape`}
          {...commonProps}
          x={element.x}
          y={element.y}
          radius={element.radius}
          rotation={element.rotation || 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={element.opacity || 1}
          {...shapeProps}
        />
      )
    } else if (element.shape === "line" && element.points) {
      const points = element.points.flatMap((p) => [
        element.x + p.x,
        element.y + p.y,
      ])
      elements.push(
        <Line
          key={`${element.id}-shape`}
          {...commonProps}
          points={points}
          stroke={stroke}
          strokeWidth={strokeWidth}
          lineCap="round"
          lineJoin="round"
          opacity={element.opacity || 1}
          strokeScaleEnabled={false}
        />
      )
    } else if (element.type === "text" && element.text) {
      const textFontSize = element.fontSize || 24
      elements.push(
        <Text
          key={`${element.id}-shape`}
          {...commonProps}
          x={Math.round(element.x)}
          y={Math.round(element.y)}
          text={element.text}
          fontSize={textFontSize}
          fontFamily="Shabnam, Vazirmatn, sans-serif"
          fontStyle="bold"
          fill={element.fill || "#f1f5f9"}
          stroke={isSection && element.sectionId === selectedSectionId ? "#b8860b" : undefined}
          strokeWidth={isSection && element.sectionId === selectedSectionId ? 1.5 : 0}
          rotation={element.rotation || 0}
          perfectDrawEnabled={false}
          shadowColor="rgba(0,0,0,0.2)"
          shadowBlur={2}
          shadowOffsetY={1}
        />
      )
    }

    // Premium label: fixed font size in canvas space so text scales with zoom
    if (label && element.type !== "text") {
      let baseFontSize = 26
      if (element.type === "section") baseFontSize = 30
      else if (element.type === "bar" || element.type === "restroom") baseFontSize = 34
      else if (element.type === "table") baseFontSize = 20

      let textFill = "#f1f5f9"
      if (isSection) {
        if (isSelected) textFill = "#fef3c7"
        else if (isAvailable) textFill = "#99f6e4"
        else if (isUnavailable) textFill = "#fecaca"
      } else if (isNonReservable) textFill = "#fecaca"

      const roundedX = Math.round(labelPos.x)
      const roundedY = Math.round(labelPos.y)
      const estLabelWidth = Math.min((element.width || element.radius || 120) * 0.9, label.length * baseFontSize * 0.55 + 20)
      const pillW = estLabelWidth
      const pillH = baseFontSize + 12

      elements.push(
        <Group key={`${element.id}-label`} listening={false}>
          <Rect
            x={roundedX - pillW / 2}
            y={roundedY - pillH / 2}
            width={pillW}
            height={pillH}
            fill="rgba(15, 23, 42, 0.92)"
            cornerRadius={pillH / 2}
            stroke="rgba(148, 163, 184, 0.2)"
            strokeWidth={1}
          />
          <Text
            x={roundedX}
            y={roundedY}
            text={label}
            fontSize={baseFontSize}
            fontFamily="Shabnam, Vazirmatn, sans-serif"
            fontStyle="bold"
            fill={textFill}
            rotation={element.rotation || 0}
            align="center"
            verticalAlign="middle"
            offsetX={0}
            offsetY={baseFontSize * 0.55}
            listening={false}
            width={pillW - 8}
            wrap="none"
            lineHeight={1.2}
          />
        </Group>
      )
    }

    return elements.length > 0 ? <Group key={element.id}>{elements}</Group> : null
  }

  if (!data?.canvas) {
    return (
      <div
        className={cn(
          "w-full h-full rounded-2xl border border-slate-600/30 bg-gradient-to-b from-slate-800/80 to-slate-900/90 flex flex-col items-center justify-center gap-4 p-12",
          className
        )}
      >
        <div className="w-16 h-16 rounded-2xl bg-slate-700/50 border border-slate-600/40 flex items-center justify-center">
          <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
        </div>
        <p className="text-slate-400 font-medium text-center">نقشه کف در دسترس نیست</p>
      </div>
    )
  }

  // Calculate the scaled canvas dimensions
  const scaledCanvasWidth = data.canvas.width * scale
  const scaledCanvasHeight = data.canvas.height * scale

  // Use fixed stage size - don't recalculate based on pan position
  // This prevents erratic scrolling behavior
  // Stage should be large enough to accommodate the scaled canvas + buffer for panning
  const buffer = 400 // Extra space on all sides for panning
  const stageWidth = Math.max(
    containerSize.width,
    scaledCanvasWidth + buffer
  )
  const stageHeight = Math.max(
    containerSize.height,
    scaledCanvasHeight + buffer
  )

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

  const legend = (
    <div className="px-4 py-3 bg-slate-800/30 border-t border-slate-600/30 flex items-center justify-center gap-8 text-sm shrink-0 flex-wrap">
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
      <div className="flex items-center gap-2 text-slate-500 font-medium">
        <span>کلیک و درگ برای جابجایی</span>
      </div>
    </div>
  )

  const viewerContent = (
    <>
      {toolbar}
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
              WebkitFontSmoothing: "antialiased",
              MozOsxFontSmoothing: "grayscale",
            }}
            pixelRatio={Math.max(pixelRatio, 2)}
          >
            <Layer>
              <Group x={pan.x} y={pan.y} scaleX={scale} scaleY={scale}>
                <Rect
                  x={0}
                  y={0}
                  width={data.canvas.width}
                  height={data.canvas.height}
                  fill={
                    data.canvas.background.type === "color" && data.canvas.background.color
                      ? data.canvas.background.color
                      : "#0f172a"
                  }
                  listening={false}
                />
                <Rect
                  x={0}
                  y={0}
                  width={data.canvas.width}
                  height={data.canvas.height}
                  stroke="rgba(148, 163, 184, 0.15)"
                  strokeWidth={1}
                  fill="transparent"
                  listening={false}
                />
                {data.elements?.map((element) => renderElement(element))}
              </Group>
            </Layer>
          </Stage>
        </div>
      </div>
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
        "w-full h-full rounded-2xl overflow-hidden flex flex-col border border-slate-600/40 bg-gradient-to-b from-slate-800/50 to-slate-900/80 shadow-xl shadow-black/20",
        className
      )}
    >
      {viewerContent}
    </div>
  )
}
