"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface TableBulkCreatorProps {
  sectionId: string;
  onTablesCreated?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function TableBulkCreator({
  sectionId,
  onTablesCreated,
  open = false,
  onOpenChange,
}: TableBulkCreatorProps) {
  const [count, setCount] = useState(1);
  const [capacity, setCapacity] = useState(4);
  const [tableType, setTableType] = useState<
    "round" | "square" | "rectangular"
  >("round");
  const [name, setName] = useState("Table");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (count < 1 || count > 100) {
      toast.error("تعداد میز باید بین 1 تا 100 باشد");
      return;
    }

    if (capacity < 1 || capacity > 20) {
      toast.error("ظرفیت باید بین 1 تا 20 باشد");
      return;
    }

    setIsCreating(true);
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
      });

      toast.success(`${response.data.count} میز با موفقیت ایجاد شد`);
      onTablesCreated?.();
      onOpenChange?.(false);

      // Reset form
      setCount(1);
      setCapacity(4);
      setTableType("round");
      setName("Table");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "خطا در ایجاد میزها");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => onOpenChange?.(isOpen)}>
      <DialogContent className="max-w-md rounded-2xl border-slate-600/50 bg-dark-100 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-slate-100 tracking-tight">
            ایجاد میز به صورت گروهی
          </DialogTitle>
          <DialogDescription className="text-slate-400 font-medium">
            میزهای متعدد با ظرفیت و نوع یکسان ایجاد کنید
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">
              تعداد میز
            </Label>
            <Input
              type="number"
              min="1"
              max="100"
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value) || 1)}
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
            <p className="text-xs text-slate-500 font-medium">
              میزها به صورت خودکار در یک شبکه چیده می‌شوند
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">
              نام پایه
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Table"
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100 placeholder:text-slate-500"
            />
            <p className="text-xs text-slate-500 font-medium">
              نام میزها: نام پایه ۱، نام پایه ۲ و...
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">
              ظرفیت (تعداد صندلی)
            </Label>
            <Input
              type="number"
              min="1"
              max="20"
              value={capacity}
              onChange={(e) => setCapacity(parseInt(e.target.value) || 4)}
              className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-slate-300 font-medium text-sm">
              نوع میز
            </Label>
            <Select
              value={tableType}
              onValueChange={(value: "round" | "square" | "rectangular") =>
                setTableType(value)
              }
            >
              <SelectTrigger className="rounded-xl bg-slate-800/50 border-slate-600/50 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-600/50">
                <SelectItem value="round">گرد</SelectItem>
                <SelectItem value="square">مربع</SelectItem>
                <SelectItem value="rectangular">مستطیل</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="gap-2 pt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange?.(false)}
            disabled={isCreating}
            className="rounded-xl border-slate-600/50"
          >
            انصراف
          </Button>
          <Button
            variant="primary"
            onClick={handleCreate}
            disabled={isCreating}
            className="rounded-xl font-semibold"
          >
            <Plus className="w-4 h-4 ml-2" />
            {isCreating ? "در حال ایجاد..." : `ایجاد ${count} میز`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
