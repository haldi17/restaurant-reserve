"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Plus } from "lucide-react"
import axios from "axios"
import toast from "react-hot-toast"

interface TableBulkCreatorProps {
  sectionId: string
  onTablesCreated?: () => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function TableBulkCreator({
  sectionId,
  onTablesCreated,
  open = false,
  onOpenChange,
}: TableBulkCreatorProps) {
  const [count, setCount] = useState(1)
  const [capacity, setCapacity] = useState(4)
  const [tableType, setTableType] = useState<"round" | "square" | "rectangular">("round")
  const [name, setName] = useState("Table")
  const [isCreating, setIsCreating] = useState(false)

  const handleCreate = async () => {
    if (count < 1 || count > 100) {
      toast.error("تعداد میز باید بین 1 تا 100 باشد")
      return
    }

    if (capacity < 1 || capacity > 20) {
      toast.error("ظرفیت باید بین 1 تا 20 باشد")
      return
    }

    setIsCreating(true)
    try {
      const response = await axios.post("/api/tables", {
        sectionId,
        bulkCreate: true,
        count,
        name,
        capacity,
        tableType,
        x: 100,
        y: 100,
        radius: tableType === "round" ? 30 : undefined,
        width: tableType !== "round" ? 60 : undefined,
        height: tableType !== "round" ? 60 : undefined,
      })

      toast.success(`${response.data.count} میز با موفقیت ایجاد شد`)
      onTablesCreated?.()
      onOpenChange?.(false)
      
      // Reset form
      setCount(1)
      setCapacity(4)
      setTableType("round")
      setName("Table")
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در ایجاد میزها")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => onOpenChange?.(isOpen)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>ایجاد میز به صورت گروهی</DialogTitle>
          <DialogDescription>
            میزهای متعدد با ظرفیت و نوع یکسان ایجاد کنید
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-300">تعداد میز</Label>
            <Input
              type="number"
              min="1"
              max="100"
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value) || 1)}
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
            <p className="text-xs text-slate-400">
              میزها به صورت خودکار در یک شبکه چیده می‌شوند
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300">نام پایه</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Table"
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
            <p className="text-xs text-slate-400">
              نام میزها به صورت "نام پایه 1"، "نام پایه 2" و... خواهد بود
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300">ظرفیت (تعداد صندلی)</Label>
            <Input
              type="number"
              min="1"
              max="20"
              value={capacity}
              onChange={(e) => setCapacity(parseInt(e.target.value) || 4)}
              className="bg-slate-800/50 border-slate-700 text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300">نوع میز</Label>
            <Select
              value={tableType}
              onValueChange={(value: "round" | "square" | "rectangular") =>
                setTableType(value)
              }
            >
              <SelectTrigger className="bg-slate-800/50 border-slate-700 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="round">گرد</SelectItem>
                <SelectItem value="square">مربع</SelectItem>
                <SelectItem value="rectangular">مستطیل</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => onOpenChange?.(false)}
            disabled={isCreating}
          >
            انصراف
          </Button>
          <Button
            variant="primary"
            onClick={handleCreate}
            disabled={isCreating}
          >
            <Plus className="w-4 h-4 ml-2" />
            {isCreating ? "در حال ایجاد..." : `ایجاد ${count} میز`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
