"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Stage, Layer } from "react-konva";
import { useImmer } from "use-immer";
import {
  FloorPlanData,
  FloorPlanElement,
  DrawingTool,
} from "@/types/floor-plan";
import { FloorPlanToolbar } from "./FloorPlanToolbar";
import { FloorPlanCanvas } from "./FloorPlanCanvas";
import { FloorPlanPropertiesPanel } from "./FloorPlanPropertiesPanel";
import { FloorPlanLayersPanel } from "./FloorPlanLayersPanel";
import { FloorPlanElementLibrary } from "./FloorPlanElementLibrary";
import { useHotkeys } from "react-hotkeys-hook";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, Undo2, Redo2, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import toast from "react-hot-toast";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface LocationFloorPlanDesignerProps {
  locationId: string;
  initialData?: FloorPlanData | null;
  onSave?: (data: FloorPlanData) => Promise<void>;
  readOnly?: boolean;
  sections?: Array<{ id: string; name: string }>; // Available sections for linking
  onSectionClick?: (sectionId: string) => void; // Callback when section element is clicked
}

export function LocationFloorPlanDesigner({
  locationId,
  initialData,
  onSave,
  readOnly = false,
  sections = [],
  onSectionClick,
}: LocationFloorPlanDesignerProps) {
  const [data, setData] = useImmer<FloorPlanData | null>(
    initialData || {
      version: "1.0",
      canvas: {
        width: 1200,
        height: 800,
        scale: 1,
        grid: {
          enabled: true,
          size: 20,
          color: "#374151",
        },
        background: {
          type: "color",
          color: "#1F2937",
        },
      },
      layers: [
        { id: "bg", name: "پس‌زمینه", visible: true, locked: false, zIndex: 0 },
        {
          id: "walls",
          name: "دیوارها",
          visible: true,
          locked: false,
          zIndex: 1,
        },
        {
          id: "sections",
          name: "بخش‌ها",
          visible: true,
          locked: false,
          zIndex: 2,
        },
        {
          id: "furniture",
          name: "مبلمان",
          visible: true,
          locked: false,
          zIndex: 3,
        },
        {
          id: "labels",
          name: "برچسب‌ها",
          visible: true,
          locked: false,
          zIndex: 4,
        },
      ],
      elements: [],
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    },
  );

  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    null,
  );
  const [activeTool, setActiveTool] = useState<DrawingTool>("select");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [history, setHistory] = useState<FloorPlanData[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [showElementLibrary, setShowElementLibrary] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showCreateSectionDialog, setShowCreateSectionDialog] = useState(false);
  const [newSectionData, setNewSectionData] = useState({
    name: "",
    viewType: "",
    isActive: true,
  });
  const queryClient = useQueryClient();
  const stageRef = useRef<any>(null);
  const isUndoRedoRef = useRef(false);
  const prevDataRef = useRef<string | null>(null);
  const historyIndexRef = useRef(historyIndex);

  // Keep historyIndexRef in sync with historyIndex state
  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  // Add to history when data changes (but skip if it's from undo/redo)
  useEffect(() => {
    if (!data) return;

    const dataString = JSON.stringify(data);
    // Skip if data hasn't actually changed or if it's from undo/redo
    if (dataString === prevDataRef.current || isUndoRedoRef.current) {
      isUndoRedoRef.current = false;
      prevDataRef.current = dataString;
      return;
    }

    prevDataRef.current = dataString;
    const dataCopy = JSON.parse(dataString);

    // Update history and historyIndex separately to avoid nested updates
    setHistory((prevHistory) => {
      // Use functional update to get current index
      const currentIndex = historyIndexRef.current;
      const newHistory = prevHistory.slice(0, currentIndex + 1);
      newHistory.push(dataCopy);
      return newHistory.slice(-50); // Keep last 50 states
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 49));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]); // Only depend on data, not historyIndex

  // When an element is selected, automatically close library/layers panels to show properties
  useEffect(() => {
    if (selectedElementId) {
      setShowLayersPanel(false);
      setShowElementLibrary(false);
    }
  }, [selectedElementId]);

  // Initialize history
  useEffect(() => {
    if (data) {
      // Store a deep copy in history to avoid proxy revocation issues
      const dataCopy = JSON.parse(JSON.stringify(data));
      setHistory([dataCopy]);
      setHistoryIndex(0);
    }
  }, []);

  // Keyboard shortcuts
  useHotkeys("ctrl+z", () => handleUndo(), { preventDefault: true });
  useHotkeys("ctrl+y", () => handleRedo(), { preventDefault: true });
  useHotkeys("ctrl+s", (e) => {
    e.preventDefault();
    handleSave();
  });
  useHotkeys("v", () => setActiveTool("select"), { preventDefault: true });
  useHotkeys("r", () => setActiveTool("rectangle"), { preventDefault: true });
  useHotkeys("c", () => setActiveTool("circle"), { preventDefault: true });
  useHotkeys("l", () => setActiveTool("line"), { preventDefault: true });
  useHotkeys("t", () => setActiveTool("text"), { preventDefault: true });
  useHotkeys("delete", () => handleDeleteSelected(), { preventDefault: true });

  const addToHistory = useCallback(() => {
    // History is now managed automatically via useEffect watching data changes
    // This function is kept for API compatibility but does nothing
  }, []);

  const handleUndo = () => {
    if (historyIndex > 0) {
      isUndoRedoRef.current = true;
      const prevData = history[historyIndex - 1];
      // Create a deep copy to avoid revoked proxy issues
      const dataCopy = JSON.parse(JSON.stringify(prevData));
      setData(dataCopy);
      setHistoryIndex((prev) => prev - 1);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      isUndoRedoRef.current = true;
      const nextData = history[historyIndex + 1];
      // Create a deep copy to avoid revoked proxy issues
      const dataCopy = JSON.parse(JSON.stringify(nextData));
      setData(dataCopy);
      setHistoryIndex((prev) => prev + 1);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedElementId && data) {
      setData((draft) => {
        if (draft) {
          draft.elements = draft.elements.filter(
            (el) => el.id !== selectedElementId,
          );
          draft.metadata.updatedAt = new Date().toISOString();
          // History is managed automatically via useEffect
        }
      });
      setSelectedElementId(null);
    }
  };

  const handleSave = async () => {
    if (!data || isSaving) return;

    setIsSaving(true);
    try {
      if (onSave) {
        await onSave(data);
      } else {
        // Default save to location
        await axios.patch(`/api/locations/${locationId}`, {
          floorPlan: data,
        });
      }
      toast.success("نقشه با موفقیت ذخیره شد");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در ذخیره نقشه");
    } finally {
      setIsSaving(false);
    }
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.1, 3));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.1, 0.5));
  };

  const handleFitToScreen = () => {
    if (!data) return;

    // Get container dimensions from the canvas container div
    const container = document.getElementById("floor-plan-canvas-container");
    if (!container) return;

    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    const canvasWidth = data.canvas.width;
    const canvasHeight = data.canvas.height;

    // Calculate scale to fit both width and height
    const scaleX = containerWidth / canvasWidth;
    const scaleY = containerHeight / canvasHeight;
    const newZoom = Math.min(scaleX, scaleY) * 0.9; // 90% to add some padding

    // Center the canvas
    const scaledWidth = canvasWidth * newZoom;
    const scaledHeight = canvasHeight * newZoom;
    const newPan = {
      x: (containerWidth - scaledWidth) / 2,
      y: (containerHeight - scaledHeight) / 2,
    };

    setZoom(newZoom);
    setPan(newPan);
  };

  const handleCreateSection = async () => {
    if (!newSectionData.name.trim()) {
      toast.error("نام بخش الزامی است");
      return;
    }

    try {
      if (!newSectionData.viewType) {
        toast.error("لطفاً نوع دید را انتخاب کنید");
        return;
      }

      const response = await axios.post("/api/sections", {
        name: newSectionData.name.trim(),
        locationId,
        viewType: newSectionData.viewType,
        isActive: newSectionData.isActive,
      });

      toast.success("بخش با موفقیت ایجاد شد");
      setShowCreateSectionDialog(false);
      setNewSectionData({
        name: "",
        viewType: "",
        isActive: true,
      });

      // Refresh sections list
      queryClient.invalidateQueries({
        queryKey: ["admin", "sections", locationId],
      });

      // If parent component has onSectionCreated callback, call it
      // Otherwise, sections will be refreshed via query invalidation
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در ایجاد بخش");
    }
  };

  const selectedElement = data?.elements.find(
    (el) => el.id === selectedElementId,
  );

  if (!data) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400">
        در حال بارگذاری...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-dark-100">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-600/40 bg-slate-800/40">
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium"
          >
            <Undo2 className="w-4 h-4 ml-2" />
            بازگشت
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium"
          >
            <Redo2 className="w-4 h-4 ml-2" />
            تکرار
          </Button>
          <div className="w-px h-7 bg-slate-600/50 mx-1 rounded-full" />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleZoomOut}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50"
          >
            <ZoomOut className="w-4 h-4 ml-2" />
          </Button>
          <span className="text-sm font-medium text-slate-300 min-w-[52px] text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleZoomIn}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50"
          >
            <ZoomIn className="w-4 h-4 ml-2" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleFitToScreen}
            className="rounded-xl border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200 font-medium"
          >
            <Maximize2 className="w-4 h-4 ml-2" />
            مناسب صفحه
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setShowLayersPanel(false);
              setShowElementLibrary(!showElementLibrary);
            }}
            className={`rounded-xl font-medium ${showElementLibrary ? "bg-bronze-500/25 border-bronze-500/50 text-bronze-300 shadow-sm" : "border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200"}`}
          >
            📚 کتابخانه عناصر
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setShowElementLibrary(false);
              setShowLayersPanel(!showLayersPanel);
            }}
            className={`rounded-xl font-medium ${showLayersPanel ? "bg-blue-500/25 border-blue-500/50 text-blue-300 shadow-sm" : "border-slate-600/50 bg-slate-700/40 hover:bg-slate-600/50 text-slate-200"}`}
          >
            لایه‌ها
          </Button>
          {!readOnly && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="rounded-xl font-semibold shadow-md"
            >
              <Save className="w-4 h-4 ml-2" />
              {isSaving ? "در حال ذخیره..." : "ذخیره"}
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden h-full">
        {/* Left Sidebar - Toolbar */}
        {!readOnly && (
          <div className="w-[72px] border-l border-slate-600/40 bg-slate-800/30 shrink-0 overflow-y-auto py-3">
            <FloorPlanToolbar
              activeTool={activeTool}
              onToolChange={setActiveTool}
            />
          </div>
        )}

        {/* Center - Canvas */}
        <div
          className="flex-1 relative overflow-hidden min-w-0 w-full h-full"
          id="floor-plan-canvas-container"
        >
          <FloorPlanCanvas
            data={data}
            setData={setData}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            activeTool={activeTool}
            zoom={zoom}
            pan={pan}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onAddToHistory={addToHistory}
            readOnly={readOnly}
            stageRef={stageRef}
            sections={sections}
            onSectionClick={onSectionClick}
            hideTables={true}
          />
        </div>

        {/* Right Sidebar - Properties & Layers */}
        <div className="w-72 border-r border-slate-600/40 bg-slate-800/25 flex flex-col shrink-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {showLayersPanel ? (
              <FloorPlanLayersPanel
                data={data}
                onUpdate={(updates) => {
                  setData((draft) => {
                    if (draft) {
                      Object.assign(draft, updates);
                      draft.metadata.updatedAt = new Date().toISOString();
                      // History is managed automatically via useEffect
                    }
                  });
                }}
              />
            ) : showElementLibrary ? (
              <FloorPlanElementLibrary
                sections={sections}
                showTables={false}
                data={data}
                locationId={locationId}
                onCreateSection={() => setShowCreateSectionDialog(true)}
                onAddElement={(element) => {
                  setData((draft) => {
                    if (draft) {
                      draft.elements.push(element);
                      draft.metadata.updatedAt = new Date().toISOString();
                      // History is managed automatically via useEffect
                    }
                  });
                }}
              />
            ) : selectedElementId && selectedElement && !readOnly ? (
              <FloorPlanPropertiesPanel
                element={selectedElement}
                data={data}
                sections={sections}
                onUpdate={(updates) => {
                  setData((draft) => {
                    if (draft) {
                      const index = draft.elements.findIndex(
                        (el) => el.id === selectedElementId,
                      );
                      if (index !== -1) {
                        Object.assign(draft.elements[index], updates);
                        draft.metadata.updatedAt = new Date().toISOString();
                        // History is managed automatically via useEffect
                      }
                    }
                  });
                }}
                onDelete={handleDeleteSelected}
                onNavigateToSectionDesigner={(sectionId) => {
                  window.location.href = `/admin/sections/${sectionId}/designer`;
                }}
              />
            ) : (
              <div className="p-6 text-center">
                <p className="text-slate-400 font-medium text-sm mb-1">
                  ویژگی‌های عنصر
                </p>
                <p className="text-slate-500 text-xs">
                  یک عنصر را روی نقشه انتخاب کنید یا از کتابخانه استفاده کنید
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create Section Dialog */}
      <Dialog
        open={showCreateSectionDialog}
        onOpenChange={setShowCreateSectionDialog}
      >
        <DialogContent className="max-w-md rounded-2xl border-slate-600/50 bg-dark-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-100 tracking-tight">
              ایجاد بخش جدید
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label className="text-slate-300 font-medium text-sm">
                نام بخش *
              </Label>
              <Input
                type="text"
                value={newSectionData.name}
                onChange={(e) =>
                  setNewSectionData({ ...newSectionData, name: e.target.value })
                }
                placeholder="مثال: A، B، VIP، تراس"
                className="w-full rounded-xl border-slate-600/60 bg-slate-800/50 text-slate-100 placeholder:text-slate-500 focus:border-bronze-500/50"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300 font-medium text-sm">
                نوع دید *
              </Label>
              <Select
                value={newSectionData.viewType || undefined}
                onValueChange={(value) =>
                  setNewSectionData({
                    ...newSectionData,
                    viewType: value,
                  })
                }
                required
              >
                <SelectTrigger className="rounded-xl bg-slate-800/50 border-slate-600/60 text-slate-100">
                  <SelectValue placeholder="انتخاب نوع دید" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-600/50">
                  <SelectItem value="بدون دید">بدون دید</SelectItem>
                  <SelectItem value="دید تقریبی">دید تقریبی</SelectItem>
                  <SelectItem value="دید کامل">دید کامل</SelectItem>
                  <SelectItem value="دید محدود">دید محدود</SelectItem>
                  <SelectItem value="دید به سن (شمارش در ظرفیت رویداد)">
                    دید به سن (شمارش در ظرفیت رویداد)
                  </SelectItem>
                </SelectContent>
              </Select>
              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newSectionData.isActive}
                  onChange={(e) =>
                    setNewSectionData({
                      ...newSectionData,
                      isActive: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded-md border-slate-600 bg-slate-700/80 text-bronze-500 focus:ring-bronze-500/30"
                />
                <span className="text-sm text-slate-300 font-medium">فعال</span>
              </label>
            </div>
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateSectionDialog(false);
                setNewSectionData({
                  name: "",
                  viewType: "",
                  isActive: true,
                });
              }}
              className="rounded-xl border-slate-600/50"
            >
              انصراف
            </Button>
            <Button
              onClick={handleCreateSection}
              className="rounded-xl font-semibold"
            >
              ایجاد بخش
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
