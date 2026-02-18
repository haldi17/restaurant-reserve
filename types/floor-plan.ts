// Floor Plan Data Structure Types

export interface FloorPlanData {
  version: string
  canvas: {
    width: number
    height: number
    scale: number
    grid: {
      enabled: boolean
      size: number
      color: string
    }
    background: {
      type: "color" | "image" | "none"
      color?: string
      imageUrl?: string
      opacity?: number
    }
  }
  layers: Array<{
    id: string
    name: string
    visible: boolean
    locked: boolean
    zIndex: number
  }>
  elements: FloorPlanElement[]
  metadata: {
    createdAt: string
    updatedAt: string
    createdBy?: string
  }
}

export interface FloorPlanElement {
  id: string
  type:
    | "section"
    | "wall"
    | "door"
    | "window"
    | "table"
    | "bar"
    | "kitchen"
    | "restroom"
    | "stairs"
    | "text"
    | "image"
  layerId: string
  x: number
  y: number
  width?: number
  height?: number
  rotation?: number
  // Shape-specific properties
  shape?: "rectangle" | "circle" | "polygon" | "line"
  points?: Array<{ x: number; y: number }>
  radius?: number
  // Styling
  fill?: string
  stroke?: string
  strokeWidth?: number
  opacity?: number
  // Section-specific
  sectionId?: string
  // Table-specific
  seats?: number
  maxSeats?: number // Maximum capacity with additional chairs
  tableType?: "round" | "square" | "rectangular"
  // Door-specific
  swingDirection?: "left" | "right" | "double"
  // Text-specific
  text?: string
  fontSize?: number
  fontFamily?: string
  // Image-specific
  imageUrl?: string
}

export type DrawingTool =
  | "select"
  | "rectangle"
  | "circle"
  | "polygon"
  | "line"
  | "text"
  | "image"

export interface FloorPlanState {
  data: FloorPlanData | null
  selectedElementId: string | null
  activeTool: DrawingTool
  zoom: number
  pan: { x: number; y: number }
  history: FloorPlanData[]
  historyIndex: number
  isDrawing: boolean
  tempPoints: Array<{ x: number; y: number }>
}
