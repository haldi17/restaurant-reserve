"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import Link from "next/link"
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
import { CreditCard, Users, MapPin, Plus, Trash2, Edit2, UserPlus } from "lucide-react"

export default function AdminPOSPage() {
  const queryClient = useQueryClient()
  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [assignLocationId, setAssignLocationId] = useState<string | undefined>(undefined)
  const [assignStaffId, setAssignStaffId] = useState<string | null>(null)
  const [assignSectionIds, setAssignSectionIds] = useState<string[]>([])
  const [isAssigning, setIsAssigning] = useState(false)

  const [assignLocationDialogOpen, setAssignLocationDialogOpen] = useState(false)
  const [assignStaffIdLocation, setAssignStaffIdLocation] = useState<string | null>(null)
  const [assignLocationIds, setAssignLocationIds] = useState<string[]>([])
  const [isAssigningLocation, setIsAssigningLocation] = useState(false)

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
  const [editRole, setEditRole] = useState<string>("pos")
  const [deleteStaff, setDeleteStaff] = useState<{ id: string; name: string | null; phone: string } | null>(null)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [passwordStaffId, setPasswordStaffId] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const [addStaffOpen, setAddStaffOpen] = useState(false)
  const [addPhone, setAddPhone] = useState("")
  const [addName, setAddName] = useState("")
  const [addImageUrl, setAddImageUrl] = useState<string | null>(null)
  const [addGender, setAddGender] = useState<string>("none")
  const [addRole, setAddRole] = useState<string>("pos")
  const [addPassword, setAddPassword] = useState("")
  const [addConfirmPassword, setAddConfirmPassword] = useState("")
  const [addLocationIds, setAddLocationIds] = useState<string[]>([])

  const { data: staffData, isLoading: isLoadingStaff } = useQuery({
    queryKey: ["admin", "staff", "pos"],
    queryFn: async () => {
      const response = await axios.get("/api/admin/staff", { params: { role: "pos" } })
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

  // POS page shows only users with role "pos" (کارمند صندوق)
  const posStaff = (staffData || []).filter((s: any) => s.role === "pos")
  const allStaffWithRoleStaff = posStaff
  const filteredSectionsForFilter = filterLocationId
    ? sectionsData?.filter((sec: any) => sec.locationId === filterLocationId)
    : sectionsData

  const filteredStaff = posStaff.filter((s: any) => {
    const assignments = s.staffSectionAssignments || []
    const locId = (a: any) => a.section?.location?.id
    if (filterLocationId && filterSectionId) {
      return assignments.some(
        (a: any) => locId(a) === filterLocationId && a.sectionId === filterSectionId
      )
    }
    if (filterLocationId) {
      return assignments.some((a: any) => locId(a) === filterLocationId)
    }
    if (filterSectionId) {
      return assignments.some((a: any) => a.sectionId === filterSectionId)
    }
    return true
  })

  const assignMutation = useMutation({
    mutationFn: async ({ staffId, sectionId }: { staffId: string; sectionId: string }) => {
      await axios.post("/api/admin/staff/assignments", { staffId, sectionId })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      toast.success("سکشن اختصاص داده شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const unassignMutation = useMutation({
    mutationFn: async ({ staffId, sectionId }: { staffId: string; sectionId: string }) => {
      await axios.delete(`/api/admin/staff/assignments?staffId=${staffId}&sectionId=${sectionId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      toast.success("اختصاص سکشن حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const unassignLocationMutation = useMutation({
    mutationFn: async ({ staffId, locationId }: { staffId: string; locationId: string }) => {
      await axios.delete(`/api/admin/staff/location-assignments?staffId=${staffId}&locationId=${locationId}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "staff"] }),
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const createStaffMutation = useMutation({
    mutationFn: async (payload: {
      phone: string
      name: string
      sectionIds: string[]
      locationIds?: string[]
      imageUrl?: string | null
      gender?: string
      password?: string
      role?: string
    }) => {
      const { locationIds, ...rest } = payload
      const { data } = await axios.post("/api/admin/staff", {
        ...rest,
        role: payload.role || "pos",
      })
      const staffId = data?.staff?.id
      if (staffId && locationIds?.length) {
        try {
          for (const locationId of locationIds) {
            await axios.post("/api/admin/staff/location-assignments", {
              staffId,
              locationId,
            })
          }
        } catch (err) {
          await axios.delete(`/api/admin/staff/${staffId}`).catch(() => {})
          throw err
        }
      }
      return data.staff
    },
    onSuccess: (data: any, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setAddStaffOpen(false)
      setAddPhone("")
      setAddName("")
      setAddImageUrl(null)
      setAddGender("none")
      setAddRole("pos")
      setAddPassword("")
      setAddConfirmPassword("")
      setAddLocationIds([])
      toast.success("کارمند صندوق اضافه شد")
      if (data?.id && variables.sectionIds?.length) {
        setTimeout(() => {
          setAssignStaffId(data.id)
          setAssignSectionIds(variables.sectionIds)
          setAssignDialogOpen(true)
        }, 300)
      }
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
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
      toast.success("اطلاعات به‌روزرسانی شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const deleteStaffMutation = useMutation({
    mutationFn: async (id: string) => await axios.delete(`/api/admin/staff/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setDeleteStaff(null)
      toast.success("کارمند از لیست حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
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
      toast.success("رمز عبور تنظیم شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const deletePasswordMutation = useMutation({
    mutationFn: async (id: string) => axios.delete(`/api/admin/staff/${id}/password`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      toast.success("رمز عبور حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const uploadImage = async (file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    const response = await axios.post("/api/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    return response.data.url
  }

  const populateStaffAssignments = (staffId: string | null) => {
    if (!staffId || !staffData) {
      setAssignLocationId(undefined)
      setAssignSectionIds([])
      return
    }
    setAssignLocationId(undefined)
    setAssignSectionIds([])
  }

  const handleAssignLocationChange = (locationId: string | undefined) => {
    setAssignLocationId(locationId)
    if (!locationId) {
      setAssignSectionIds([])
      return
    }
    if (assignStaffId && staffData && sectionsData) {
      const staff = staffData.find((s: any) => s.id === assignStaffId)
      const inThisLocation = (staff?.staffSectionAssignments || [])
        .filter((a: any) => {
          const sec = sectionsData.find((s: any) => s.id === a.sectionId)
          return sec?.locationId === locationId
        })
        .map((a: any) => a.sectionId)
      setAssignSectionIds(inThisLocation)
    } else {
      setAssignSectionIds([])
    }
  }

  const openAssignDialog = (staffId?: string) => {
    setAssignStaffId(staffId || null)
    setAssignLocationId(undefined)
    setAssignSectionIds([])
    setAssignDialogOpen(true)
  }

  const handleAssignStaffChange = (staffId: string) => {
    setAssignStaffId(staffId)
    populateStaffAssignments(staffId)
  }

  const handleAssign = async () => {
    if (!assignStaffId) return
    setIsAssigning(true)
    try {
      const staff = staffData?.find((s: any) => s.id === assignStaffId)
      const currentIds = staff?.staffSectionAssignments?.map((a: any) => a.sectionId) || []
      const toAdd = assignSectionIds.filter((id: string) => !currentIds.includes(id))
      const toRemove = currentIds.filter((id: string) => !assignSectionIds.includes(id))
      for (const sectionId of toAdd) {
        await axios.post("/api/admin/staff/assignments", { staffId: assignStaffId, sectionId })
      }
      for (const sectionId of toRemove) {
        await axios.delete(`/api/admin/staff/assignments?staffId=${assignStaffId}&sectionId=${sectionId}`)
      }
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setAssignDialogOpen(false)
      setAssignStaffId(null)
      setAssignSectionIds([])
      toast.success("اختصاص سکشن‌ها به‌روزرسانی شد")
    } catch (e: any) {
      toast.error(e.response?.data?.error || "خطا")
    } finally {
      setIsAssigning(false)
    }
  }

  const sectionOptionsForAssign =
    sectionsData?.map((sec: any) => ({
      value: sec.id,
      label: sec.location?.name ? `${sec.location.name} - ${sec.name}` : sec.name,
    })) || []

  const displaySectionsForAssign = assignLocationId
    ? sectionOptionsForAssign.filter((opt: any) => {
        const section = sectionsData?.find((s: any) => s.id === opt.value)
        return section?.locationId === assignLocationId
      })
    : []

  const populateStaffLocationAssignments = (staffId: string | null) => {
    if (!staffId || !staffData) {
      setAssignLocationIds([])
      return
    }
    const staff = staffData.find((s: any) => s.id === staffId)
    setAssignLocationIds(
      staff?.staffLocationAssignments?.map((a: any) => a.locationId) || []
    )
  }

  const openAssignLocationDialog = (staffId?: string) => {
    setAssignStaffIdLocation(staffId || null)
    populateStaffLocationAssignments(staffId || null)
    setAssignLocationDialogOpen(true)
  }

  const handleAssignLocations = async () => {
    if (!assignStaffIdLocation) return
    setIsAssigningLocation(true)
    try {
      const staff = staffData?.find((s: any) => s.id === assignStaffIdLocation)
      const currentIds = staff?.staffLocationAssignments?.map((a: any) => a.locationId) || []
      const toAdd = assignLocationIds.filter((id: string) => !currentIds.includes(id))
      const toRemove = currentIds.filter((id: string) => !assignLocationIds.includes(id))
      for (const locationId of toAdd) {
        await axios.post("/api/admin/staff/location-assignments", { staffId: assignStaffIdLocation, locationId })
      }
      for (const locationId of toRemove) {
        await axios.delete(`/api/admin/staff/location-assignments?staffId=${assignStaffIdLocation}&locationId=${locationId}`)
      }
      queryClient.invalidateQueries({ queryKey: ["admin", "staff"] })
      setAssignLocationDialogOpen(false)
      setAssignStaffIdLocation(null)
      setAssignLocationIds([])
      toast.success("اختصاص مکان‌ها به‌روزرسانی شد")
    } catch (e: any) {
      toast.error(e.response?.data?.error || "خطا")
    } finally {
      setIsAssigningLocation(false)
    }
  }

  const locationOptionsForAssign =
    (locationsData || []).map((loc: any) => ({ value: loc.id, label: loc.name })) || []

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
    setEditRole(s.role || "pos")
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
    if (confirm("آیا مطمئن هستید؟")) deletePasswordMutation.mutate(id)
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
      phone,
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
    if (addPassword && (addPassword.length < 6 || addPassword !== addConfirmPassword)) {
      toast.error("رمز عبور حداقل 6 کاراکتر و با تکرار یکسان باشد")
      return
    }
    createStaffMutation.mutate({
      phone,
      name: addName.trim() || undefined,
      sectionIds: [],
      locationIds: addLocationIds.length ? addLocationIds : undefined,
      imageUrl: addImageUrl || undefined,
      gender: addGender === "none" ? undefined : (addGender as string),
      password: addPassword || undefined,
      role: addRole,
    })
  }

  const isLoading = isLoadingStaff || isLoadingSections || isLoadingLocations

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="h1-persian text-gradient-bronze mb-2">کارکنان صندوق (POS)</h1>
          <p className="body-large text-slate-400">مدیریت کاربران با نقش کارمند سالن (ورود به پنل صندوق و رزرو)</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/pos" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm">باز کردن پنل صندوق</Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => openAssignDialog()}>
            <MapPin className="h-4 w-4 ml-1" />
            اختصاص سکشن
          </Button>
          <Button variant="outline" size="sm" onClick={() => openAssignLocationDialog()} className="gap-1">
            اختصاص مکان
          </Button>
          <Button className="gap-2" onClick={() => setAddStaffOpen(true)}>
            <UserPlus className="h-4 w-4" />
            افزودن کارمند صندوق
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-slate-100">
            <MapPin className="h-5 w-5" />
            فیلتر کارکنان
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[180px]">
              <Label className="mb-2 block text-sm text-slate-300">مکان</Label>
              <Select
                value={filterLocationId ?? "all"}
                onValueChange={(v) => {
                  setFilterLocationId(v === "all" ? undefined : v)
                  setFilterSectionId(undefined)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="همه مکان‌ها" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه مکان‌ها</SelectItem>
                  {locationsData?.map((loc: any) => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[220px]">
              <Label className="mb-2 block text-sm text-slate-300">سکشن</Label>
              <Select
                value={filterSectionId ?? "all"}
                onValueChange={(v) => setFilterSectionId(v === "all" ? undefined : v)}
                disabled={!filterLocationId}
              >
                <SelectTrigger>
                  <SelectValue placeholder={filterLocationId ? "همه سکشن‌ها" : "ابتدا مکان را انتخاب کنید"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه سکشن‌ها</SelectItem>
                  {filteredSectionsForFilter?.map((sec: any) => (
                    <SelectItem key={sec.id} value={sec.id}>{sec.name}</SelectItem>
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

      <Card className="border-slate-700/50">
        <CardHeader>
          <CardTitle className="text-slate-100">لیست کارکنان صندوق ({filteredStaff.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredStaff.length === 0 ? (
            <p className="py-8 text-center text-slate-400">هیچ کارمند صندوقی ثبت نشده است.</p>
          ) : (
            <div className="space-y-4">
              {filteredStaff.map((s: any) => (
                <Card key={s.id} variant="outlined" className="border-slate-700">
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-slate-600 bg-slate-700">
                          {s.imageUrl ? (
                            <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <CreditCard className="h-6 w-6" />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-100">{s.name || "—"}</p>
                          <p className="text-sm text-slate-400">{s.phone}</p>
                          {s.passwordHash && (
                            <Badge variant="success" className="mt-1 text-xs">رمز تنظیم شده</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="secondary" size="sm" className="gap-1" onClick={() => openEditDialog(s)}>
                          <Edit2 className="h-4 w-4" />
                          ویرایش
                        </Button>
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => openAssignLocationDialog(s.id)}>
                          مکان‌ها
                        </Button>
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => openAssignDialog(s.id)}>
                          <MapPin className="h-4 w-4" />
                          سکشن‌ها
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPasswordStaffId(s.id)
                            setPasswordDialogOpen(true)
                          }}
                        >
                          {s.passwordHash ? "تغییر رمز" : "تنظیم رمز"}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          className="gap-1"
                          onClick={() => setDeleteStaff({ id: s.id, name: s.name, phone: s.phone })}
                        >
                          <Trash2 className="h-4 w-4" />
                          حذف
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700 pt-3">
                      <span className="text-xs text-slate-500 w-full">مکان‌ها:</span>
                      {s.staffLocationAssignments?.length ? (
                        s.staffLocationAssignments.map((a: any) => (
                          <Badge key={a.id} variant="secondary" className="gap-1">
                            {a.location?.name}
                            <button
                              type="button"
                              onClick={() => unassignLocationMutation.mutate({ staffId: s.id, locationId: a.locationId })}
                              disabled={unassignLocationMutation.isPending}
                              className="mr-1 rounded hover:bg-slate-600/50 p-0.5"
                              title="حذف اختصاص"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))
                      ) : (
                        <span className="text-sm text-slate-500">بدون مکان</span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 w-full">سکشن‌ها:</span>
                      {s.staffSectionAssignments?.length ? (
                        s.staffSectionAssignments.map((a: any) => (
                          <Badge key={a.id} variant="secondary" className="gap-1">
                            <MapPin className="h-3 w-3" />
                            {a.section?.location?.name} – {a.section?.name}
                            <button
                              type="button"
                              onClick={() => unassignMutation.mutate({ staffId: s.id, sectionId: a.sectionId })}
                              disabled={unassignMutation.isPending}
                              className="mr-1 rounded hover:bg-slate-600/50 p-0.5"
                              title="حذف اختصاص"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))
                      ) : (
                        <span className="text-sm text-slate-500">بدون سکشن اختصاص‌یافته</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={!!editingStaff} onOpenChange={(open) => !open && setEditingStaff(null)}>
        <DialogContent className="admin-panel max-w-md max-h-[90vh] overflow-y-auto" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>ویرایش کارمند صندوق</DialogTitle>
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
            <Button variant="outline" onClick={() => setEditingStaff(null)}>انصراف</Button>
            <Button onClick={handleSaveEdit} disabled={updateStaffMutation.isPending}>ذخیره</Button>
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
              <Label>رمز عبور جدید</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="حداقل 6 کاراکتر"
                className="mt-2"
                dir="ltr"
              />
            </div>
            <div>
              <Label>تکرار رمز عبور</Label>
              <Input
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
            <Button variant="outline" onClick={() => { setPasswordDialogOpen(false); setNewPassword(""); setConfirmPassword(""); }}>انصراف</Button>
            <Button onClick={handleSetPassword} disabled={setPasswordMutation.isPending || !newPassword || newPassword !== confirmPassword}>ذخیره</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteStaff} onOpenChange={(open) => !open && setDeleteStaff(null)}>
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>حذف از لیست کارکنان صندوق</DialogTitle>
          </DialogHeader>
          {deleteStaff && (
            <p className="text-slate-300">
              آیا مطمئن هستید؟ کاربر <strong>{deleteStaff.name || deleteStaff.phone}</strong> از لیست کارکنان حذف و به مشتری تغییر نقش می‌دهد.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteStaff(null)}>انصراف</Button>
            <Button variant="danger" onClick={() => deleteStaff && deleteStaffMutation.mutate(deleteStaff.id)} disabled={deleteStaffMutation.isPending}>حذف</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add staff dialog */}
      <Dialog
        open={addStaffOpen}
        onOpenChange={(open) => {
          setAddStaffOpen(open)
          if (open) setAddLocationIds([])
        }}
      >
        <DialogContent className="admin-panel max-w-lg max-h-[90vh] overflow-y-auto" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>افزودن کارمند صندوق</DialogTitle>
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
          />
          <div className="space-y-2">
            <Label className="text-slate-300">اختصاص به مکان‌ها</Label>
            <MultiSelect
              options={locationOptionsForAssign}
              value={addLocationIds}
              onChange={setAddLocationIds}
              placeholder="انتخاب مکان‌ها"
              className="mt-1"
              maxDisplay={3}
              searchable
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddStaffOpen(false)}>انصراف</Button>
            <Button onClick={handleAddStaff} disabled={createStaffMutation.isPending || !addPhone.trim()} className="gap-2">
              {createStaffMutation.isPending ? "در حال ثبت…" : "ثبت کارمند صندوق"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign sections dialog: first select location, then sections for that location load */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>اختصاص سکشن به کارمند صندوق</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">کارمند</Label>
              <Select value={assignStaffId || ""} onValueChange={handleAssignStaffChange}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="انتخاب کارمند" />
                </SelectTrigger>
                <SelectContent>
                  {allStaffWithRoleStaff.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.name || s.phone}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300">مکان</Label>
              <Select
                value={assignLocationId || ""}
                onValueChange={(v) => handleAssignLocationChange(v === "" ? undefined : v)}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="ابتدا مکان را انتخاب کنید" />
                </SelectTrigger>
                <SelectContent>
                  {locationsData?.map((loc: any) => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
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
                searchable
                disabled={!assignLocationId}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAssignDialogOpen(false); setAssignStaffId(null); setAssignLocationId(undefined); setAssignSectionIds([]); }}>انصراف</Button>
            <Button onClick={handleAssign} disabled={isAssigning || !assignStaffId || !assignLocationId}>
              {isAssigning ? "در حال ذخیره…" : "ذخیره"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign locations dialog */}
      <Dialog open={assignLocationDialogOpen} onOpenChange={setAssignLocationDialogOpen}>
        <DialogContent className="admin-panel max-w-md" data-admin-panel="true">
          <DialogHeader>
            <DialogTitle>اختصاص مکان به کارمند صندوق</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">کارمند</Label>
              <Select
                value={assignStaffIdLocation || ""}
                onValueChange={(id) => {
                  setAssignStaffIdLocation(id)
                  populateStaffLocationAssignments(id)
                }}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="انتخاب کارمند" />
                </SelectTrigger>
                <SelectContent>
                  {allStaffWithRoleStaff.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.name || s.phone}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300">مکان‌ها</Label>
              <MultiSelect
                options={locationOptionsForAssign}
                value={assignLocationIds}
                onChange={setAssignLocationIds}
                placeholder="انتخاب مکان‌ها"
                className="mt-2"
                maxDisplay={3}
                searchable
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAssignLocationDialogOpen(false); setAssignStaffIdLocation(null); setAssignLocationIds([]); }}>انصراف</Button>
            <Button onClick={handleAssignLocations} disabled={isAssigningLocation || !assignStaffIdLocation}>
              {isAssigningLocation ? "در حال ذخیره…" : "ذخیره"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
