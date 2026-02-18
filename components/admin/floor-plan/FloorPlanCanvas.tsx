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
            fill: "#F8FAFC",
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
        fill: "#4B5563",
        stroke: "#6B7280",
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
        fill: "#4B5563",
        stroke: "#6B7280",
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
        stroke: "#6B7280",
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

      const fontSize = Math.max(12, Math.min(18, (element.width || element.radius || 200) / 12))
      
      // Determine styling based on element type
      let defaultFill = element.fill || "#4B5563"
      let defaultStroke = element.stroke || "#6B7280"
      let defaultStrokeWidth = element.strokeWidth || 2
      let textColor = "#FFFFFF"

      if (element.type === "section") {
        defaultFill = element.fill || "#1A7DA1"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#BA975F")
        defaultStrokeWidth = isSelected ? 4 : (element.strokeWidth || 3)
        textColor = element.sectionId ? "#FFFFFF" : "#D1D5DB"
      } else if (element.type === "bar") {
        defaultFill = element.fill || "#7C2D12"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#F97316")
        defaultStrokeWidth = isSelected ? 4 : (element.strokeWidth || 3)
      } else if (element.type === "restroom") {
        defaultFill = element.fill || "#065F46"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#10B981")
        defaultStrokeWidth = isSelected ? 4 : (element.strokeWidth || 2)
      } else if (element.type === "kitchen") {
        defaultFill = element.fill || "#1E3A8A"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#3B82F6")
        defaultStrokeWidth = isSelected ? 4 : (element.strokeWidth || 2)
      } else if (element.type === "stairs") {
        defaultFill = element.fill || "#78350F"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#D97706")
        defaultStrokeWidth = isSelected ? 4 : (element.strokeWidth || 2)
      } else if (element.type === "door") {
        defaultFill = element.fill || "#92400E"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#B45309")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "wall") {
        defaultFill = element.fill || "#4B5563"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#6B7280")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      } else if (element.type === "table") {
        defaultFill = element.fill || "#374151"
        defaultStroke = isSelected ? "#BA975F" : (element.stroke || "#6B7280")
        defaultStrokeWidth = isSelected ? 3 : (element.strokeWidth || 2)
      }
      
      // Render shape and label together in a Group, positioned at element.x, element.y
      return (
        <Group
          key={element.id}
          x={element.x}
          y={element.y}
          rotation={element.rotation || 0}
          {...commonProps}
        >
          {/* Element shape */}
          {element.shape === "rectangle" && element.width && element.height ? (
            <Rect
              x={0}
              y={0}
              width={element.width}
              height={element.height}
              fill={defaultFill}
              stroke={defaultStroke}
              strokeWidth={defaultStrokeWidth}
              opacity={element.opacity || 1}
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
            />
          ) : null}
          
          {/* Background rectangle for text readability */}
          <Rect
            x={textX - (element.width || element.radius || 200) / 2}
            y={textY - fontSize / 2 - 4}
            width={element.width || (element.radius ? element.radius * 2 : 200)}
            height={fontSize + 8}
            fill="rgba(0, 0, 0, 0.7)"
            cornerRadius={4}
            listening={false}
            opacity={0.9}
          />
          {/* Element label text */}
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
            offsetY={8}
            listening={false}
            shadowColor="rgba(0, 0, 0, 0.8)"
            shadowBlur={3}
            shadowOffsetX={1}
            shadowOffsetY={1}
            width={element.width || (element.radius ? element.radius * 2 : 200)}
            wrap="none"
          />
        </Group>
      )
    }

    // Generic rectangle rendering (elements without labels)
    if (element.shape === "rectangle" && element.width && element.height && !shouldShowLabel) {
      let fill = element.fill || "#4B5563"
      let stroke = element.stroke || "#6B7280"
      let strokeWidth = element.strokeWidth || 2
      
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
          opacity={element.opacity || 1}
        />
      )
    }

    // Generic circle rendering (elements without labels)
    if (element.shape === "circle" && element.radius && !shouldShowLabel) {
      let fill = element.fill || "#4B5563"
      let stroke = element.stroke || "#6B7280"
      let strokeWidth = element.strokeWidth || 2
      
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
          stroke={isSelected ? "#BA975F" : element.stroke || "#6B7280"}
          strokeWidth={isSelected ? 3 : element.strokeWidth || 2}
          opacity={element.opacity || 1}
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
          fill={element.fill || "#F8FAFC"}
          rotation={element.rotation || 0}
          stroke={isSelected ? "#BA975F" : undefined}
          strokeWidth={isSelected ? 1 : 0}
        />
      )
    }


    return null
  }

  // Render grid
  const renderGrid = () => {
    if (!data.canvas.grid.enabled) return null

    const lines = []
    const { size, color } = data.canvas.grid
    const { width, height } = data.canvas

    // Vertical lines
    for (let x = 0; x <= width; x += size) {
      lines.push(
        <Line
          key={`v-${x}`}
          points={[x, 0, x, height]}
          stroke={color}
          strokeWidth={0.5}
          opacity={0.3}
          listening={false}
        />
      )
    }

    // Horizontal lines
    for (let y = 0; y <= height; y += size) {
      lines.push(
        <Line
          key={`h-${y}`}
          points={[0, y, width, y]}
          stroke={color}
          strokeWidth={0.5}
          opacity={0.3}
          listening={false}
        />
      )
    }

    return <Group>{lines}</Group>
  }

  // Render temporary drawing shape
  const renderTempShape = () => {
    if (!isDrawing || tempPoints.length < 2) return null

    const [start, end] = tempPoints

    if (activeTool === "rectangle") {
      const width = Math.abs(end.x - start.x)
      const height = Math.abs(end.y - start.y)
      const x = Math.min(start.x, end.x)
      const y = Math.min(start.y, end.y)

      return (
        <Rect
          x={x}
          y={y}
          width={width}
          height={height}
          stroke="#BA975F"
          strokeWidth={2}
          dash={[5, 5]}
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
          stroke="#BA975F"
          strokeWidth={2}
          dash={[5, 5]}
          listening={false}
        />
      )
    }

    if (activeTool === "line") {
      return (
        <Line
          points={[start.x, start.y, end.x, end.y]}
          stroke="#BA975F"
          strokeWidth={2}
          dash={[5, 5]}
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
              {/* Border around canvas area */}
              <Rect
                x={0}
                y={0}
                width={data.canvas.width}
                height={data.canvas.height}
                fill="transparent"
                stroke="#BA975F"
                strokeWidth={2}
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
