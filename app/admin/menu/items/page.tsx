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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import toast from "react-hot-toast"
import { Plus, Trash2, Edit2, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { ImageUpload } from "@/components/ui/image-upload"
import { formatNumberWithSeparator, parseFormattedNumber } from "@/lib/utils/number-format"

const queryKeyCategories = ["admin", "menu", "categories"] as const
const queryKeyItems = ["admin", "menu", "items"] as const
const queryKeyStations = ["admin", "kitchen-stations"] as const
const queryKeyBadges = ["admin", "badges"] as const
const queryKeyPriceLists = ["admin", "price-lists"] as const

export default function AdminMenuItemsPage() {
  const queryClient = useQueryClient()
  const [itemModal, setItemModal] = useState<"create" | "edit" | null>(null)
  const [variantModalItemId, setVariantModalItemId] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<any>(null)
  const [itemForm, setItemForm] = useState({
    categoryId: "",
    name: "",
    description: "",
    imageUrl: "",
    price: 0,
    originalPrice: "" as number | "",
    badge: "",
    kitchenStation: "",
    isActive: true,
    priceOverrides: {} as Record<string, number>,
  })
  const [variantForm, setVariantForm] = useState({ name: "", priceModifier: 0 })
  const [addStationOpen, setAddStationOpen] = useState(false)
  const [newStationName, setNewStationName] = useState("")
  const [addBadgeOpen, setAddBadgeOpen] = useState(false)
  const [newBadgeName, setNewBadgeName] = useState("")

  const { data: categoriesData, isLoading: isLoadingCategories } = useQuery({
    queryKey: queryKeyCategories,
    queryFn: async () => {
      const res = await axios.get("/api/admin/menu/categories")
      return res.data.categories ?? []
    },
  })
  const { data: itemsData, isLoading: isLoadingItems } = useQuery({
    queryKey: queryKeyItems,
    queryFn: async () => {
      const res = await axios.get("/api/admin/menu/items")
      return res.data.items ?? []
    },
  })
  const { data: stationsData } = useQuery({
    queryKey: queryKeyStations,
    queryFn: async () => {
      const res = await axios.get("/api/admin/kitchen-stations")
      return res.data.kitchenStations ?? []
    },
  })
  const { data: badgesData } = useQuery({
    queryKey: queryKeyBadges,
    queryFn: async () => {
      const res = await axios.get("/api/admin/badges")
      return res.data.badges ?? []
    },
  })
  const { data: priceListsData } = useQuery({
    queryKey: queryKeyPriceLists,
    queryFn: async () => {
      const res = await axios.get("/api/admin/price-lists")
      return res.data.priceLists ?? []
    },
  })

  const categories = categoriesData ?? []
  const items = itemsData ?? []
  const kitchenStations = stationsData ?? []
  const menuBadges = badgesData ?? []
  const priceLists = priceListsData ?? []
  const isLoading = isLoadingCategories || isLoadingItems

  const createStationFromItemMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await axios.post("/api/admin/kitchen-stations", { name: name.trim() })
      return res.data
    },
    onSuccess: (_data: { kitchenStation: { name: string } }) => {
      queryClient.invalidateQueries({ queryKey: queryKeyStations })
      setItemForm((f) => ({ ...f, kitchenStation: _data.kitchenStation.name }))
      setAddStationOpen(false)
      setNewStationName("")
      toast.success("ایستگاه اضافه شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) => toast.error(e.response?.data?.error || "خطا"),
  })
  const createBadgeFromItemMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await axios.post("/api/admin/badges", { name: name.trim() })
      return res.data
    },
    onSuccess: (_data: { badge: { name: string } }) => {
      queryClient.invalidateQueries({ queryKey: queryKeyBadges })
      setItemForm((f) => ({ ...f, badge: _data.badge.name }))
      setAddBadgeOpen(false)
      setNewBadgeName("")
      toast.success("برچسب اضافه شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) => toast.error(e.response?.data?.error || "خطا"),
  })

  const createItemMutation = useMutation({
    mutationFn: async (data: typeof itemForm) => {
      const payload: Record<string, unknown> = {
        categoryId: data.categoryId,
        name: data.name.trim(),
        description: data.description.trim() || null,
        imageUrl: data.imageUrl.trim() || null,
        price: Number(data.price),
        originalPrice: data.originalPrice !== "" ? Number(data.originalPrice) : null,
        badge: data.badge.trim() || null,
        kitchenStation: data.kitchenStation.trim() || null,
        isActive: data.isActive,
      }
      if (data.priceOverrides && Object.keys(data.priceOverrides).length > 0) {
        payload.priceOverrides = data.priceOverrides
      }
      const res = await axios.post("/api/admin/menu/items", payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyItems] })
      setItemModal(null)
      setItemForm({ categoryId: "", name: "", description: "", imageUrl: "", price: 0, originalPrice: "", badge: "", kitchenStation: "", isActive: true, priceOverrides: {} })
      toast.success("آیتم اضافه شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof itemForm }) => {
      const payload: Record<string, unknown> = {
        name: data.name.trim(),
        description: data.description.trim() || null,
        imageUrl: data.imageUrl.trim() || null,
        price: Number(data.price),
        originalPrice: data.originalPrice !== "" ? Number(data.originalPrice) : null,
        badge: data.badge.trim() || null,
        kitchenStation: data.kitchenStation.trim() || null,
        isActive: data.isActive,
      }
      // Always send priceOverrides on edit so clearing overrides can sync-delete DB rows
      payload.priceOverrides = data.priceOverrides || {}
      const res = await axios.patch(`/api/admin/menu/items/${id}`, payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyItems] })
      setItemModal(null)
      setEditingItem(null)
      toast.success("آیتم به‌روز شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const deleteItemMutation = useMutation({
    mutationFn: async (id: string) => axios.delete(`/api/admin/menu/items/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyItems] })
      toast.success("آیتم حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const duplicateItemMutation = useMutation({
    mutationFn: async (item: { categoryId: string; name: string; description?: string | null; imageUrl?: string | null; price: number; originalPrice?: number | null; badge?: string | null; kitchenStation?: string | null; isActive: boolean; variants?: { name: string; priceModifier: number }[] }) => {
      const res = await axios.post("/api/admin/menu/items", {
        categoryId: item.categoryId,
        name: (item.name || "").trim() + " (کپی)",
        description: item.description?.trim() || null,
        imageUrl: item.imageUrl && item.imageUrl !== "" ? item.imageUrl : null,
        price: item.price,
        originalPrice: item.originalPrice ?? null,
        badge: item.badge?.trim() || null,
        kitchenStation: item.kitchenStation?.trim() || null,
        isActive: item.isActive,
      })
      const newItem = res.data.item as { id: string }
      const variants = item.variants ?? []
      for (const v of variants) {
        await axios.post(`/api/admin/menu/items/${newItem.id}/variants`, { name: v.name.trim(), priceModifier: v.priceModifier })
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyItems] })
      toast.success("آیتم کپی شد")
    },
    onError: (e: { response?: { data?: { error?: string } } }) => toast.error(e.response?.data?.error || "خطا در کپی"),
  })

  const createVariantMutation = useMutation({
    mutationFn: async ({ menuItemId, name, priceModifier }: { menuItemId: string; name: string; priceModifier: number }) => {
      const res = await axios.post(`/api/admin/menu/items/${menuItemId}/variants`, { name: name.trim(), priceModifier })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyItems] })
      setVariantForm({ name: "", priceModifier: 0 })
      toast.success("گونه اضافه شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  const deleteVariantMutation = useMutation({
    mutationFn: async (variantId: string) => axios.delete(`/api/admin/menu/variants/${variantId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeyItems] })
      toast.success("گونه حذف شد")
    },
    onError: (e: any) => toast.error(e.response?.data?.error || "خطا"),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-slate-400">در حال بارگذاری آیتم‌ها...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1-persian text-gradient-bronze mb-2">آیتم‌های منو</h1>
        <p className="body-large text-slate-400">مدیریت آیتم‌ها و گونه‌ها (سایز / افزودنی)</p>
      </div>

      <Card className="border-slate-700/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-slate-100">آیتم‌های منو</CardTitle>
          <Button size="sm" onClick={() => {
            setEditingItem(null)
            setItemForm({ categoryId: categories[0]?.id ?? "", name: "", description: "", imageUrl: "", price: 0, originalPrice: "", badge: "", kitchenStation: "", isActive: true, priceOverrides: {} })
            setItemModal("create")
          }} disabled={categories.length === 0}>
            <Plus className="w-4 h-4 ml-1" /> افزودن آیتم
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="py-2 px-3 text-slate-400 font-medium">دسته</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">نام</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">قیمت</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">گونه‌ها</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">وضعیت</th>
                  <th className="py-2 px-3 text-slate-400 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: any) => (
                  <tr key={item.id} className="border-b border-slate-700/50">
                    <td className="py-2 px-3 text-slate-300">{item.category?.name ?? "—"}</td>
                    <td className="py-2 px-3 text-slate-200">{item.name} {item.badge && <Badge className="mr-1 text-xs">{item.badge}</Badge>}</td>
                    <td className="py-2 px-3 text-slate-300">{item.price?.toLocaleString("fa-IR")} تومان</td>
                    <td className="py-2 px-3">
                      <Button size="sm" variant="ghost" className="text-xs" onClick={() => setVariantModalItemId(item.id)}>
                        {item.variants?.length ?? 0} گونه
                      </Button>
                    </td>
                    <td className="py-2 px-3">{item.isActive ? <Badge variant="default">فعال</Badge> : <Badge variant="secondary">غیرفعال</Badge>}</td>
                    <td className="py-2 px-3">
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="کپی آیتم"
                          disabled={duplicateItemMutation.isPending}
                          onClick={() => duplicateItemMutation.mutate({
                            categoryId: item.categoryId,
                            name: item.name,
                            description: item.description ?? "",
                            imageUrl: item.imageUrl ?? "",
                            price: item.price,
                            originalPrice: item.originalPrice ?? null,
                            badge: item.badge ?? "",
                            kitchenStation: item.kitchenStation ?? "",
                            isActive: item.isActive,
                            variants: (item.variants ?? []).map((v: { name: string; priceModifier: number }) => ({ name: v.name, priceModifier: v.priceModifier })),
                          })}
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => {
                          setEditingItem(item)
                          const overrides: Record<string, number> = {}
                          if (item.prices && Array.isArray(item.prices)) {
                            for (const p of item.prices) {
                              if (p.priceList?.id) overrides[p.priceList.id] = p.price
                            }
                          }
                          setItemForm({
                            categoryId: item.categoryId,
                            name: item.name,
                            description: item.description ?? "",
                            imageUrl: item.imageUrl ?? "",
                            price: item.price,
                            originalPrice: item.originalPrice ?? "",
                            badge: item.badge ?? "",
                            kitchenStation: item.kitchenStation ?? "",
                            isActive: item.isActive,
                            priceOverrides: overrides,
                          })
                          setItemModal("edit")
                        }}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-400" onClick={() => { if (confirm("حذف این آیتم؟")) deleteItemMutation.mutate(item.id) }}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {items.length === 0 && <p className="text-slate-500 text-sm py-4">آیتمی وجود ندارد. ابتدا دسته اضافه کنید.</p>}
          </div>
        </CardContent>
      </Card>

      <Dialog open={itemModal !== null} onOpenChange={(open) => { if (!open) setItemModal(null) }}>
        <DialogContent className="bg-dark-800 border-slate-700 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{itemModal === "create" ? "افزودن آیتم" : "ویرایش آیتم"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {itemModal === "create" && (
              <div>
                <Label>دسته</Label>
                <Select value={itemForm.categoryId} onValueChange={(v) => setItemForm((f) => ({ ...f, categoryId: v }))}>
                  <SelectTrigger className="mt-1 bg-dark-900 border-slate-600">
                    <SelectValue placeholder="انتخاب دسته" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>نام آیتم</Label>
              <Input value={itemForm.name} onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))} className="mt-1 bg-dark-900 border-slate-600" />
            </div>
            <div>
              <Label>توضیح (اختیاری)</Label>
              <Input value={itemForm.description} onChange={(e) => setItemForm((f) => ({ ...f, description: e.target.value }))} className="mt-1 bg-dark-900 border-slate-600" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>قیمت پایه (تومان)</Label>
                <Input
                  type="text"
                  value={formatNumberWithSeparator(itemForm.price || "")}
                  onChange={(e) => {
                    const cleaned = parseFormattedNumber(e.target.value)
                    setItemForm((f) => ({ ...f, price: cleaned === "" ? 0 : Number(cleaned) || 0 }))
                  }}
                  placeholder="0"
                  className="mt-1 bg-dark-900 border-slate-600"
                />
              </div>
              <div>
                <Label>قیمت قبلی (تخفیف، اختیاری)</Label>
                <Input
                  type="text"
                  value={itemForm.originalPrice === "" ? "" : formatNumberWithSeparator(itemForm.originalPrice)}
                  onChange={(e) => {
                    const cleaned = parseFormattedNumber(e.target.value)
                    setItemForm((f) => ({ ...f, originalPrice: cleaned === "" ? "" : Number(cleaned) }))
                  }}
                  placeholder="0"
                  className="mt-1 bg-dark-900 border-slate-600"
                />
              </div>
            </div>
            {priceLists.length > 0 && (
              <div>
                <Label className="mb-2 block">قیمت به ازای هر لیست فروش (اختیاری)</Label>
                <p className="text-xs text-slate-500 mb-2">خالی = استفاده از قیمت پایه</p>
                <div className="space-y-2">
                  {priceLists.map((pl: { id: string; name: string }) => (
                    <div key={pl.id} className="flex items-center gap-2">
                      <span className="text-slate-400 w-32 shrink-0">{pl.name}</span>
                      <Input
                        type="text"
                        value={formatNumberWithSeparator((itemForm.priceOverrides || {})[pl.id] ?? "")}
                        onChange={(e) => {
                          const cleaned = parseFormattedNumber(e.target.value)
                          const num = cleaned === "" ? undefined : Number(cleaned)
                          setItemForm((f) => {
                            const next = { ...(f.priceOverrides || {}) }
                            if (num !== undefined && !Number.isNaN(num)) next[pl.id] = num
                            else delete next[pl.id]
                            return { ...f, priceOverrides: next }
                          })
                        }}
                        placeholder="همان قیمت پایه"
                        className="flex-1 bg-dark-900 border-slate-600"
                      />
                      <span className="text-slate-500 text-sm">تومان</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <ImageUpload
                label="تصویر آیتم (اختیاری)"
                value={itemForm.imageUrl || null}
                onChange={(url) => setItemForm((f) => ({ ...f, imageUrl: url || "" }))}
                usage="menu-item"
                maxSizeMB={5}
                onUpload={async (file) => {
                  const fd = new FormData()
                  fd.append("file", file)
                  const res = await axios.post("/api/upload", fd, { headers: { "Content-Type": "multipart/form-data" } })
                  return res.data.url
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>بج (مثلاً پرفروش)</Label>
                <div className="flex gap-2 mt-1">
                  <Select
                    value={itemForm.badge || "__none__"}
                    onValueChange={(v) => setItemForm((f) => ({ ...f, badge: v === "__none__" ? "" : v }))}
                  >
                    <SelectTrigger className="flex-1 bg-dark-900 border-slate-600">
                      <SelectValue placeholder="بدون برچسب" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">بدون برچسب</SelectItem>
                      {menuBadges.map((b: { id: string; name: string }) => (
                        <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>
                      ))}
                      {itemForm.badge && !menuBadges.some((b: { name: string }) => b.name === itemForm.badge) && (
                        <SelectItem value={itemForm.badge}>{itemForm.badge}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="sm" onClick={() => setAddBadgeOpen(true)} className="shrink-0">+ افزودن</Button>
                </div>
              </div>
              <div>
                <Label>ایستگاه آشپزخانه (برای فیلتر KDS)</Label>
                <div className="flex gap-2 mt-1">
                  <Select
                    value={itemForm.kitchenStation || "__none__"}
                    onValueChange={(v) => setItemForm((f) => ({ ...f, kitchenStation: v === "__none__" ? "" : v }))}
                  >
                    <SelectTrigger className="flex-1 bg-dark-900 border-slate-600">
                      <SelectValue placeholder="بدون ایستگاه" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">بدون ایستگاه</SelectItem>
                      {kitchenStations.map((s: { id: string; name: string }) => (
                        <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                      ))}
                      {itemForm.kitchenStation && !kitchenStations.some((s: { name: string }) => s.name === itemForm.kitchenStation) && (
                        <SelectItem value={itemForm.kitchenStation}>{itemForm.kitchenStation}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="sm" onClick={() => setAddStationOpen(true)} className="shrink-0">+ افزودن</Button>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={itemForm.isActive} onCheckedChange={(v) => setItemForm((f) => ({ ...f, isActive: v }))} />
              <Label>فعال</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemModal(null)}>انصراف</Button>
            {itemModal === "create" ? (
              <Button onClick={() => createItemMutation.mutate(itemForm)} disabled={!itemForm.name.trim() || !itemForm.categoryId || itemForm.price < 0}>افزودن</Button>
            ) : editingItem && (
              <Button onClick={() => updateItemMutation.mutate({ id: editingItem.id, data: itemForm })} disabled={!itemForm.name.trim() || itemForm.price < 0}>ذخیره</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={variantModalItemId !== null} onOpenChange={(open) => { if (!open) setVariantModalItemId(null); setVariantForm({ name: "", priceModifier: 0 }) }}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>گونه‌های آیتم (سایز / افزودنی)</DialogTitle>
          </DialogHeader>
          {variantModalItemId && (() => {
            const item = items.find((i: any) => i.id === variantModalItemId)
            const variants = item?.variants ?? []
            return (
              <div className="space-y-4 py-4">
                <div className="flex gap-2">
                  <Input placeholder="نام گونه (مثلاً بزرگ)" value={variantForm.name} onChange={(e) => setVariantForm((f) => ({ ...f, name: e.target.value }))} className="bg-dark-900 border-slate-600" />
                  <Input
                    type="text"
                    placeholder="تغییر قیمت (+/-)"
                    value={variantForm.priceModifier === 0 ? "" : formatNumberWithSeparator(variantForm.priceModifier)}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/,/g, "")
                      const num = parseFloat(raw) || 0
                      setVariantForm((f) => ({ ...f, priceModifier: isNaN(num) ? 0 : num }))
                    }}
                    className="bg-dark-900 border-slate-600 w-28"
                  />
                  <Button size="sm" onClick={() => { if (variantForm.name.trim()) createVariantMutation.mutate({ menuItemId: variantModalItemId, name: variantForm.name, priceModifier: variantForm.priceModifier }); setVariantForm({ name: "", priceModifier: 0 }) }}>افزودن</Button>
                </div>
                <ul className="space-y-2">
                  {variants.map((v: any) => (
                    <li key={v.id} className="flex items-center justify-between rounded border border-slate-600 p-2">
                      <span className="text-slate-200">{v.name}</span>
                      <span className="text-slate-400">{v.priceModifier >= 0 ? "+" : ""}{v.priceModifier?.toLocaleString("fa-IR")} تومان</span>
                      <Button size="sm" variant="ghost" className="text-red-400" onClick={() => deleteVariantMutation.mutate(v.id)}><Trash2 className="w-4 h-4" /></Button>
                    </li>
                  ))}
                </ul>
                {variants.length === 0 && <p className="text-slate-500 text-sm">گونه‌ای تعریف نشده. قیمت پایه آیتم بدون گونه اعمال می‌شود.</p>}
              </div>
            )
          })()}
          <DialogFooter>
            <Button onClick={() => setVariantModalItemId(null)}>بستن</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add kitchen station from item form */}
      <Dialog open={addStationOpen} onOpenChange={setAddStationOpen}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>افزودن ایستگاه آشپزخانه</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-slate-300">نام ایستگاه</Label>
              <Input
                value={newStationName}
                onChange={(e) => setNewStationName(e.target.value)}
                placeholder="مثلاً گریل، سالاد"
                className="mt-1 bg-dark-900 border-slate-600"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddStationOpen(false); setNewStationName("") }}>انصراف</Button>
            <Button onClick={() => { if (newStationName.trim()) createStationFromItemMutation.mutate(newStationName); }} disabled={!newStationName.trim()}>افزودن</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add badge from item form */}
      <Dialog open={addBadgeOpen} onOpenChange={setAddBadgeOpen}>
        <DialogContent className="bg-dark-800 border-slate-700">
          <DialogHeader>
            <DialogTitle>افزودن برچسب</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-slate-300">نام برچسب</Label>
              <Input
                value={newBadgeName}
                onChange={(e) => setNewBadgeName(e.target.value)}
                placeholder="مثلاً پرفروش، جدید"
                className="mt-1 bg-dark-900 border-slate-600"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddBadgeOpen(false); setNewBadgeName("") }}>انصراف</Button>
            <Button onClick={() => { if (newBadgeName.trim()) createBadgeFromItemMutation.mutate(newBadgeName); }} disabled={!newBadgeName.trim()}>افزودن</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
