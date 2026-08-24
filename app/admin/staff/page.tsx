"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { ImageUpload } from "@/components/ui/image-upload"
import { MultiSelect } from "@/components/ui/multi-select"
import { StaffFormFields } from "@/components/admin/staff/StaffFormFields"
import toast from "react-hot-toast"
import { Users, MapPin, Plus, Trash2, Edit2, UserPlus } from "lucide-react"

export default function AdminStaffPage() {
  const queryClient = useQueryClient()
  // Assignment modal state
  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [assignLocationId, setAssignLocationId] = useState<string | undefined>(undefined)
  const [assignStaffId, setAssignStaffId] = useState<string | null>(null)
  const [assignSectionIds, setAssignSectionIds] = useState<string[]>([])
  const [isAssigning, setIsAssigning] = useState(false)
  // Filter state for staff list
  const [filterLocationId, setFilterLocationId] = useState<string | undefined>(undefined)
  const [filterSectionId, setFilterSectionId] = useState<string | undefined>(undefined)
  const [editingStaff, setEditingStaff] = useState<{
    id: string
    name: string | null
    phone: string
    imageUrl?: string | null
    gender?: string | null
    passwordHash?: string | null
    role?: string
  } | null>(null)
  const [editName, setEditName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null)
  const [editGender, setEditGender] = useState<string>("none")
  const [editRole, setEditRole] = useState<string>("staff")
  const [deleteStaff, setDeleteStaff] = useState<{
    id: string
    name: string | null
    phone: string
  } | null>(null)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [passwordStaffId, setPasswordStaffId] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const [addStaffOpen, setAddStaffOpen] = useState(false)
  const [addPhone, setAddPhone] = useState("")
  const [addName, setAddName] = useState("")
  const [addImageUrl, setAddImageUrl] = useState<string | null>(null)
  const [addGender, setAddGender] = useState<string>("none")
  const [addPassword, setAddPassword] = useState("")
  const [addConfirmPassword, setAddConfirmPassword] = useState("")
  const [addRole, setAddRole] = useState<string>("staff")

  const { data: staffData, isLoading: isLoadingStaff } = useQuery({
    queryKey: ["admin", "staff", "staff"],
    queryFn: async () => {
      const response = await axios.get("/api/admin/staff", { params: { role: "staff" } })
      return response.data.staff || []
    },
  })

  const { data: sectionsData, isLoading: isLoadingSections } = useQuery({
    queryKey: ["admin", "sections-all"],
    queryFn: async () => {
      const response = await axios.get("/api/sections?includeInactive=1")
      return response.data.sections || []
    },
  })

  const { data: locationsData, isLoading: isLoadingLocations } = useQuery({
    queryKey: ["admin", "locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations?active=1")
      return response.data.locations || []
    },
  })

  // For assignment, show all sections from all locations (no filtering)
  const filteredSectionsForAssign = sectionsData

  // Filter sections based on filter location (for staff list filter)
  const filteredSectionsForFilter = filterLocationId
    ? sectionsData?.filter((sec: any) => sec.locationId === filterLocationId)
    : sectionsData

  // Filter staff based on location and section filters
  // API returns section.location.id (not section.locationId), so use location?.id
  const filteredStaff = staffData?.filter((s: any) => {
    const assignments = s.staffSectionAssignments || []
    const locId = (a: any) => a.section?.location?.id
    if (filterLocationId && filterSectionId) {
      return assignments.some((a: any) =>
        locId(a) === filterLocationId && a.sectionId === filterSectionId
      )
    } else if (filterLocationId) {
      return assignments.some((a: any) => locId(a) === filterLocationId)
    } else if (filterSectionId) {
      return assignments.some((a: any) => a.sectionId === filterSectionId)
    }
    return true
  }) || []

  const assignMutation = useMutation({
    mutationFn: async ({
      staffId,
      sectionId,
    }: {
      staffId: string
      sectionId: string
    }) => {
      await axios.post("/api/admin/staff/assignments", {
        staffId,
        sectionId,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setAssignStaffId(null)
      setAssignLocationId(undefined)
      setAssignSectionIds([])
      setAssignDialogOpen(false)
      toast.success("سکشن‌ها به کارمند اختصاص داده شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در اختصاص سکشن")
    },
  })

  const unassignMutation = useMutation({
    mutationFn: async ({
      staffId,
      sectionId,
    }: {
      staffId: string
      sectionId: string
    }) => {
      await axios.delete(
        `/api/admin/staff/assignments?staffId=${staffId}&sectionId=${sectionId}`
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      toast.success("اختصاص سکشن حذف شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف اختصاص")
    },
  })

  const createStaffMutation = useMutation({
    mutationFn: async (payload: {
      phone: string
      name: string
      sectionIds: string[]
      imageUrl?: string | null
      gender?: string
      password?: string
      role?: string
    }) => {
      const { data } = await axios.post("/api/admin/staff", {
        ...payload,
        role: payload.role || "staff",
      })
      return data.staff
    },
    onSuccess: (data: any, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setAddStaffOpen(false)
      const newStaffId = data?.id
      setAddPhone("")
      setAddName("")
      setAddImageUrl(null)
      setAddGender("none")
      setAddRole("staff")
      setAddPassword("")
      setAddConfirmPassword("")
      toast.success("کارمند اضافه شد")
      // Open assign dialog for staff or pos (both can have section assignments)
      if (newStaffId && (variables.role === "staff" || variables.role === "pos")) {
        setTimeout(() => {
          openAssignDialog(newStaffId)
        }, 300)
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در افزودن کارمند")
    },
  })

  const updateStaffMutation = useMutation({
    mutationFn: async ({
      id,
      name,
      phone,
      imageUrl,
      gender,
      role,
    }: {
      id: string
      name: string
      phone: string
      imageUrl?: string | null
      gender?: string | null
      role?: string
    }) => {
      await axios.patch(`/api/admin/staff/${id}`, { name, phone, imageUrl, gender, role })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setEditingStaff(null)
      setEditName("")
      setEditPhone("")
      setEditImageUrl(null)
      setEditGender("none")
      toast.success("اطلاعات کارمند به‌روزرسانی شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی")
    },
  })

  const deleteStaffMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/staff/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setDeleteStaff(null)
      toast.success("کارمند از لیست کارکنان حذف شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف")
    },
  })

  const setPasswordMutation = useMutation({
    mutationFn: async ({ id, password }: { id: string; password: string }) => {
      await axios.post(`/api/admin/staff/${id}/password`, { password })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setPasswordDialogOpen(false)
      setPasswordStaffId(null)
      setNewPassword("")
      setConfirmPassword("")
      toast.success("رمز عبور با موفقیت تنظیم شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در تنظیم رمز عبور")
    },
  })

  const deletePasswordMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`/api/admin/staff/${id}/password`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      toast.success("رمز عبور حذف شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در حذف رمز عبور")
    },
  })

  const staff = staffData || []
  const sections = sectionsData || []
  const isLoading = isLoadingStaff || isLoadingSections || isLoadingLocations

  const openEditDialog = (s: any) => {
    setEditingStaff({
      id: s.id,
      name: s.name,
      phone: s.phone,
      imageUrl: s.imageUrl,
      gender: s.gender,
      passwordHash: s.passwordHash,
      role: s.role,
    })
    setEditName(s.name || "")
    setEditPhone(s.phone || "")
    setEditImageUrl(s.imageUrl || null)
    setEditGender(s.gender || "none")
    setEditRole(s.role || "staff")
  }

  const handleSetPassword = () => {
    if (!passwordStaffId || !newPassword) {
      toast.error("رمز عبور را وارد کنید")
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error("رمز عبور و تکرار آن یکسان نیستند")
      return
    }
    if (newPassword.length < 6) {
      toast.error("رمز عبور باید حداقل 6 کاراکتر باشد")
      return
    }
    setPasswordMutation.mutate({ id: passwordStaffId, password: newPassword })
  }

  const handleDeletePassword = (id: string) => {
    if (confirm("آیا مطمئن هستید که می‌خواهید رمز عبور این کارمند را حذف کنید؟")) {
      deletePasswordMutation.mutate(id)
    }
  }

  const handleSaveEdit = () => {
    if (!editingStaff) return
    const phone = editPhone.trim().replace(/\s/g, "")
    if (!phone) {
      toast.error("شماره موبایل را وارد کنید")
      return
    }
    updateStaffMutation.mutate({
      id: editingStaff.id,
      name: editName,
      phone: phone,
      imageUrl: editImageUrl,
      gender: editGender === "none" ? null : editGender || null,
      role: editRole,
    })
  }

  const handleAddStaff = () => {
    const phone = addPhone.trim().replace(/\s/g, "")
    if (!phone) {
      toast.error("شماره موبایل را وارد کنید")
      return
    }
    
    // Validate password if provided
    if (addPassword) {
      if (addPassword.length < 6) {
        toast.error("رمز عبور باید حداقل 6 کاراکتر باشد")
        return
      }
      if (addPassword !== addConfirmPassword) {
        toast.error("رمز عبور و تکرار آن یکسان نیستند")
        return
      }
    }
    
    createStaffMutation.mutate({
      phone,
      name: addName.trim() || undefined,
      sectionIds: [],
      imageUrl: addImageUrl || undefined,
      gender: addGender === "none" ? undefined : (addGender as string),
      password: addPassword || undefined,
      role: addRole,
    })
  }



  const handleConfirmDelete = () => {
    if (!deleteStaff) return
    deleteStaffMutation.mutate(deleteStaff.id)
  }

  const handleAssign = async () => {
    if (!assignStaffId) {
      toast.error("کارمند را انتخاب کنید")
      return
    }
    if (!assignLocationId) {
      toast.error("مکان را انتخاب کنید")
      return
    }
    
    setIsAssigning(true)
    try {
      // Only diff against assignments in the selected location so other locations stay intact
      const staff = staffData?.find((s: any) => s.id === assignStaffId)
      const currentInLocation = (staff?.staffSectionAssignments || [])
        .filter((a: any) => {
          const sec = sectionsData?.find((s: any) => s.id === a.sectionId)
          return sec?.locationId === assignLocationId
        })
        .map((a: any) => a.sectionId as string)
      
      const sectionsToAdd = assignSectionIds.filter(
        (id: string) => !currentInLocation.includes(id)
      )
      
      const sectionsToRemove = currentInLocation.filter(
        (id: string) => !assignSectionIds.includes(id)
      )
      
      // Add new assignments
      for (const sectionId of sectionsToAdd) {
        await axios.post("/api/admin/staff/assignments", {
          staffId: assignStaffId,
          sectionId,
        })
      }
      
      // Remove old assignments
      for (const sectionId of sectionsToRemove) {
        await axios.delete(
          `/api/admin/staff/assignments?staffId=${assignStaffId}&sectionId=${sectionId}`
        )
      }
      
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setAssignStaffId(null)
      setAssignLocationId(undefined)
      setAssignSectionIds([])
      setAssignDialogOpen(false)
      
      const addedCount = sectionsToAdd.length
      const removedCount = sectionsToRemove.length
      if (addedCount > 0 && removedCount > 0) {
        toast.success(`${addedCount} سکشن اضافه شد و ${removedCount} سکشن حذف شد`)
      } else if (addedCount > 0) {
        toast.success(`${addedCount} سکشن به کارمند اختصاص داده شد`)
      } else if (removedCount > 0) {
        toast.success(`${removedCount} سکشن از کارمند حذف شد`)
      } else {
        toast.success("تغییری ایجاد نشد")
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در به‌روزرسانی اختصاص سکشن‌ها")
    } finally {
      setIsAssigning(false)
    }
  }

  // First select location, then sections for that location load; clear section selection when location changes
  const handleAssignLocationChange = (locationId: string | undefined) => {
    setAssignLocationId(locationId)
    if (!locationId) {
      setAssignSectionIds([])
      return
    }
    // When staff is selected, pre-fill section IDs that belong to this location
    if (assignStaffId && staffData) {
      const staff = staffData.find((s: any) => s.id === assignStaffId)
      const inThisLocation = (staff?.staffSectionAssignments || [])
        .filter((a: any) => {
          const sec = sectionsData?.find((s: any) => s.id === a.sectionId)
          return sec?.locationId === locationId
        })
        .map((a: any) => a.sectionId)
      setAssignSectionIds(inThisLocation)
    } else {
      setAssignSectionIds([])
    }
  }

  // Reset section when filter location changes
  const handleFilterLocationChange = (locationId: string | undefined) => {
    setFilterLocationId(locationId)
    setFilterSectionId(undefined) // Reset section filter when location changes
  }

  // Helper function to populate assignments for a staff member (location must be selected separately to see sections)
  const populateStaffAssignments = (staffId: string | null) => {
    if (!staffId || !staffData) {
      setAssignLocationId(undefined)
      setAssignSectionIds([])
      return
    }
    // Don't pre-select location or sections; user selects location first, then sections for that location load
    setAssignLocationId(undefined)
    setAssignSectionIds([])
  }

  // Open assign dialog with optional staff ID pre-filled
  const openAssignDialog = (staffId?: string) => {
    const id = staffId || null
    setAssignStaffId(id)
    populateStaffAssignments(id)
    setAssignDialogOpen(true)
  }

  // Handle staff selection change in the dialog
  const handleAssignStaffChange = (staffId: string) => {
    setAssignStaffId(staffId)
    populateStaffAssignments(staffId)
  }

  // Get section options for multi-select with location info
  const sectionOptionsForAssign = filteredSectionsForAssign?.map((sec: any) => {
    const locationName = sec.location?.name || ""
    return {
      value: sec.id,
      label: locationName ? `${locationName} - ${sec.name}` : sec.name,
    }
  }) || []
  
  // Sections for assign: only show after location is selected (sections of that location)
  const displaySectionsForAssign = assignLocationId
    ? sectionOptionsForAssign.filter((opt: any) => {
        const section = sectionsData?.find((sec: any) => sec.id === opt.value)
        return section?.locationId === assignLocationId
      })
    : []

  const uploadImage = async (file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    const response = await axios.post("/api/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    return response.data.url
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="h1-persian text-gradient-bronze mb-2">مدیریت کارکنان</h1>
        <Button
          className="gap-2"
          onClick={() => setAddStaffOpen(true)}
        >
          <UserPlus className="h-4 w-4" />
          افزودن کارمند
        </Button>
      </div>

      {/* Filters for staff list */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            فیلتر کارکنان
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[180px]">
              <label className="mb-2 block text-sm font-medium text-slate-300">
                مکان
              </label>
              <Select
                value={filterLocationId ?? "all"}
                onValueChange={(value) => handleFilterLocationChange(value === "all" ? undefined : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="همه مکان‌ها" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه مکان‌ها</SelectItem>
                  {locationsData?.map((loc: any) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[220px]">
              <label className="mb-2 block text-sm font-medium text-slate-300">
                سکشن
              </label>
              <Select
                value={filterSectionId ?? "all"}
                onValueChange={(value) => setFilterSectionId(value === "all" ? undefined : value)}
                disabled={!filterLocationId}
              >
                <SelectTrigger>
                  <SelectValue placeholder={filterLocationId ? "همه سکشن‌ها" : "ابتدا مکان را انتخاب کنید"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه سکشن‌ها</SelectItem>
                  {filteredSectionsForFilter?.map((sec: any) => (
                    <SelectItem key={sec.id} value={sec.id}>
                      {sec.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setFilterLocationId(undefined)
                setFilterSectionId(undefined)
              }}
            >
              پاک کردن فیلترها
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>لیست کارکنان ({filteredStaff.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredStaff.length === 0 ? (
            <p className="py-8 text-center text-slate-400">
              هیچ کارمندی ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredStaff.map((s: any) => (
                <Card key={s.id} variant="outlined" className="border-slate-700">
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-slate-600 bg-slate-700">
                          {s.imageUrl ? (
                            <img
                              src={s.imageUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <Users className="h-6 w-6" />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-100 flex flex-wrap items-center gap-2">
                            <span>{s.name || "—"}</span>
                            {s.role === "staff" && (
                              <Badge variant="slate" style="subtle" className="text-xs">کارمند سالن (Staff)</Badge>
                            )}
                            {s.role === "pos" && (
                              <Badge variant="blue" style="subtle" className="text-xs">صندوق (POS)</Badge>
                            )}
                            {s.role === "kitchen" && (
                              <Badge variant="secondary" className="text-xs">آشپزخانه</Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-400">{s.phone}</p>
                          {s.gender && (
                            <p className="text-xs text-slate-500">
                              {s.gender === "male" && "مرد"}
                              {s.gender === "female" && "زن"}
                              {s.gender && s.gender !== "male" && s.gender !== "female" && s.gender}
                            </p>
                          )}
                          {s.passwordHash && (
                            <Badge variant="success" style="subtle" size="sm" className="mt-1">
                              رمز عبور تنظیم شده
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="gap-1"
                          onClick={() => openEditDialog(s)}
                        >
                          <Edit2 className="h-4 w-4" />
                          ویرایش
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          className="gap-1"
                          onClick={() =>
                            setDeleteStaff({
                              id: s.id,
                              name: s.name,
                              phone: s.phone,
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                          حذف
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700 pt-3">
                        {s.staffSectionAssignments?.length
                          ? s.staffSectionAssignments.map((a: any) => (
                              <Badge
                                key={a.id}
                                variant="blue"
                                style="subtle"
                                className="gap-1"
                              >
                                <MapPin className="h-3 w-3" />
                                {a.section?.location?.name} – {a.section?.name}
                                <button
                                  type="button"
                                  onClick={() =>
                                    unassignMutation.mutate({
                                      staffId: s.id,
                                      sectionId: a.sectionId,
                                    })
                                  }
                                  disabled={unassignMutation.isPending}
                                  className="mr-1 rounded hover:bg-slate-600/50 p-0.5"
                                  title="حذف اختصاص"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))
                          : (
                              <span className="text-sm text-slate-500">
                                بدون سکشن اختصاص‌یافته
                              </span>
                            )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit staff dialog */}
      <Dialog
        open={!!editingStaff}
        onOpenChange={(open) => !open && setEditingStaff(null)}
      >
        <DialogContent className="admin-panel max-w-md max-h-[90vh] overflow-y-auto" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>ویرایش کارمند</DialogTitle>
          </DialogHeader>
          {editingStaff && (
            <StaffFormFields
              phone={editPhone}
              name={editName}
              gender={editGender}
              imageUrl={editImageUrl}
              role={editRole}
              onPhoneChange={setEditPhone}
              onNameChange={setEditName}
              onGenderChange={setEditGender}
              onImageUrlChange={setEditImageUrl}
              onRoleChange={setEditRole}
              onImageUpload={uploadImage}
              isEditMode={true}
              showPasswordSection={true}
              hasPassword={!!editingStaff.passwordHash}
              onPasswordClick={() => {
                setPasswordStaffId(editingStaff.id)
                setPasswordDialogOpen(true)
              }}
              onDeletePassword={() => handleDeletePassword(editingStaff.id)}
              onAssignSectionsClick={() => {
                openAssignDialog(editingStaff.id)
                setEditingStaff(null)
              }}
              isDeletingPassword={deletePasswordMutation.isPending}
            />
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingStaff(null)}
            >
              انصراف
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateStaffMutation.isPending}
            >
              ذخیره
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password dialog */}
      <Dialog
        open={passwordDialogOpen}
        onOpenChange={(open) => {
          setPasswordDialogOpen(open)
          if (!open) {
            setPasswordStaffId(null)
            setNewPassword("")
            setConfirmPassword("")
          }
        }}
      >
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>تنظیم رمز عبور</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="new-password">رمز عبور جدید</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="حداقل 6 کاراکتر"
                className="mt-2"
                dir="ltr"
              />
            </div>
            <div>
              <Label htmlFor="confirm-password">تکرار رمز عبور</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="رمز عبور را دوباره وارد کنید"
                className="mt-2"
                dir="ltr"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setPasswordDialogOpen(false)
                setNewPassword("")
                setConfirmPassword("")
              }}
            >
              انصراف
            </Button>
            <Button
              onClick={handleSetPassword}
              disabled={setPasswordMutation.isPending || !newPassword || newPassword !== confirmPassword}
            >
              ذخیره
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog
        open={!!deleteStaff}
        onOpenChange={(open) => !open && setDeleteStaff(null)}
      >
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>حذف از لیست کارکنان</DialogTitle>
          </DialogHeader>
          {deleteStaff && (
            <p className="text-slate-300">
              آیا مطمئن هستید؟ کاربر{" "}
              <strong>{deleteStaff.name || deleteStaff.phone}</strong> از لیست
              کارکنان حذف و به مشتری تغییر نقش می‌دهد. اختصاص سکشن‌ها نیز حذف
              می‌شود.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteStaff(null)}>
              انصراف
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={deleteStaffMutation.isPending}
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add staff dialog */}
      <Dialog open={addStaffOpen} onOpenChange={setAddStaffOpen}>
        <DialogContent className="admin-panel max-w-lg max-h-[90vh] overflow-y-auto" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>افزودن کارمند</DialogTitle>
          </DialogHeader>
          <StaffFormFields
            phone={addPhone}
            name={addName}
            gender={addGender}
            imageUrl={addImageUrl}
            role={addRole}
            onPhoneChange={setAddPhone}
            onNameChange={setAddName}
            onGenderChange={setAddGender}
            onImageUrlChange={setAddImageUrl}
            onRoleChange={setAddRole}
            onImageUpload={uploadImage}
            isEditMode={false}
            showPasswordSection={true}
            password={addPassword}
            confirmPassword={addConfirmPassword}
            onPasswordChange={setAddPassword}
            onConfirmPasswordChange={setAddConfirmPassword}
            onAssignSectionsClick={() => {}}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddStaffOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={handleAddStaff}
              disabled={createStaffMutation.isPending || !addPhone.trim()}
              className="gap-2"
            >
              {createStaffMutation.isPending ? "در حال ثبت…" : "ثبت کارمند"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Section Dialog: first select location, then sections for that location load */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>اختصاص سکشن به کارمند</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">کارمند</Label>
              <Select
                value={assignStaffId || ""}
                onValueChange={handleAssignStaffChange}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="انتخاب کارمند" />
                </SelectTrigger>
                <SelectContent>
                  {staffData?.filter((s: any) => s.role === "staff" || s.role === "pos").map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name || s.phone}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300">مکان</Label>
              <Select
                value={assignLocationId || ""}
                onValueChange={(value) => handleAssignLocationChange(value === "" ? undefined : value)}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="ابتدا مکان را انتخاب کنید" />
                </SelectTrigger>
                <SelectContent>
                  {locationsData?.map((loc: any) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500 mt-1">
                پس از انتخاب مکان، سکشن‌های همان مکان نمایش داده می‌شوند
              </p>
            </div>
            <div>
              <Label className="text-slate-300">سکشن‌ها</Label>
              <MultiSelect
                options={displaySectionsForAssign}
                value={assignSectionIds}
                onChange={setAssignSectionIds}
                placeholder={assignLocationId ? "انتخاب سکشن‌ها" : "ابتدا مکان را انتخاب کنید"}
                className="mt-2"
                maxDisplay={3}
                searchable={true}
                disabled={!assignLocationId}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAssignDialogOpen(false)
                setAssignStaffId(null)
                setAssignLocationId(undefined)
                setAssignSectionIds([])
              }}
            >
              انصراف
            </Button>
            <Button
              onClick={handleAssign}
              disabled={isAssigning || !assignStaffId || !assignLocationId}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              {isAssigning 
                ? "در حال ذخیره..." 
                : assignSectionIds.length > 0 
                  ? `ذخیره (${assignSectionIds.length} سکشن)` 
                  : "ذخیره (حذف همه اختصاص‌ها)"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
