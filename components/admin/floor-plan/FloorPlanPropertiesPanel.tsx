"use client"

import { FloorPlanElement, FloorPlanData } from "@/types/floor-plan"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Trash2, Copy, ExternalLink, Info } from "lucide-react"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
// Color picker - using simple input for now, can be enhanced later
// import Sketch from "@uiw/react-color/lib/Sketch"

interface FloorPlanPropertiesPanelProps {
  element: FloorPlanElement
  data: FloorPlanData
  onUpdate: (updates: Partial<FloorPlanElement>) => void
  onDelete: () => void
  sections?: Array<{ id: string; name: string }>
  onNavigateToSectionDesigner?: (sectionId: string) => void
}

export function FloorPlanPropertiesPanel({
  element,
  data,
  onUpdate,
  onDelete,
  sections = [],
  onNavigateToSectionDesigner,
}: FloorPlanPropertiesPanelProps) {
  const [showColorPicker, setShowColorPicker] = useState<string | null>(null)
  const [showSectionInfo, setShowSectionInfo] = useState(false)

  // Fetch section details if sectionId exists
  const { data: sectionDetails } = useQuery({
    queryKey: ["section-details", element.sectionId],
    queryFn: async () => {
      if (!element.sectionId) return null
      const response = await axios.get(`/api/sections/${element.sectionId}`)
      return response.data.section
    },
    enabled: !!element.sectionId && element.type === "section",
  })

  const linkedSection = sections.find((s) => s.id === element.sectionId)

  const handleUpdate = (field: keyof FloorPlanElement, value: any) => {
    onUpdate({ [field]: value })
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-700">
        <h3 className="text-lg font-semibold text-slate-100">
          ویژگی‌های عنصر
        </h3>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const newElement = { ...element, id: `${element.id}-copy-${Date.now()}` }
              // This would need to be handled by parent
            }}
          >
            <Copy className="w-4 h-4" />
          </Button>
          <Button variant="danger" size="sm" onClick={onDelete}>
            <Trash2 className="w-4 h-4 ml-2" />
            حذف
          </Button>
        </div>
      </div>

      {/* Position */}
      <div className="space-y-2">
        <Label className="text-slate-300">موقعیت</Label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs text-slate-400">X</Label>
            <Input
              type="number"
              value={element.x}
              onChange={(e) => handleUpdate("x", parseFloat(e.target.value) || 0)}
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
          <div>
            <Label className="text-xs text-slate-400">Y</Label>
            <Input
              type="number"
              value={element.y}
              onChange={(e) => handleUpdate("y", parseFloat(e.target.value) || 0)}
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Dimensions */}
      {(element.width !== undefined || element.height !== undefined) && (
        <div className="space-y-2">
          <Label className="text-slate-300">ابعاد</Label>
          <div className="grid grid-cols-2 gap-2">
            {element.width !== undefined && (
              <div>
                <Label className="text-xs text-slate-400">عرض</Label>
                <Input
                  type="number"
                  value={element.width}
                  onChange={(e) =>
                    handleUpdate("width", parseFloat(e.target.value) || 0)
                  }
                  className="bg-slate-800/50 border-slate-700 text-slate-100"
                />
              </div>
            )}
            {element.height !== undefined && (
              <div>
                <Label className="text-xs text-slate-400">ارتفاع</Label>
                <Input
                  type="number"
                  value={element.height}
                  onChange={(e) =>
                    handleUpdate("height", parseFloat(e.target.value) || 0)
                  }
                  className="bg-slate-800/50 border-slate-700 text-slate-100"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Radius for circles */}
      {element.radius !== undefined && (
        <div className="space-y-2">
          <Label className="text-slate-300">شعاع</Label>
          <Input
            type="number"
            value={element.radius}
            onChange={(e) =>
              handleUpdate("radius", parseFloat(e.target.value) || 0)
            }
            className="bg-slate-800/50 border-slate-700 text-slate-100"
          />
        </div>
      )}

      {/* Rotation */}
      <div className="space-y-2">
        <Label className="text-slate-300">چرخش (درجه)</Label>
        <Input
          type="number"
          value={element.rotation || 0}
          onChange={(e) =>
            handleUpdate("rotation", parseFloat(e.target.value) || 0)
          }
          className="bg-slate-800/50 border-slate-700 text-slate-100"
        />
      </div>

      {/* Colors */}
      {element.fill !== undefined && (
        <div className="space-y-2">
          <Label className="text-slate-300">رنگ پر</Label>
          <div className="flex gap-2">
            <div
              className="w-12 h-10 rounded border-2 border-slate-700 cursor-pointer"
              style={{ backgroundColor: element.fill }}
              onClick={() =>
                setShowColorPicker(
                  showColorPicker === "fill" ? null : "fill"
                )
              }
            />
            {showColorPicker === "fill" && (
              <div className="absolute z-50 mt-12 p-2 bg-slate-800 rounded-lg border border-slate-700">
                <input
                  type="color"
                  value={element.fill}
                  onChange={(e) => handleUpdate("fill", e.target.value)}
                  className="w-full h-32 cursor-pointer"
                />
              </div>
            )}
            <Input
              value={element.fill}
              onChange={(e) => handleUpdate("fill", e.target.value)}
              className="flex-1 bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
        </div>
      )}

      {element.stroke !== undefined && (
        <div className="space-y-2">
          <Label className="text-slate-300">رنگ خط</Label>
          <div className="flex gap-2">
            <div
              className="w-12 h-10 rounded border-2 border-slate-700 cursor-pointer"
              style={{ backgroundColor: element.stroke }}
              onClick={() =>
                setShowColorPicker(
                  showColorPicker === "stroke" ? null : "stroke"
                )
              }
            />
            {showColorPicker === "stroke" && (
              <div className="absolute z-50 mt-12 p-2 bg-slate-800 rounded-lg border border-slate-700">
                <input
                  type="color"
                  value={element.stroke}
                  onChange={(e) => handleUpdate("stroke", e.target.value)}
                  className="w-full h-32 cursor-pointer"
                />
              </div>
            )}
            <Input
              value={element.stroke}
              onChange={(e) => handleUpdate("stroke", e.target.value)}
              className="flex-1 bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
        </div>
      )}

      {/* Table-specific */}
      {element.type === "table" && (
        <>
          <div className="space-y-2">
            <Label className="text-slate-300">نام میز</Label>
            <Input
              value={element.text || ""}
              onChange={(e) => {
                // Update local state immediately for responsive typing
                const newValue = e.target.value
                handleUpdate("text", newValue)
              }}
              onBlur={async (e) => {
                // Save name to database when input loses focus
                const newValue = e.target.value.trim()
                if (newValue !== (element.text || "")) {
                  // Update with name field to trigger database save
                  handleUpdate("name", newValue)
                }
              }}
              onKeyDown={(e) => {
                // Save on Enter key
                if (e.key === "Enter") {
                  e.currentTarget.blur()
                }
              }}
              placeholder="مثال: میز VIP 1"
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
            <p className="text-xs text-slate-400">
              نام میز برای نمایش در سیستم و مدیریت منو و سفارشات استفاده می‌شود. تغییرات با دکمه ذخیره اعمال می‌شود.
            </p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">ظرفیت پایه (تعداد صندلی)</Label>
            <Input
              type="number"
              min="1"
              max="20"
              value={element.seats || 4}
              onChange={(e) =>
                handleUpdate("seats", parseInt(e.target.value) || 4)
              }
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
            <p className="text-xs text-slate-400">
              ظرفیت پایه میز بدون اضافه کردن صندلی
            </p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">ظرفیت حداکثر (با صندلی اضافه)</Label>
            <Input
              type="number"
              min={element.seats || 4}
              max="30"
              value={element.maxSeats || element.seats || 4}
              onChange={(e) =>
                handleUpdate("maxSeats", parseInt(e.target.value) || null)
              }
              placeholder={`${element.seats || 4}`}
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
            <p className="text-xs text-slate-400">
              حداکثر ظرفیت با اضافه کردن صندلی (اختیاری - در صورت خالی بودن برابر با ظرفیت پایه است)
            </p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">نوع میز</Label>
            <select
              value={element.tableType || "round"}
              onChange={(e) =>
                handleUpdate("tableType", e.target.value as "round" | "square" | "rectangular")
              }
              className="w-full rounded-xl border-2 border-slate-700 bg-slate-800/50 px-4 py-2 text-slate-100 focus:outline-none focus:border-bronze-500"
            >
              <option value="round">گرد</option>
              <option value="square">مربع</option>
              <option value="rectangular">مستطیل</option>
            </select>
          </div>
        </>
      )}

      {/* Text-specific */}
      {element.type === "text" && (
        <>
          <div className="space-y-2">
            <Label className="text-slate-300">متن</Label>
            <Input
              value={element.text || ""}
              onChange={(e) => handleUpdate("text", e.target.value)}
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">اندازه فونت</Label>
            <Input
              type="number"
              value={element.fontSize || 16}
              onChange={(e) =>
                handleUpdate("fontSize", parseFloat(e.target.value) || 16)
              }
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>
        </>
      )}

      {/* Section Link - Only for section type elements */}
      {element.type === "section" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-slate-300">لینک به بخش</Label>
            <select
              value={element.sectionId || ""}
              onChange={(e) => handleUpdate("sectionId", e.target.value || undefined)}
              className="w-full rounded-xl border-2 border-slate-700 bg-slate-800/50 px-4 py-2 text-slate-100 focus:outline-none focus:border-bronze-500"
            >
              <option value="">بدون لینک</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  بخش {section.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-400">
              با لینک کردن به بخش، این عنصر در رزروها قابل انتخاب خواهد بود
            </p>
          </div>

          {/* Section Actions */}
          {element.sectionId && linkedSection && (
            <div className="space-y-2 pt-2 border-t border-slate-700">
              <Label className="text-slate-300">عملیات بخش</Label>
              <div className="flex flex-col gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowSectionInfo(true)}
                  className="w-full justify-start"
                >
                  <Info className="w-4 h-4 ml-2" />
                  مشاهده اطلاعات بخش
                </Button>
                {onNavigateToSectionDesigner && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigateToSectionDesigner(element.sectionId!)}
                    className="w-full justify-start"
                  >
                    <ExternalLink className="w-4 h-4 ml-2" />
                    رفتن به طراحی بخش
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section Info Dialog */}
      {element.type === "section" && element.sectionId && (
        <Dialog open={showSectionInfo} onOpenChange={setShowSectionInfo}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>اطلاعات بخش {linkedSection?.name || ""}</DialogTitle>
              <DialogDescription>
                جزئیات کامل بخش انتخاب شده
              </DialogDescription>
            </DialogHeader>
            {sectionDetails ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-slate-400 text-xs">نام بخش</Label>
                    <p className="text-slate-100 font-semibold">{sectionDetails.name}</p>
                  </div>
                  <div>
                    <Label className="text-slate-400 text-xs">نوع دید</Label>
                    <p className="text-slate-100 font-semibold">{sectionDetails.viewType || "-"}</p>
                  </div>
                  <div>
                    <Label className="text-slate-400 text-xs">حداقل ظرفیت</Label>
                    <p className="text-slate-100 font-semibold">{sectionDetails.minCapacity} نفر</p>
                  </div>
                  <div>
                    <Label className="text-slate-400 text-xs">حداکثر ظرفیت</Label>
                    <p className="text-slate-100 font-semibold">{sectionDetails.maxCapacity} نفر</p>
                  </div>
                  {sectionDetails.viewType && (
                    <div>
                      <Label className="text-slate-400 text-xs">نوع دید</Label>
                      <p className="text-slate-100 font-semibold">
                        {sectionDetails.viewType}
                      </p>
                    </div>
                  )}
                  <div>
                    <Label className="text-slate-400 text-xs">وضعیت</Label>
                    <p className="text-slate-100 font-semibold">
                      {sectionDetails.isActive ? "✓ فعال" : "✗ غیرفعال"}
                    </p>
                  </div>
                </div>
                {sectionDetails.location && (
                  <div className="pt-4 border-t border-slate-700">
                    <Label className="text-slate-400 text-xs">مکان</Label>
                    <p className="text-slate-100 font-semibold">{sectionDetails.location.name}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400">
                در حال بارگذاری اطلاعات...
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* Table-specific */}
      {element.type === "table" && (
        <div className="space-y-2">
          <Label className="text-slate-300">تعداد صندلی</Label>
          <Input
            type="number"
            min="1"
            value={element.seats || 2}
            onChange={(e) => handleUpdate("seats", parseInt(e.target.value) || 2)}
            className="bg-slate-800/50 border-slate-700 text-slate-100"
          />
        </div>
      )}

      {/* Layer */}
      <div className="space-y-2">
        <Label className="text-slate-300">لایه</Label>
        <select
          value={element.layerId}
          onChange={(e) => handleUpdate("layerId", e.target.value)}
          className="w-full rounded-xl border-2 border-slate-700 bg-slate-800/50 px-4 py-2 text-slate-100 focus:outline-none focus:border-bronze-500"
        >
          {data.layers.map((layer) => (
            <option key={layer.id} value={layer.id}>
              {layer.name}
            </option>
          ))}
        </select>
      </div>

      {/* Opacity */}
      <div className="space-y-2">
        <Label className="text-slate-300">شفافیت</Label>
        <Input
          type="number"
          min="0"
          max="1"
          step="0.1"
          value={element.opacity || 1}
          onChange={(e) =>
            handleUpdate("opacity", parseFloat(e.target.value) || 1)
          }
          className="bg-slate-800/50 border-slate-700 text-slate-100"
        />
      </div>
    </div>
  )
}
