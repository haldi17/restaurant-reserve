"use client"

import React, { useRef, useState, useCallback } from "react"
import { Stage, Layer, Group, Rect, Circle, Line, Text, Image as KonvaImage } from "react-konva"
import Konva from "konva"
import { FloorPlanData, FloorPlanElement, DrawingTool } from "@/types/floor-plan"
import { useImmer } from "use-immer"

interface FloorPlanCanvasProps {
  data: FloorPlanData
  setData: (updater: (draft: FloorPlanData) => void) => void
  selectedElementId: string | null
  onSelectElement: (id: string | null) => void
  activeTool: DrawingTool
  zoom: number
  pan: { x: number; y: number }
  onZoomChange: (zoom: number) => void
  onPanChange: (pan: { x: number; y: number }) => void
  onAddToHistory: (data: FloorPlanData) => void
  readOnly?: boolean
  stageRef: React.RefObject<any>
  sections?: Array<{ id: string; name: string }>
  onSectionClick?: (sectionId: string) => void
  hideTables?: boolean // Whether to hide table elements from rendering
  onTableDragEnd?: (tableId: string, newPos: { x: number; y: number }) => void
}

export function FloorPlanCanvas({
  data,
  setData,
  selectedElementId,
  onSelectElement,
  activeTool,
  zoom,
  pan,
  onZoomChange,
  onPanChange,
  onAddToHistory,
  readOnly = false,
  stageRef,
  sections = [],
  onSectionClick,
  hideTables = false,
  onTableDragEnd,
}: FloorPlanCanvasProps) {
  const [isDrawing, setIsDrawing] = useState(false)
  const [tempPoints, setTempPoints] = useState<Array<{ x: number; y: number }>>([])
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null)
  const layerRef = useRef<Konva.Layer>(null)

  const handleStageMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (readOnly) return

      const stage = e.target.getStage()
      if (!stage) return

      const pointerPos = stage.getPointerPosition()
      if (!pointerPos) return

      // If select tool and clicking on stage (not an element), enable panning
      if (activeTool === "select" && e.target === stage) {
        setIsPanning(true)
        setPanStart({ x: pointerPos.x - pan.x, y: pointerPos.y - pan.y })
        return
      }

      // If not select tool, proceed with drawing
      if (activeTool !== "select") {
        // Convert screen coordinates to canvas coordinates
        const x = (pointerPos.x - pan.x) / zoom
        const y = (pointerPos.y - pan.y) / zoom

        if (activeTool === "rectangle" || activeTool === "circle") {
          setIsDrawing(true)
          setTempPoints([{ x, y }])
        } else if (activeTool === "line" || activeTool === "polygon") {
          setIsDrawing(true)
          setTempPoints([{ x, y }])
        } else if (activeTool === "text") {
          const newElement: FloorPlanElement = {
            id: `text-${Date.now()}`,
            type: "text",
            layerId: "labels",
            x,
            y,
            text: "متن جدید",
            fontSize: 16,
            fontFamily: "Shabnam, Vazirmatn, sans-serif",
            fill: "#f1f5f9",
          }
          setData((draft) => {
            draft.elements.push(newElement)
            draft.metadata.updatedAt = new Date().toISOString()
            onAddToHistory(draft)
          })
          onSelectElement(newElement.id)
        }
      }
    },
    [activeTool, pan, zoom, readOnly, setData, onAddToHistory, onSelectElement]
  )

  const handleStageMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (readOnly) return

      const stage = e.target.getStage()
      if (!stage) return

      const pointerPos = stage.getPointerPosition()
      if (!pointerPos) return

      // Handle panning
      if (isPanning && panStart) {
        const newPan = {
          x: pointerPos.x - panStart.x,
          y: pointerPos.y - panStart.y,
        }
        onPanChange(newPan)
        return
      }

      // Handle drawing
      if (isDrawing && tempPoints.length > 0) {
        const x = (pointerPos.x - pan.x) / zoom
        const y = (pointerPos.y - pan.y) / zoom

        if (activeTool === "rectangle" || activeTool === "circle") {
          setTempPoints([tempPoints[0], { x, y }])
        } else if (activeTool === "line") {
          setTempPoints([tempPoints[0], { x, y }])
        }
      }
    },
    [isPanning, panStart, isDrawing, tempPoints, activeTool, pan, zoom, readOnly, onPanChange]
  )

  const handleStageMouseUp = useCallback(() => {
    // Handle panning end
    if (isPanning) {
      setIsPanning(false)
      setPanStart(null)
    }

    if (readOnly || !isDrawing || tempPoints.length < 2) {
      setIsDrawing(false)
      setTempPoints([])
      return
    }

    const [start, end] = tempPoints
    const width = Math.abs(end.x - start.x)
    const height = Math.abs(end.y - start.y)
    const x = Math.min(start.x, end.x)
    const y = Math.min(start.y, end.y)

    let newElement: FloorPlanElement | null = null

    if (activeTool === "rectangle") {
      newElement = {
        id: `rect-${Date.now()}`,
        type: "wall",
        layerId: "walls",
        x,
        y,
        width,
        height,
        shape: "rectangle",
        fill: "#374151",
        stroke: "#4b5563",
        strokeWidth: 2,
      }
    } else if (activeTool === "circle") {
      const radius = Math.max(width, height) / 2
      newElement = {
        id: `circle-${Date.now()}`,
        type: "wall",
        layerId: "walls",
        x: start.x,
        y: start.y,
        radius,
        shape: "circle",
        fill: "#374151",
        stroke: "#4b5563",
        strokeWidth: 2,
      }
    } else if (activeTool === "line") {
      newElement = {
        id: `line-${Date.now()}`,
        type: "wall",
        layerId: "walls",
        x: start.x,
        y: start.y,
        points: [
          { x: 0, y: 0 },
          { x: end.x - start.x, y: end.y - start.y },
        ],
        shape: "line",
        stroke: "#64748b",
        strokeWidth: 2,
      }
    }

    if (newElement) {
      setData((draft) => {
        draft.elements.push(newElement!)
        draft.metadata.updatedAt = new Date().toISOString()
        onAddToHistory(draft)
      })
      onSelectElement(newElement.id)
    }

    setIsDrawing(false)
    setTempPoints([])
  }, [isDrawing, tempPoints, activeTool, setData, onAddToHistory, onSelectElement, readOnly, isPanning])

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      if (readOnly) return
      // Only zoom with Ctrl/Cmd + scroll, otherwise allow normal scrolling
      if (!e.evt.ctrlKey && !e.evt.metaKey) {
        return
      }
      e.evt.preventDefault()

      const stage = e.target.getStage()
      if (!stage) return

      const oldScale = zoom
      const pointer = stage.getPointerPosition()
      if (!pointer) return

      const mousePointTo = {
        x: (pointer.x - pan.x) / oldScale,
        y: (pointer.y - pan.y) / oldScale,
      }

      const newScale = e.evt.deltaY > 0 ? oldScale * 0.9 : oldScale * 1.1
      const clampedScale = Math.max(0.5, Math.min(3, newScale))
      onZoomChange(clampedScale)

      const newPos = {
        x: pointer.x - mousePointTo.x * clampedScale,
        y: pointer.y - mousePointTo.y * clampedScale,
      }
      onPanChange(newPos)
    },
    [zoom, pan, onZoomChange, onPanChange, readOnly]
  )

  const handleDragEnd = useCallback(
    (elementId: string, newPos: { x: number; y: number }) => {
      if (readOnly) return
      const element = data.elements.find((el) => el.id === elementId)
      
      setData((draft) => {
        const el = draft.elements.find((e) => e.id === elementId)
        if (el) {
          el.x = newPos.x
          el.y = newPos.y
          draft.metadata.updatedAt = new Date().toISOString()
          onAddToHistory(draft)
        }
      })
      
      // If it's a table, call the table-specific drag handler to save to database
      if (element?.type === "table" && onTableDragEnd) {
        onTableDragEnd(elementId, newPos)
      }
    },
    [setData, onAddToHistory, readOnly, data.elements, onTableDragEnd]
  )

  // Premium styling: corner radius by element type (for rectangles)
  const getCornerRadius = (element: FloorPlanElement): number => {
    const w = element.width || 0
    const h = element.height || 0
    const minDim = Math.min(w, h)
    if (element.type === "section") return Math.min(12, minDim / 8)
    if (element.type === "table" || element.type === "restroom" || element.type === "kitchen") return Math.min(8, minDim / 6)
    if (element.type === "door" || element.type === "bar") return Math.min(6, minDim / 5)
    if (element.type === "wall") return Math.min(2, minDim / 20)
    return Math.min(6, minDim / 10)
  }

  // Helper function to get label text for element types
  const getElementLabel = (element: FloorPlanElement): string | null => {
    switch (element.type) {
      case "section":
        return element.sectionId
          ? `بخش ${sections.find((s) => s.id === element.sectionId)?.name || "بخش"}`
          : "بخش (بدون لینک)"
      case "bar":
        return "Stage"
      case "restroom":
        return "WC"
      case "kitchen":
        return "Kitchen"
      case "stairs":
        return "Stairs"
      case "door":
        return "Door"
      case "wall":
        return "Wall"
      case "window":
        return "Window"
      case "table":
        // Show table name if available, otherwise show capacity
        if (element.text) {
          return element.text
        }
        return element.seats ? `Table (${element.seats})` : "Table"
      default:
        return null
    }
  }

  const renderElement = (element: FloorPlanElement) => {
    const isSelected = element.id === selectedElementId
    const layer = data.layers.find((l) => l.id === element.layerId)
    if (!layer || !layer.visible) return null

    const handleElementClick = () => {
      // Always select element, navigation happens via buttons in properties panel
      onSelectElement(element.id)
    }

    const commonProps = {
      draggable: !readOnly && activeTool === "select" && !layer.locked,
      onClick: handleElementClick,
      onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
        handleDragEnd(element.id, { x: e.target.x(), y: e.target.y() })
      },
    }

    // Get label text for this element
    const labelText = getElementLabel(element)
    const shouldShowLabel = labelText !== null && (element.shape === "rectangle" || element.shape === "circle")

    // Handle elements with labels (sections, stage, WC, kitchen, etc.)
    if (shouldShowLabel) {
      // Calculate text position relative to the shape (within the Group)
      const textY = element.shape === "circle" && element.radius
        ? 0
        : (element.height || 0) / 2
      const textX = element.shape === "circle" && element.radius
        ? 0
        : (element.width || 0) / 2

      const fontSize = Math.max(11, Math.min(16, (element.width || element.radius || 200) / 10))
      const cornerRadius = element.shape === "rectangle" ? getCornerRadius(element) : 0

      // Premium defaults per element type (richer, more refined palette)
      let defaultFill = element.fill || "#374151"
      let defaultStroke = element.stroke || "#4b5563"
      let defaultStrokeWidth = element.strokeWidth || 2
      let textColor = "#FFFFFF"

      if (element.type === "section") {
        defaultFill = element.fill || "#0e7490"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#BA975F")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2.5)
        textColor = element.sectionId ? "#FFFFFF" : "#e2e8f0"
      } else if (element.type === "bar") {
        defaultFill = element.fill || "#9a3412"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#ea580c")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2.5)
      } else if (element.type === "restroom") {
        defaultFill = element.fill || "#065f46"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#059669")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "kitchen") {
        defaultFill = element.fill || "#1e40af"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#2563eb")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "stairs") {
        defaultFill = element.fill || "#78350f"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#ea580c")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "door") {
        defaultFill = element.fill || "#78350f"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#b45309")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "wall") {
        defaultFill = element.fill || "#374151"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#4b5563")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "table") {
        defaultFill = element.fill || "#1e293b"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#475569")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      }

      const shadowBlur = 6
      const shadowOffset = 2
      const strokeScaleEnabled = false

      return (
        <Group
          key={element.id}
          x={element.x}
          y={element.y}
          rotation={element.rotation || 0}
          {...commonProps}
        >
          {/* Element shape - premium: corner radius, subtle shadow, crisp stroke */}
          {element.shape === "rectangle" && element.width && element.height ? (
            <Rect
              x={0}
              y={0}
              width={element.width}
              height={element.height}
              fill={defaultFill}
              stroke={defaultStroke}
              strokeWidth={defaultStrokeWidth}
              cornerRadius={cornerRadius}
              opacity={element.opacity || 1}
              strokeScaleEnabled={strokeScaleEnabled}
              shadowColor="rgba(0,0,0,0.35)"
              shadowBlur={shadowBlur}
              shadowOffsetY={shadowOffset}
              shadowOpacity={0.8}
            />
          ) : element.shape === "circle" && element.radius ? (
            <Circle
              x={0}
              y={0}
              radius={element.radius}
              fill={defaultFill}
              stroke={defaultStroke}
              strokeWidth={defaultStrokeWidth}
              opacity={element.opacity || 1}
              strokeScaleEnabled={strokeScaleEnabled}
              shadowColor="rgba(0,0,0,0.35)"
              shadowBlur={shadowBlur}
              shadowOffsetY={shadowOffset}
              shadowOpacity={0.8}
            />
          ) : null}

          {/* Label pill - premium rounded background */}
          <Rect
            x={textX - (element.width || element.radius || 200) / 2 + 4}
            y={textY - fontSize / 2 - 6}
            width={(element.width || (element.radius ? element.radius * 2 : 200)) - 8}
            height={fontSize + 10}
            fill="rgba(15, 23, 42, 0.88)"
            cornerRadius={Math.min(10, (fontSize + 10) / 2)}
            listening={false}
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth={1}
          />
          <Text
            x={textX}
            y={textY}
            text={labelText || ""}
            fontSize={fontSize}
            fontFamily="Shabnam, Vazirmatn, sans-serif"
            fontStyle="bold"
            fill={textColor}
            align="center"
            verticalAlign="middle"
            offsetX={0}
            offsetY={fontSize / 2 + 2}
            listening={false}
            width={(element.width || (element.radius ? element.radius * 2 : 200)) - 16}
            wrap="none"
          />
        </Group>
      )
    }

    // Generic rectangle (e.g. tables without label overlay) - premium: corner radius, shadow
    if (element.shape === "rectangle" && element.width && element.height && !shouldShowLabel) {
      const fill = element.fill || "#1e293b"
      const stroke = isSelected ? "#BA975F" : (element.stroke || "#475569")
      const strokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      const cornerRadius = getCornerRadius(element)
      return (
        <Rect
          key={element.id}
          {...commonProps}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          rotation={element.rotation || 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          cornerRadius={cornerRadius}
          opacity={element.opacity || 1}
          strokeScaleEnabled={false}
          shadowColor="rgba(0,0,0,0.3)"
          shadowBlur={5}
          shadowOffsetY={2}
          shadowOpacity={0.8}
        />
      )
    }

    // Generic circle (e.g. round tables) - premium: shadow, crisp stroke
    if (element.shape === "circle" && element.radius && !shouldShowLabel) {
      const fill = element.fill || "#1e293b"
      const stroke = isSelected ? "#BA975F" : (element.stroke || "#475569")
      const strokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      return (
        <Circle
          key={element.id}
          {...commonProps}
          x={element.x}
          y={element.y}
          radius={element.radius}
          rotation={element.rotation || 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={element.opacity || 1}
          strokeScaleEnabled={false}
          shadowColor="rgba(0,0,0,0.3)"
          shadowBlur={5}
          shadowOffsetY={2}
          shadowOpacity={0.8}
        />
      )
    }

    if (element.shape === "line" && element.points) {
      const points = element.points.flatMap((p) => [
        element.x + p.x,
        element.y + p.y,
      ])
      return (
        <Line
          key={element.id}
          {...commonProps}
          points={points}
          stroke={isSelected ? "#BA975F" : element.stroke || "#64748b"}
          strokeWidth={isSelected ? 3 : element.strokeWidth || 2}
          lineCap="round"
          lineJoin="round"
          opacity={element.opacity || 1}
          strokeScaleEnabled={false}
        />
      )
    }

    if (element.type === "text" && element.text) {
      return (
        <Text
          key={element.id}
          {...commonProps}
          x={element.x}
          y={element.y}
          text={element.text}
          fontSize={element.fontSize || 16}
          fontFamily={element.fontFamily || "Shabnam, Vazirmatn, sans-serif"}
          fill={element.fill || "#f1f5f9"}
          rotation={element.rotation || 0}
          stroke={isSelected ? "#BA975F" : undefined}
          strokeWidth={isSelected ? 1.5 : 0}
          shadowColor="rgba(0,0,0,0.25)"
          shadowBlur={2}
          shadowOffsetY={1}
        />
      )
    }


    return null
  }

  // Render grid - premium: softer color, subtle opacity
  const renderGrid = () => {
    if (!data.canvas.grid.enabled) return null

    const lines = []
    const { size, color } = data.canvas.grid
    const { width, height } = data.canvas
    const gridStroke = color || "#334155"
    const gridOpacity = 0.22

    for (let x = 0; x <= width; x += size) {
      lines.push(
        <Line
          key={`v-${x}`}
          points={[x, 0, x, height]}
          stroke={gridStroke}
          strokeWidth={0.5}
          opacity={gridOpacity}
          listening={false}
        />
      )
    }
    for (let y = 0; y <= height; y += size) {
      lines.push(
        <Line
          key={`h-${y}`}
          points={[0, y, width, y]}
          stroke={gridStroke}
          strokeWidth={0.5}
          opacity={gridOpacity}
          listening={false}
        />
      )
    }

    return <Group>{lines}</Group>
  }

  // Render temporary drawing shape - premium: bronze stroke, rounded rect preview
  const renderTempShape = () => {
    if (!isDrawing || tempPoints.length < 2) return null

    const [start, end] = tempPoints
    const stroke = "#BA975F"
    const strokeWidth = 2
    const dash = [6, 4]

    if (activeTool === "rectangle") {
      const width = Math.abs(end.x - start.x)
      const height = Math.abs(end.y - start.y)
      const x = Math.min(start.x, end.x)
      const y = Math.min(start.y, end.y)
      const cornerRadius = Math.min(8, Math.min(width, height) / 4)

      return (
        <Rect
          x={x}
          y={y}
          width={width}
          height={height}
          cornerRadius={cornerRadius}
          stroke={stroke}
          strokeWidth={strokeWidth}
          dash={dash}
          listening={false}
        />
      )
    }

    if (activeTool === "circle") {
      const radius = Math.sqrt(
        Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
      )
      return (
        <Circle
          x={start.x}
          y={start.y}
          radius={radius}
          stroke={stroke}
          strokeWidth={strokeWidth}
          dash={dash}
          listening={false}
        />
      )
    }

    if (activeTool === "line") {
      return (
        <Line
          points={[start.x, start.y, end.x, end.y]}
          stroke={stroke}
          strokeWidth={strokeWidth}
          lineCap="round"
          dash={dash}
          listening={false}
        />
      )
    }

    return null
  }

  return (
    <div 
      className="w-full h-full bg-slate-900 overflow-hidden" 
      style={{ 
        position: 'relative',
        cursor: isPanning ? "grabbing" : activeTool === "select" ? "grab" : "crosshair",
        height: '100%',
        width: '100%'
      }}
    >
      <Stage
        ref={stageRef}
        width={data.canvas.width}
        height={data.canvas.height}
        scaleX={zoom}
        scaleY={zoom}
        x={pan.x}
        y={pan.y}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onWheel={handleWheel}
        containerStyle={{ 
          width: '100%', 
          height: '100%',
          cursor: 'inherit',
          display: 'block'
        }}
      >
        <Layer ref={layerRef}>
          {/* Grid */}
          {renderGrid()}

          {/* Background */}
          {data.canvas.background.type === "color" && data.canvas.background.color && (
            <>
              <Rect
                x={0}
                y={0}
                width={data.canvas.width}
                height={data.canvas.height}
                fill={data.canvas.background.color}
                listening={false}
              />
              {/* Premium border around canvas */}
              <Rect
                x={0}
                y={0}
                width={data.canvas.width}
                height={data.canvas.height}
                fill="transparent"
                stroke="rgba(148, 163, 184, 0.4)"
                strokeWidth={1.5}
                listening={false}
              />
            </>
          )}

          {/* Elements */}
          {data.elements
            .filter((element) => !hideTables || element.type !== "table")
            .map((element) => renderElement(element))}

          {/* Temporary drawing shape */}
          {renderTempShape()}
        </Layer>
      </Stage>
    </div>
  )
}
