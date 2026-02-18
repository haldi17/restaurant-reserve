"use client"

import { FloorPlanData } from "@/types/floor-plan"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, EyeOff, Lock, Unlock, Plus, Trash2, GripVertical } from "lucide-react"
import { useState } from "react"

interface FloorPlanLayersPanelProps {
  data: FloorPlanData
  onUpdate: (updates: Partial<FloorPlanData>) => void
}

export function FloorPlanLayersPanel({
  data,
  onUpdate,
}: FloorPlanLayersPanelProps) {
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null)

  const toggleLayerVisibility = (layerId: string) => {
    onUpdate({
      layers: data.layers.map((layer) =>
        layer.id === layerId ? { ...layer, visible: !layer.visible } : layer
      ),
    })
  }

  const toggleLayerLock = (layerId: string) => {
    onUpdate({
      layers: data.layers.map((layer) =>
        layer.id === layerId ? { ...layer, locked: !layer.locked } : layer
      ),
    })
  }

  const addLayer = () => {
    const newLayer = {
      id: `layer-${Date.now()}`,
      name: "لایه جدید",
      visible: true,
      locked: false,
      zIndex: data.layers.length,
    }
    onUpdate({
      layers: [...data.layers, newLayer],
    })
    setEditingLayerId(newLayer.id)
  }

  const deleteLayer = (layerId: string) => {
    if (data.layers.length <= 1) return
    onUpdate({
      layers: data.layers.filter((layer) => layer.id !== layerId),
      elements: data.elements.filter((el) => el.layerId !== layerId),
    })
  }

  const updateLayerName = (layerId: string, name: string) => {
    onUpdate({
      layers: data.layers.map((layer) =>
        layer.id === layerId ? { ...layer, name } : layer
      ),
    })
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-700">
        <h3 className="text-lg font-semibold text-slate-100">مدیریت لایه‌ها</h3>
        <Button variant="secondary" size="sm" onClick={addLayer}>
          <Plus className="w-4 h-4 ml-2" />
          افزودن لایه
        </Button>
      </div>

      <div className="space-y-2">
        {[...data.layers]
          .sort((a, b) => b.zIndex - a.zIndex)
          .map((layer) => (
            <div
              key={layer.id}
              className="flex items-center gap-2 p-3 rounded-lg bg-slate-800/50 border border-slate-700"
            >
              <GripVertical className="w-4 h-4 text-slate-500 cursor-move" />
              
              {editingLayerId === layer.id ? (
                <Input
                  value={layer.name}
                  onChange={(e) => updateLayerName(layer.id, e.target.value)}
                  onBlur={() => setEditingLayerId(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setEditingLayerId(null)
                  }}
                  className="flex-1 bg-slate-700 border-slate-600 text-slate-100 text-sm"
                  autoFocus
                />
              ) : (
                <span
                  className="flex-1 text-slate-200 cursor-pointer"
                  onClick={() => setEditingLayerId(layer.id)}
                >
                  {layer.name}
                </span>
              )}

              <div className="flex items-center gap-1">
                <button
                  onClick={() => toggleLayerVisibility(layer.id)}
                  className="p-1.5 rounded hover:bg-slate-700 transition-colors"
                  title={layer.visible ? "مخفی کردن" : "نمایش"}
                >
                  {layer.visible ? (
                    <Eye className="w-4 h-4 text-slate-300" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-slate-500" />
                  )}
                </button>
                <button
                  onClick={() => toggleLayerLock(layer.id)}
                  className="p-1.5 rounded hover:bg-slate-700 transition-colors"
                  title={layer.locked ? "باز کردن" : "قفل کردن"}
                >
                  {layer.locked ? (
                    <Lock className="w-4 h-4 text-slate-300" />
                  ) : (
                    <Unlock className="w-4 h-4 text-slate-500" />
                  )}
                </button>
                {data.layers.length > 1 && (
                  <button
                    onClick={() => deleteLayer(layer.id)}
                    className="p-1.5 rounded hover:bg-red-500/20 transition-colors"
                    title="حذف لایه"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                )}
              </div>
            </div>
          ))}
      </div>

      <div className="pt-4 border-t border-slate-700">
        <Label className="text-slate-300 mb-2 block">تنظیمات شبکه</Label>
        <div className="space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={data.canvas.grid.enabled}
              onChange={(e) =>
                onUpdate({
                  canvas: {
                    ...data.canvas,
                    grid: { ...data.canvas.grid, enabled: e.target.checked },
                  },
                })
              }
              className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-bronze-500"
            />
            <span className="text-sm text-slate-300">نمایش شبکه</span>
          </label>
          <div>
            <Label className="text-xs text-slate-400">اندازه شبکه</Label>
            <Input
              type="number"
              value={data.canvas.grid.size}
              onChange={(e) =>
                onUpdate({
                  canvas: {
                    ...data.canvas,
                    grid: {
                      ...data.canvas.grid,
                      size: parseFloat(e.target.value) || 20,
                    },
                  },
                })
              }
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
