"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import toast from "react-hot-toast"
import { Plus, Trash2, Edit2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { ImageUpload } from "@/components/ui/image-upload"

const queryKeyCategories = ["admin", "menu", "categories"] as const

export default function AdminMenuCategoriesPage() {
  const queryClient = useQueryClient()
  const [categoryModal, setCategoryModal] = useState<"create" | "edit" | null>(null)
  const [editingCategory, setEditingCategory] = useState<{ id: string; name: string; imageUrl: string | null; sortOrder: number; isActive: boolean } | null>(null)
  const [categoryForm, setCategoryForm] = useState({ name: "", imageUrl: "", sortOrder: 0, isActive: true })

  const { data: categoriesData, isLoading } = useQuery({
    queryKey: queryKeyCategories,
    queryFn: async () => {
      const res = await axios.get("/api/admin/menu/categories")
      return res.data.categories ?? []
    },
  })

  const categories = categoriesData ?? []

  const createCategoryMutation = useMutation({
    mutationFn: async (data: typeof categoryForm) => {
      const res = await axios.post("/api/admin/menu/categories", {
        name: data.name.trim(),
        imageUrl: data.imageUrl.trim() || null,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyCategories] })
      setCategoryModal(null)
      setCategoryForm({ name: "", imageUrl: "", sortOrder: 0, isActive: true })
      toast.success("دسته اضافه شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof categoryForm }) => {
      const res = await axios.patch(`/api/admin/menu/categories/${id}`, {
        name: data.name.trim(),
        imageUrl: data.imageUrl.trim() || null,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyCategories] })
      setCategoryModal(null)
      setEditingCategory(null)
      toast.success("دسته به‌روز شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => axios.delete(`/api/admin/menu/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyCategories] })
      queryClient.invalidateQueries({ queryKey: ["admin", "menu", "items"] })
      toast.success("دسته حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری دسته‌ها...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1-persian text-gradient-bronze mb-2">دسته‌های منو</h1>
        <p className="body-large text-slate-400">مدیریت دسته‌های منو (مثلاً پیش‌غذا، نوشیدنی، غذای اصلی)</p>
      </div>

      <Card className="border-slate-700/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-slate-100">دسته‌های منو</CardTitle>
          <Button size="sm" onClick={() => { setEditingCategory(null); setCategoryForm({ name: "", imageUrl: "", sortOrder: categories.length, isActive: true }); setCategoryModal("create") }}>
            <Plus className="w-4 h-4 ml-1" /> افزودن دسته
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {categories.length === 0 ? (
              <p className="text-slate-500 text-sm">هنوز دسته‌ای اضافه نشده است.</p>
            ) : (
              categories.map((cat: any) => (
                <div key={cat.id} className="flex items-center justify-between rounded-lg border border-slate-700/50 p-3">
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-slate-200">{cat.name}</span>
                    {!cat.isActive && <Badge variant="secondary">غیرفعال</Badge>}
                    <span className="text-slate-500 text-sm">{cat.items?.length ?? 0} آیتم</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => {
                      setEditingCategory({ id: cat.id, name: cat.name, imageUrl: cat.imageUrl ?? null, sortOrder: cat.sortOrder, isActive: cat.isActive })
                      setCategoryForm({ name: cat.name, imageUrl: cat.imageUrl ?? "", sortOrder: cat.sortOrder, isActive: cat.isActive })
                      setCategoryModal("edit")
                    }}>
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-400" onClick={() => { if (confirm("حذف این دسته و همه آیتم‌هایش؟")) deleteCategoryMutation.mutate(cat.id) }}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={categoryModal !== null} onOpenChange={(open) => { if (!open) setCategoryModal(null) }}>
        <DialogContent className="bg-dark-800 border-slate-700 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{categoryModal === "create" ? "افزودن دسته" : "ویرایش دسته"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>نام دسته</Label>
              <Input value={categoryForm.name} onChange={(e) => setCategoryForm((f) => ({ ...f, name: e.target.value }))} className="mt-1 bg-dark-900 border-slate-600" />
            </div>
            <div>
              <ImageUpload
                label="تصویر دسته (اختیاری)"
                value={categoryForm.imageUrl || null}
                onChange={(url) => setCategoryForm((f) => ({ ...f, imageUrl: url || "" }))}
                aspectRatio="1"
                recommendedWidth={500}
                recommendedHeight={500}
                recommendedSize="500x500"
                maxSizeMB={5}
                sameAspectDesktopMobile
                onUpload={async (file) => {
                  const fd = new FormData()
                  fd.append("file", file)
                  const res = await axios.post("/api/upload", fd, { headers: { "Content-Type": "multipart/form-data" } })
                  return res.data.url
                }}
              />
            </div>
            <div>
              <Label>ترتیب</Label>
              <Input type="number" value={categoryForm.sortOrder} onChange={(e) => setCategoryForm((f) => ({ ...f, sortOrder: parseInt(e.target.value, 10) || 0 }))} className="mt-1 bg-dark-900 border-slate-600" />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={categoryForm.isActive} onCheckedChange={(v) => setCategoryForm((f) => ({ ...f, isActive: v }))} />
              <Label>فعال</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCategoryModal(null)}>انصراف</Button>
            {categoryModal === "create" ? (
              <Button onClick={() => createCategoryMutation.mutate(categoryForm)} disabled={!categoryForm.name.trim()}>افزودن</Button>
            ) : editingCategory && (
              <Button onClick={() => updateCategoryMutation.mutate({ id: editingCategory.id, data: categoryForm })} disabled={!categoryForm.name.trim()}>ذخیره</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
