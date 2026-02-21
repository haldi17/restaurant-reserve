"use client"

import { DrawingTool } from "@/types/floor-plan"
import { Button } from "@/components/ui/button"
import {
  MousePointer2,
  Square,
  Circle,
  Hexagon,
  Minus,
  Type,
  Image as ImageIcon,
} from "lucide-react"
import { cn } from "@/lib/utils/cn"

interface FloorPlanToolbarProps {
  activeTool: DrawingTool
  onToolChange: (tool: DrawingTool) => void
}

const tools: Array<{ id: DrawingTool; icon: React.ReactNode; label: string; shortcut?: string }> = [
  { id: "select", icon: <MousePointer2 className="w-5 h-5" />, label: "انتخاب", shortcut: "V" },
  { id: "rectangle", icon: <Square className="w-5 h-5" />, label: "مستطیل", shortcut: "R" },
  { id: "circle", icon: <Circle className="w-5 h-5" />, label: "دایره", shortcut: "C" },
  { id: "polygon", icon: <Hexagon className="w-5 h-5" />, label: "چندضلعی", shortcut: "P" },
  { id: "line", icon: <Minus className="w-5 h-5" />, label: "خط", shortcut: "L" },
  { id: "text", icon: <Type className="w-5 h-5" />, label: "متن", shortcut: "T" },
  { id: "image", icon: <ImageIcon className="w-5 h-5" />, label: "تصویر", shortcut: "I" },
]

export function FloorPlanToolbar({
  activeTool,
  onToolChange,
}: FloorPlanToolbarProps) {
  return (
    <div className="flex flex-col gap-2 px-2">
      {tools.map((tool) => (
        <button
          key={tool.id}
          onClick={() => onToolChange(tool.id)}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl transition-all duration-200 font-medium",
            "hover:bg-slate-600/40 border-2",
            {
              "bg-bronze-500/25 border-bronze-500/50 text-bronze-300 shadow-sm": activeTool === tool.id,
              "bg-slate-800/40 border-transparent text-slate-400 hover:text-slate-300": activeTool !== tool.id,
            }
          )}
          title={`${tool.label} (${tool.shortcut})`}
        >
          {tool.icon}
          <span className="text-[11px] leading-tight">{tool.label}</span>
          {tool.shortcut && (
            <span className="text-[10px] text-slate-500 tabular-nums">
              {tool.shortcut}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
