"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { FloorPlanViewer } from "@/components/reservation/FloorPlanViewer";
import toast from "react-hot-toast";
import {
  Plus,
  Trash2,
  Edit2,
  MapPin,
  Building2,
  Layout,
  Calendar,
  Clock,
  X,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { PersianDatePicker } from "@/components/ui/persian-date-picker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";
import { generateLocationTimeSlots } from "@/lib/time-slots/generator";

export default function AdminSectionsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string>("");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );
  const [showClosuresModal, setShowClosuresModal] = useState(false);
  const [closureFormData, setClosureFormData] = useState({
    date: null as Date | null,
    sans: null as string | null,
    reason: "",
  });
  const [editingClosureId, setEditingClosureId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    locationId: "",
    description: "",
    viewType: "",
    isActive: true,
  });

  const { data: locations = [], isLoading: isLoadingLocations } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations");
      return response.data.locations || [];
    },
  });

  const { data: sections = [] } = useQuery({
    queryKey: ["admin", "sections", selectedLocationId],
    queryFn: async () => {
      if (!selectedLocationId) return [];
      const response = await axios.get(
        `/api/sections?locationId=${selectedLocationId}`,
      );
      return response.data.sections || [];
    },
    enabled: !!selectedLocationId,
  });

  // Fetch upcoming closures for all sections in the location
  const { data: allClosures = [] } = useQuery({
    queryKey: [
      "admin",
      "all-section-closures",
      selectedLocationId,
      sections.length,
    ],
    queryFn: async () => {
      if (!selectedLocationId || sections.length === 0) return [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Fetch closures for all sections
      const closurePromises = sections.map((section: any) =>
        axios.get(`/api/sections/${section.id}/closures`).then((res) => ({
          sectionId: section.id,
          closures: res.data.closures || [],
        })),
      );

      const results = await Promise.all(closurePromises);
      const allClosuresData: Array<{
        sectionId: string;
        closures: Array<{
          id: string;
          date: string;
          sans: string | null;
          reason: string | null;
        }>;
      }> = results;

      // Filter and flatten closures (only upcoming ones)
      const upcomingClosures: Array<{
        sectionId: string;
        id: string;
        date: Date;
        sans: string | null;
        reason: string | null;
      }> = [];

      allClosuresData.forEach(({ sectionId, closures }) => {
        closures.forEach((closure) => {
          const closureDate = new Date(closure.date);
          closureDate.setHours(0, 0, 0, 0);
          if (closureDate >= today) {
            upcomingClosures.push({
              sectionId,
              id: closure.id,
              date: closureDate,
              sans: closure.sans,
              reason: closure.reason,
            });
          }
        });
      });

      return upcomingClosures.sort(
        (a, b) => a.date.getTime() - b.date.getTime(),
      );
    },
    enabled: !!selectedLocationId && sections.length > 0,
  });

  // Calculate statistics per section
  const sectionClosureStats = React.useMemo(() => {
    const stats: Record<
      string,
      {
        total: number;
        nextClosure: Date | null;
        fullDayClosures: number;
        timeSlotClosures: number;
      }
    > = {};

    sections.forEach((section: any) => {
      const sectionClosures = allClosures.filter(
        (c: any) => c.sectionId === section.id,
      );

      const fullDayClosures = sectionClosures.filter(
        (c: any) => !c.sans,
      ).length;
      const timeSlotClosures = sectionClosures.filter(
        (c: any) => c.sans,
      ).length;
      const nextClosure =
        sectionClosures.length > 0 ? sectionClosures[0].date : null;

      stats[section.id] = {
        total: sectionClosures.length,
        nextClosure,
        fullDayClosures,
        timeSlotClosures,
      };
    });

    return stats;
  }, [sections, allClosures]);

  const selectedLocation = locations.find(
    (loc: any) => loc.id === selectedLocationId,
  );

  const { data: closures = [] } = useQuery({
    queryKey: ["admin", "section-closures", selectedSectionId],
    queryFn: async () => {
      if (!selectedSectionId) return [];
      const response = await axios.get(
        `/api/sections/${selectedSectionId}/closures`,
      );
      return response.data.closures || [];
    },
    enabled: !!selectedSectionId && showClosuresModal,
  });

  // Get selected section to find its location
  const selectedSection = sections.find(
    (sec: any) => sec.id === selectedSectionId,
  );
  const sectionLocation = locations.find(
    (loc: any) => loc.id === selectedSection?.locationId,
  );

  // Generate time slots based on location opening hours and selected date
  const availableTimeSlots = React.useMemo(() => {
    if (!sectionLocation?.openingHours || !closureFormData.date) {
      return [];
    }
    return generateLocationTimeSlots(
      sectionLocation.openingHours as any,
      sectionLocation.slotInterval || 60,
      closureFormData.date,
    );
  }, [sectionLocation, closureFormData.date]);

  useEffect(() => {
    if (locations.length > 0 && !selectedLocationId) {
      setSelectedLocationId(locations[0].id);
      setFormData((prev) => ({ ...prev, locationId: locations[0].id }));
    }
  }, [locations, selectedLocationId]);

  const handleOpenClosures = (sectionId: string) => {
    setSelectedSectionId(sectionId);
    setShowClosuresModal(true);
    setEditingClosureId(null);
    setClosureFormData({ date: null, sans: null, reason: "" });
  };

  const createClosureMutation = useMutation({
    mutationFn: async (data: typeof closureFormData) => {
      if (!selectedSectionId) throw new Error("بخش انتخاب نشده است");
      const response = await axios.post(
        `/api/sections/${selectedSectionId}/closures`,
        {
          date: data.date!.toISOString(),
          sans: data.sans || null,
          reason: data.reason || null,
        },
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "section-closures"],
      });
      queryClient.invalidateQueries({
        queryKey: ["admin", "all-section-closures"],
      });
      toast.success("بستن بخش با موفقیت ثبت شد");
      setClosureFormData({ date: null, sans: null, reason: "" });
      setEditingClosureId(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ثبت بستن بخش");
    },
  });

  const deleteClosureMutation = useMutation({
    mutationFn: async (closureId: string) => {
      if (!selectedSectionId) throw new Error("بخش انتخاب نشده است");
      const response = await axios.delete(
        `/api/sections/${selectedSectionId}/closures/${closureId}`,
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "section-closures"],
      });
      queryClient.invalidateQueries({
        queryKey: ["admin", "all-section-closures"],
      });
      toast.success("بستن بخش با موفقیت حذف شد");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف بستن بخش");
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await axios.post("/api/sections", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sections"] });
      toast.success("بخش ایجاد شد");
      setShowForm(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ایجاد بخش");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await axios.patch(`/api/sections/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sections"] });
      toast.success("بخش به‌روزرسانی شد");
      setShowForm(false);
      setEditingId(null);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی بخش");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await axios.delete(`/api/sections/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sections"] });
      toast.success("بخش حذف شد");
    },
    onError: () => {
      toast.error("خطا در حذف بخش");
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      locationId: selectedLocationId,
      description: "",
      viewType: "",
      isActive: true,
    });
  };

  const handleEdit = (section: any) => {
    setEditingId(section.id);
    // Ensure viewType matches exactly one of the SelectItem values
    const validViewTypes = [
      "بدون دید",
      "دید تقریبی",
      "دید کامل",
      "دید محدود",
      "دید به سن (شمارش در ظرفیت رویداد)",
    ];
    const trimmedViewType = section.viewType ? section.viewType.trim() : "";
    const matchedViewType =
      validViewTypes.find((vt) => vt === trimmedViewType) || "";

    setFormData({
      name: section.name,
      locationId: section.locationId,
      description: section.description || "",
      viewType: matchedViewType,
      isActive: section.isActive,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.viewType) {
      toast.error("لطفاً نوع دید را انتخاب کنید");
      return;
    }
    const submitData = {
      ...formData,
    };
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  if (isLoadingLocations) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری مکان‌ها...</div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="h1-persian text-gradient-bronze mb-2 flex items-center gap-3">
          <MapPin className="w-10 h-10 text-bronze-400" />
          مدیریت بخش‌ها
        </h1>
        <p className="text-slate-400">ایجاد و مدیریت بخش‌های مکان‌های مختلف</p>
      </div>

      {/* Location Selector */}
      <Card className="glass-premium border-2 border-slate-700/50 mb-6">
        <CardContent className="pt-6">
          <div className="space-y-2">
            <Label className="text-slate-300">انتخاب مکان</Label>
            <Select
              value={selectedLocationId}
              onValueChange={(value) => {
                setSelectedLocationId(value);
                setFormData((prev) => ({ ...prev, locationId: value }));
                setShowForm(false);
                setEditingId(null);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="انتخاب مکان" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc: any) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Sidebar - Sections List */}
        <div className="lg:col-span-1 space-y-4">
          <Card className="glass-premium border-2 border-slate-700/50">
            <CardHeader className="border-b border-slate-700/50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl text-slate-100">بخش‌ها</CardTitle>
                {selectedLocationId && (
                  <Button
                    onClick={() => {
                      setShowForm(true);
                      setEditingId(null);
                      resetForm();
                    }}
                    size="sm"
                    className="bg-gradient-to-br from-bronze-500 to-bronze-600 hover:from-bronze-400 hover:to-bronze-500 text-white shadow-bronze-glow"
                  >
                    <Plus className="w-4 h-4 ml-2" />
                    افزودن
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {showForm && selectedLocationId && (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-4 mb-4 p-4 bg-slate-800/50 rounded-lg"
                >
                  <div className="space-y-2">
                    <Label className="text-slate-300">نام بخش *</Label>
                    <Input
                      type="text"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          name: e.target.value,
                        })
                      }
                      placeholder="مثال: A، B، VIP، تراس"
                      required
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">نوع دید *</Label>
                    <Select
                      key={editingId || "new"}
                      value={formData.viewType || undefined}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          viewType: value,
                        })
                      }
                      required
                    >
                      <SelectTrigger className="bg-dark-200 border-slate-700">
                        <SelectValue placeholder="انتخاب نوع دید" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="بدون دید">بدون دید</SelectItem>
                        <SelectItem value="دید تقریبی">دید تقریبی</SelectItem>
                        <SelectItem value="دید کامل">دید کامل</SelectItem>
                        <SelectItem value="دید محدود">دید محدود</SelectItem>
                        <SelectItem value="دید به سن (شمارش در ظرفیت رویداد)">
                          دید به سن (شمارش در ظرفیت رویداد)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500">
                      "دید کامل" و "دید به سن" در ظرفیت رویداد شمارش می‌شوند
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">توضیحات</Label>
                    <Textarea
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      placeholder="توضیحات اختیاری درباره این بخش..."
                      rows={3}
                      className="w-full bg-dark-200 border-slate-700 resize-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setShowForm(false);
                        setEditingId(null);
                      }}
                      className="flex-1"
                    >
                      انصراف
                    </Button>
                    <Button
                      type="submit"
                      disabled={
                        createMutation.isPending || updateMutation.isPending
                      }
                      className="flex-1 bg-gradient-to-br from-bronze-500 to-bronze-600 hover:from-bronze-400 hover:to-bronze-500 text-white shadow-bronze-glow"
                    >
                      {editingId ? "به‌روزرسانی" : "ایجاد"}
                    </Button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {sections.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    بخشی یافت نشد
                  </div>
                ) : (
                  sections.map((section: any) => (
                    <div
                      key={section.id}
                      className="p-4 rounded-xl border-2 border-slate-700 bg-slate-800/50"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-semibold text-slate-100 mb-1">
                            بخش {section.name}
                          </h3>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="slate" className="text-xs">
                              پایه: {section.calculatedCapacity || 0} نفر
                            </Badge>
                            <Badge
                              variant="bronze"
                              style="outline"
                              className="text-xs border-bronze-500/50 text-bronze-300"
                            >
                              حداکثر:{" "}
                              {section.calculatedMaxCapacity ||
                                section.calculatedCapacity ||
                                0}{" "}
                              نفر
                            </Badge>
                            <Badge variant="slate" className="text-xs">
                              ({section.tableCount || 0} میز)
                            </Badge>
                            {section.viewType && (
                              <Badge
                                variant="bronze"
                                style="outline"
                                className="text-xs border-bronze-500/50 text-bronze-300"
                              >
                                {section.viewType}
                              </Badge>
                            )}
                          </div>
                          {/* Upcoming Closures Statistics */}
                          {sectionClosureStats[section.id]?.total > 0 && (
                            <div className="mt-3 pt-3 border-t border-slate-700/50">
                              <div className="flex items-center gap-2 text-xs text-slate-400">
                                <Calendar className="w-3.5 h-3.5 text-bronze-400" />
                                <span className="font-medium text-slate-300">
                                  بستن‌های پیش‌رو:
                                </span>
                                <Badge
                                  variant="bronze"
                                  className="text-xs px-1.5 py-0.5"
                                >
                                  {sectionClosureStats[section.id].total} مورد
                                </Badge>
                              </div>
                              <div className="mt-1.5 space-y-1 text-xs text-slate-400">
                                {sectionClosureStats[section.id]
                                  .fullDayClosures > 0 && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-400"></span>
                                    <span>
                                      {
                                        sectionClosureStats[section.id]
                                          .fullDayClosures
                                      }{" "}
                                      روز کامل
                                    </span>
                                  </div>
                                )}
                                {sectionClosureStats[section.id]
                                  .timeSlotClosures > 0 && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                                    <span>
                                      {
                                        sectionClosureStats[section.id]
                                          .timeSlotClosures
                                      }{" "}
                                      سانس خاص
                                    </span>
                                  </div>
                                )}
                                {sectionClosureStats[section.id]
                                  .nextClosure && (
                                  <div className="flex items-center gap-1.5 mt-1.5 pt-1.5 border-t border-slate-700/30">
                                    <Clock className="w-3 h-3 text-bronze-400" />
                                    <span className="text-bronze-300">
                                      بعدی:{" "}
                                      {format(
                                        sectionClosureStats[section.id]
                                          .nextClosure!,
                                        "d MMMM yyyy",
                                        { locale: faIR },
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col gap-1">
                          <Link href={`/admin/sections/${section.id}/designer`}>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="طراحی نقشه"
                            >
                              <Layout className="w-4 h-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenClosures(section.id)}
                            title="مدیریت بستن بخش"
                          >
                            <Calendar className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(section)}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (
                                confirm("آیا از حذف این بخش اطمینان دارید؟")
                              ) {
                                deleteMutation.mutate(section.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Side - Floor Plan Preview */}
        <div className="lg:col-span-2">
          {selectedLocation?.floorPlan ? (
            <Card className="glass-premium border-2 border-slate-700/50 min-h-[600px] h-[calc(100vh-280px)] flex flex-col">
              <CardHeader className="border-b border-slate-700/50 flex-shrink-0">
                <CardTitle className="text-xl text-slate-100 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-bronze-400" />
                  پیش‌نمایش نقشه کف - {selectedLocation?.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="flex-1 min-h-[500px] w-full">
                  <FloorPlanViewer
                    data={selectedLocation.floorPlan}
                    availableSections={sections
                      .filter((s: any) => s.isActive)
                      .map((s: any) => s.id)}
                    sections={sections.map((s: any) => ({
                      id: s.id,
                      name: s.name,
                    }))}
                    className="w-full h-full"
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="glass-premium border-2 border-slate-700/50 min-h-[600px] h-[calc(100vh-280px)] flex items-center justify-center">
              <div className="text-center text-slate-400">
                <Building2 className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p>نقشه کف برای این مکان تعریف نشده است</p>
                <p className="text-sm mt-2">
                  برای طراحی نقشه کف به صفحه مدیریت مکان‌ها بروید
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Closures Management Dialog */}
      <Dialog open={showClosuresModal} onOpenChange={setShowClosuresModal}>
        <DialogContent
          className="admin-panel max-w-2xl"
          data-admin-panel="true"
        >
          <DialogHeader>
            <DialogTitle className="h2-persian text-gradient-bronze">
              مدیریت بستن بخش
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Add Closure Form */}
            <Card variant="outlined" className="border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-lg text-slate-200">
                  افزودن بستن بخش
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">تاریخ *</Label>
                  <PersianDatePicker
                    value={closureFormData.date}
                    onChange={(date) =>
                      setClosureFormData({ ...closureFormData, date })
                    }
                    placeholder="انتخاب تاریخ"
                    className="w-full"
                    minDate={new Date()}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-slate-300">
                    سانس (اختیاری - برای بستن کل روز خالی بگذارید)
                  </Label>
                  <Select
                    value={closureFormData.sans || undefined}
                    onValueChange={(value) =>
                      setClosureFormData({
                        ...closureFormData,
                        sans: value === "all" ? null : value,
                      })
                    }
                  >
                    <SelectTrigger className="bg-dark-200 border-slate-700">
                      <SelectValue placeholder="همه سانس‌ها (بستن کل روز)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        همه سانس‌ها (بستن کل روز)
                      </SelectItem>
                      {availableTimeSlots.length > 0 ? (
                        availableTimeSlots.map((time) => (
                          <SelectItem key={time} value={time}>
                            {time}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="no-slots" disabled>
                          {closureFormData.date
                            ? "سانسی برای این تاریخ تعریف نشده است"
                            : "ابتدا تاریخ را انتخاب کنید"}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-slate-300">دلیل (اختیاری)</Label>
                  <Textarea
                    value={closureFormData.reason}
                    onChange={(e) =>
                      setClosureFormData({
                        ...closureFormData,
                        reason: e.target.value,
                      })
                    }
                    placeholder="مثال: تعمیرات، رویداد خصوصی و..."
                    className="bg-dark-200 border-slate-700"
                    rows={3}
                  />
                </div>

                <Button
                  onClick={() => {
                    if (!closureFormData.date) {
                      toast.error("لطفا تاریخ را انتخاب کنید");
                      return;
                    }
                    createClosureMutation.mutate(closureFormData);
                  }}
                  disabled={
                    !closureFormData.date || createClosureMutation.isPending
                  }
                  isLoading={createClosureMutation.isPending}
                  className="w-full"
                >
                  افزودن بستن بخش
                </Button>
              </CardContent>
            </Card>

            {/* Closures List */}
            <div className="space-y-3">
              <h3 className="h4-persian text-slate-200">لیست بستن‌های بخش</h3>
              {closures.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  بستنی ثبت نشده است
                </div>
              ) : (
                <div className="space-y-2">
                  {closures.map((closure: any) => (
                    <Card
                      key={closure.id}
                      variant="outlined"
                      className="border-slate-700/50 bg-dark-200/50"
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge
                                variant="bronze"
                                style="outline"
                                className="text-xs"
                              >
                                <Calendar className="w-3 h-3 ml-1" />
                                {format(new Date(closure.date), "d MMMM yyyy", {
                                  locale: faIR,
                                })}
                              </Badge>
                              {closure.sans ? (
                                <Badge variant="blue" style="subtle" size="sm">
                                  <Clock className="w-3 h-3 ml-1" />
                                  سانس: {closure.sans}
                                </Badge>
                              ) : (
                                <Badge variant="error" style="subtle" size="sm">
                                  کل روز بسته
                                </Badge>
                              )}
                            </div>
                            {closure.reason && (
                              <p className="text-sm text-slate-400">
                                {closure.reason}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (
                                confirm(
                                  "آیا از حذف این بستن بخش اطمینان دارید؟",
                                )
                              ) {
                                deleteClosureMutation.mutate(closure.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-error-500" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowClosuresModal(false);
                setSelectedSectionId(null);
                setClosureFormData({ date: null, sans: null, reason: "" });
              }}
              className="w-full"
            >
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
