"use client"

import { useMemo, useRef, useEffect, useState, useCallback } from "react"
import { Stage, Layer, Group, Rect, Circle, Line, Text } from "react-konva"
import Konva from "konva"
import { FloorPlanData, FloorPlanElement } from "@/types/floor-plan"
import { cn } from "@/lib/utils/cn"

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

  // Measure container size and pixel ratio
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setContainerSize({
          width: rect.width,
          height: rect.height - 60, // Subtract legend height
        })
      }
      // Set pixel ratio for crisp rendering
      setPixelRatio(window.devicePixelRatio || 1)
    }

    updateSize()
    window.addEventListener("resize", updateSize)
    return () => window.removeEventListener("resize", updateSize)
  }, [])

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

    // Section highlighting and non-reservable elements
    let fill = element.fill || "#4B5563"
    let stroke = element.stroke || "#6B7280"
    let strokeWidth = element.strokeWidth || 2

    // Non-reservable elements (WC, bar, kitchen, stairs, etc.) should be red
    const isNonReservable = 
      element.type === "restroom" ||
      element.type === "bar" ||
      element.type === "kitchen" ||
      element.type === "stairs" ||
      element.type === "door" ||
      element.type === "wall" ||
      element.type === "window"

    if (isSection) {
      if (isSelected) {
        fill = "#BA975F"
        stroke = "#D4AF37"
        strokeWidth = 3
      } else if (isUnavailable) {
        fill = "#7F1D1D"
        stroke = "#991B1B"
        strokeWidth = 2
      } else if (isAvailable) {
        fill = "#065F46"
        stroke = "#10B981"
        strokeWidth = 2
      }
    } else if (isNonReservable) {
      // Non-reservable elements are red (unavailable)
      fill = "#7F1D1D"
      stroke = "#991B1B"
      strokeWidth = 2
    }

    const label = getElementLabel(element)
    const labelPos = getLabelPosition(element)
    const elements: JSX.Element[] = []

    // Render the shape
    if (element.shape === "rectangle" && element.width && element.height) {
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
          opacity={element.opacity || 1}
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
          opacity={element.opacity || 1}
        />
      )
    } else if (element.type === "text" && element.text) {
      const visualTextSize = element.fontSize || 24
      const textFontSize = visualTextSize / Math.max(scale, 0.1)
      elements.push(
        <Text
          key={`${element.id}-shape`}
          {...commonProps}
          x={Math.round(element.x)}
          y={Math.round(element.y)}
          text={element.text}
          fontSize={textFontSize}
          fontFamily="Arial, 'Shabnam', 'Vazirmatn', sans-serif"
          fontStyle="bold"
          fill={element.fill || "#F8FAFC"}
          stroke="#000000"
          strokeWidth={3}
          rotation={element.rotation || 0}
          perfectDrawEnabled={false}
          hitStrokeWidth={0}
          shadowForStrokeEnabled={false}
        />
      )
    }

    // Render label if available (but not for text elements - they are already labels)
    if (label && element.type !== "text") {
      // Determine text color based on element type and state
      let textFill = "#F8FAFC"
      let textStroke = "#000000"
      let textStrokeWidth = 3 // Thicker stroke for better visibility
      let fontSize = 24 // Much larger base font size

      // Non-reservable elements (WC, bar, kitchen, stairs, etc.)
      const isNonReservable = 
        element.type === "restroom" ||
        element.type === "bar" ||
        element.type === "kitchen" ||
        element.type === "stairs" ||
        element.type === "door" ||
        element.type === "wall" ||
        element.type === "window"

      // Set font size based on element type - make them significantly larger
      // These are the VISUAL sizes we want (after scaling)
      let visualFontSize = 28
      if (element.type === "section") {
        visualFontSize = 32 // Large for sections
      } else if (element.type === "bar" || element.type === "restroom") {
        visualFontSize = 40 // Extra large for WC and Stage
      } else if (element.type === "table") {
        visualFontSize = 22 // Medium for tables
      } else {
        visualFontSize = 24 // Default larger size
      }

      // Since text is inside a Group with scaleX/scaleY, we need to compensate
      // If scale is 0.5, we need fontSize to be 2x larger to appear the same size
      // So: adjustedFontSize = visualFontSize / scale
      const adjustedFontSize = visualFontSize / Math.max(scale, 0.1)

      if (isSection) {
        if (isSelected) {
          textFill = "#D4AF37"
          textStroke = "#000000"
        } else if (isAvailable) {
          textFill = "#10B981"
          textStroke = "#000000"
        } else if (isUnavailable) {
          textFill = "#FCA5A5"
          textStroke = "#000000"
        }
      } else if (isNonReservable) {
        // Non-reservable elements have red text (matching unavailable sections)
        textFill = "#FCA5A5"
        textStroke = "#000000"
      }

      // Round positions to integers for crisp rendering
      const roundedX = Math.round(labelPos.x)
      const roundedY = Math.round(labelPos.y)

      elements.push(
        <Text
          key={`${element.id}-label`}
          x={roundedX}
          y={roundedY}
          text={label}
          fontSize={adjustedFontSize}
          fontFamily="Arial, 'Shabnam', 'Vazirmatn', sans-serif"
          fontStyle="bold"
          fill={textFill}
          stroke={textStroke}
          strokeWidth={textStrokeWidth}
          rotation={element.rotation || 0}
          align="center"
          verticalAlign="middle"
          // offsetX and offsetY are calculated automatically when align="center" and verticalAlign="middle"
          // But we need to ensure the text is positioned at the center point
          listening={false}
          perfectDrawEnabled={false}
          hitStrokeWidth={0}
          shadowForStrokeEnabled={false}
          textDecoration=""
          lineHeight={1.2}
        />
      )
    }

    return elements.length > 0 ? <Group key={element.id}>{elements}</Group> : null
  }

  if (!data?.canvas) {
    return (
      <div
        className={cn(
          "w-full h-full bg-slate-900 rounded-xl flex items-center justify-center",
          className
        )}
      >
        <p className="text-slate-400">نقشه کف در دسترس نیست</p>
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

  return (
    <div
      ref={containerRef}
      className={cn(
        "w-full h-full bg-slate-900 rounded-xl overflow-hidden flex flex-col",
        className
      )}
    >
      {/* Canvas Container - Scrollable */}
      <div className="flex-1 min-h-0 overflow-auto">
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
            style={{ 
              cursor: isPanning ? "grabbing" : "grab",
              imageRendering: "crisp-edges",
              WebkitFontSmoothing: "antialiased",
              MozOsxFontSmoothing: "grayscale"
            }}
            pixelRatio={Math.max(pixelRatio, 2)}
          >
            <Layer>
              <Group x={pan.x} y={pan.y} scaleX={scale} scaleY={scale}>
                {/* Background */}
                {data.canvas.background.type === "color" &&
                  data.canvas.background.color && (
                    <Rect
                      x={0}
                      y={0}
                      width={data.canvas.width}
                      height={data.canvas.height}
                      fill={data.canvas.background.color}
                      listening={false}
                    />
                  )}

                {/* Elements */}
                {data.elements?.map((element) => renderElement(element))}
              </Group>
            </Layer>
          </Stage>
        </div>
      </div>

      {/* Legend */}
      <div className="p-4 bg-slate-800/50 border-t border-slate-700 flex items-center justify-center gap-6 text-sm shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-600 border-2 border-green-400" />
          <span className="text-slate-300">در دسترس</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-900 border-2 border-red-700" />
          <span className="text-slate-300">غیرقابل رزرو</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-bronze-500 border-2 border-bronze-400" />
          <span className="text-slate-300">انتخاب شده</span>
        </div>
        <div className="flex items-center gap-2 mr-4">
          <span className="text-xs text-slate-400">
            برای جابجایی: کلیک و درگ کنید
          </span>
        </div>
      </div>
    </div>
  )
}
