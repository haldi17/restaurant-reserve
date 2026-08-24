"use client"

import { FloorPlanElement, FloorPlanData } from "@/types/floor-plan"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Trash2, Copy, ExternalLink, Info, QrCode } from "lucide-react"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-600/40">
        <h3 className="text-base font-semibold text-slate-100 tracking-tight">
          ویژگی‌های عنصر
        </h3>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-600/40"
            onClick={() => {
              const newElement = { ...element, id: `${element.id}-copy-${Date.now()}` }
              // This would need to be handled by parent
            }}
          >
            <Copy className="w-4 h-4" />
          </Button>
          <Button variant="danger" size="sm" onClick={onDelete} className="rounded-xl font-medium">
            <Trash2 className="w-4 h-4 ml-2" />
            حذف
          </Button>
        </div>
      </div>

      {/* Position */}
      <div className="space-y-2">
        <Label className="text-slate-300 font-medium text-sm">موقعیت</Label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs font-medium text-slate-400">X</Label>
            <Input
              type="number"
              value={element.x}
              onChange={(e) => handleUpdate("x", parseFloat(e.target.value) || 0)}
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 mt-1"
            />
          </div>
          <div>
            <Label className="text-xs font-medium text-slate-400">Y</Label>
            <Input
              type="number"
              value={element.y}
              onChange={(e) => handleUpdate("y", parseFloat(e.target.value) || 0)}
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 mt-1"
            />
          </div>
        </div>
      </div>

      {/* Dimensions */}
      {(element.width !== undefined || element.height !== undefined) && (
        <div className="space-y-2">
          <Label className="text-slate-300 font-medium text-sm">ابعاد</Label>
          <div className="grid grid-cols-2 gap-2">
            {element.width !== undefined && (
              <div>
                <Label className="text-xs font-medium text-slate-400">عرض</Label>
                <Input
                  type="number"
                  value={element.width}
                  onChange={(e) =>
                    handleUpdate("width", parseFloat(e.target.value) || 0)
                  }
                  className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 mt-1"
                />
              </div>
            )}
            {element.height !== undefined && (
              <div>
                <Label className="text-xs font-medium text-slate-400">ارتفاع</Label>
                <Input
                  type="number"
                  value={element.height}
                  onChange={(e) =>
                    handleUpdate("height", parseFloat(e.target.value) || 0)
                  }
                  className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 mt-1"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Radius for circles */}
      {element.radius !== undefined && (
        <div className="space-y-2">
          <Label className="text-slate-300 font-medium text-sm">شعاع</Label>
          <Input
            type="number"
            value={element.radius}
            onChange={(e) =>
              handleUpdate("radius", parseFloat(e.target.value) || 0)
            }
            className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
          />
        </div>
      )}

      {/* Rotation */}
      <div className="space-y-2">
        <Label className="text-slate-300 font-medium text-sm">چرخش (درجه)</Label>
        <Input
          type="number"
          value={element.rotation || 0}
          onChange={(e) =>
            handleUpdate("rotation", parseFloat(e.target.value) || 0)
          }
          className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
        />
      </div>

      {/* Colors */}
      {element.fill !== undefined && (
        <div className="space-y-2">
          <Label className="text-slate-300 font-medium text-sm">رنگ پر</Label>
          <div className="flex gap-2">
            <div
              className="w-11 h-10 rounded-xl border-2 border-slate-600/50 cursor-pointer shrink-0 shadow-inner"
              style={{ backgroundColor: element.fill }}
              onClick={() =>
                setShowColorPicker(
                  showColorPicker === "fill" ? null : "fill"
                )
              }
            />
            {showColorPicker === "fill" && (
              <div className="absolute z-50 mt-12 p-2 bg-slate-800 rounded-xl border border-slate-600/50 shadow-xl">
                <input
                  type="color"
                  value={element.fill}
                  onChange={(e) => handleUpdate("fill", e.target.value)}
                  className="w-full h-32 cursor-pointer rounded-lg"
                />
              </div>
            )}
            <Input
              value={element.fill}
              onChange={(e) => handleUpdate("fill", e.target.value)}
              className="flex-1 rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
          </div>
        </div>
      )}

      {element.stroke !== undefined && (
        <div className="space-y-2">
          <Label className="text-slate-300 font-medium text-sm">رنگ خط</Label>
          <div className="flex gap-2">
            <div
              className="w-11 h-10 rounded-xl border-2 border-slate-600/50 cursor-pointer shrink-0 shadow-inner"
              style={{ backgroundColor: element.stroke }}
              onClick={() =>
                setShowColorPicker(
                  showColorPicker === "stroke" ? null : "stroke"
                )
              }
            />
            {showColorPicker === "stroke" && (
              <div className="absolute z-50 mt-12 p-2 bg-slate-800 rounded-xl border border-slate-600/50 shadow-xl">
                <input
                  type="color"
                  value={element.stroke}
                  onChange={(e) => handleUpdate("stroke", e.target.value)}
                  className="w-full h-32 cursor-pointer rounded-lg"
                />
              </div>
            )}
            <Input
              value={element.stroke}
              onChange={(e) => handleUpdate("stroke", e.target.value)}
              className="flex-1 rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
          </div>
        </div>
      )}

      {/* Table-specific */}
      {element.type === "table" && (
        <>
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">نام میز</Label>
            <Input
              value={element.text || ""}
              onChange={(e) => {
                const newValue = e.target.value
                handleUpdate("text", newValue)
              }}
              onBlur={async (e) => {
                const newValue = e.target.value.trim()
                if (newValue !== (element.text || "")) {
                  handleUpdate("name", newValue)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur()
              }}
              placeholder="مثال: میز VIP 1"
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 placeholder:text-slate-500"
            />
            <p className="text-xs text-slate-500 font-medium">
              نام میز برای نمایش در سیستم استفاده می‌شود. تغییرات با دکمه ذخیره اعمال می‌شود.
            </p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">ظرفیت پایه (تعداد صندلی)</Label>
            <Input
              type="number"
              min="1"
              max="20"
              value={element.seats || 4}
              onChange={(e) =>
                handleUpdate("seats", parseInt(e.target.value) || 4)
              }
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
            <p className="text-xs text-slate-500">ظرفیت پایه میز بدون صندلی اضافه</p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">ظرفیت حداکثر (با صندلی اضافه)</Label>
            <Input
              type="number"
              min={element.seats || 4}
              max="30"
              value={element.maxSeats || element.seats || 4}
              onChange={(e) =>
                handleUpdate("maxSeats", parseInt(e.target.value) || null)
              }
              placeholder={`${element.seats || 4}`}
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 placeholder:text-slate-500"
            />
            <p className="text-xs text-slate-500">اختیاری؛ در صورت خالی برابر با ظرفیت پایه است</p>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">نوع میز</Label>
            <Select
              value={element.tableType || "round"}
              onValueChange={(v) =>
                handleUpdate("tableType", v as "round" | "square" | "rectangular")
              }
            >
              <SelectTrigger className="w-full rounded-xl border-2 border-slate-600/50 bg-slate-800/50 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="round">گرد</SelectItem>
                <SelectItem value="square">مربع</SelectItem>
                <SelectItem value="rectangular">مستطیل</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="pt-2 border-t border-slate-600/40">
            <Link
              href={`/admin/menu/tables?tableId=${element.id}`}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-bronze-500/50 bg-bronze-500/10 px-4 py-2.5 text-sm font-medium text-bronze-400 hover:bg-bronze-500/20 hover:text-bronze-300 transition-colors"
            >
              <QrCode className="w-4 h-4" />
              لینک و QR سفارش میز
            </Link>
            <p className="text-xs text-slate-500 mt-2">چاپ یا دانلود QR برای سفارش از این میز</p>
          </div>
        </>
      )}

      {/* Text-specific */}
      {element.type === "text" && (
        <>
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">متن</Label>
            <Input
              value={element.text || ""}
              onChange={(e) => handleUpdate("text", e.target.value)}
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">اندازه فونت</Label>
            <Input
              type="number"
              value={element.fontSize || 16}
              onChange={(e) =>
                handleUpdate("fontSize", parseFloat(e.target.value) || 16)
              }
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
          </div>
        </>
      )}

      {/* Section Link - Only for section type elements */}
      {element.type === "section" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">لینک به بخش</Label>
            <Select
              value={element.sectionId || "none"}
              onValueChange={(v) => handleUpdate("sectionId", v === "none" ? undefined : v)}
            >
              <SelectTrigger className="w-full rounded-xl border-2 border-slate-600/50 bg-slate-800/50 text-slate-100">
                <SelectValue placeholder="بدون لینک" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">بدون لینک</SelectItem>
                {sections.map((section) => (
                  <SelectItem key={section.id} value={section.id}>
                    بخش {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">با لینک به بخش، این عنصر در رزروها قابل انتخاب است</p>
          </div>

          {/* Section Actions */}
          {element.sectionId && linkedSection && (
            <div className="space-y-2 pt-3 border-t border-slate-600/40">
              <Label className="text-slate-300 font-medium text-sm">عملیات بخش</Label>
              <div className="flex flex-col gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowSectionInfo(true)}
                  className="w-full justify-start rounded-xl font-medium"
                >
                  <Info className="w-4 h-4 ml-2" />
                  مشاهده اطلاعات بخش
                </Button>
                {onNavigateToSectionDesigner && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigateToSectionDesigner(element.sectionId!)}
                    className="w-full justify-start rounded-xl font-semibold"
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
          <DialogContent className="max-w-2xl rounded-2xl border-slate-600/50 bg-dark-100 shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold text-slate-100 tracking-tight">اطلاعات بخش {linkedSection?.name || ""}</DialogTitle>
              <DialogDescription className="text-slate-400 font-medium">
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
          <Label className="text-slate-300 font-medium text-sm">تعداد صندلی</Label>
          <Input
            type="number"
            min="1"
            value={element.seats || 2}
            onChange={(e) => handleUpdate("seats", parseInt(e.target.value) || 2)}
            className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
          />
        </div>
      )}

      {/* Layer */}
      <div className="space-y-2">
        <Label className="text-slate-300 font-medium text-sm">لایه</Label>
        <Select value={element.layerId} onValueChange={(v) => handleUpdate("layerId", v)}>
          <SelectTrigger className="w-full rounded-xl border-2 border-slate-600/50 bg-slate-800/50 text-slate-100">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {data.layers.map((layer) => (
              <SelectItem key={layer.id} value={layer.id}>
                {layer.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Opacity */}
      <div className="space-y-2">
        <Label className="text-slate-300 font-medium text-sm">شفافیت</Label>
        <Input
          type="number"
          min="0"
          max="1"
          step="0.1"
          value={element.opacity || 1}
          onChange={(e) =>
            handleUpdate("opacity", parseFloat(e.target.value) || 1)
          }
          className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
        />
      </div>
    </div>
  )
}
