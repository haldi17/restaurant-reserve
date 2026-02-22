"use client"

import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { ImageUpload } from "@/components/ui/image-upload"
import { MapPin } from "lucide-react"

/** Only the three roles admin can assign; "pos" is stored as "staff" in the backend. */
const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "staff", label: "کارمند سالن (Staff)" },
  { value: "pos", label: "کارمند صندوق (POS)" },
  { value: "kitchen", label: "آشپزخانه (Kitchen)" },
]

interface StaffFormFieldsProps {
  // Form values
  phone: string
  name: string
  gender: string
  imageUrl: string | null
  role?: string

  // Form handlers
  onPhoneChange: (value: string) => void
  onNameChange: (value: string) => void
  onGenderChange: (value: string) => void
  onImageUrlChange: (value: string | null) => void
  onImageUpload: (file: File) => Promise<string>
  onRoleChange?: (value: string) => void

  // Password fields (for both create and edit)
  showPasswordSection?: boolean
  hasPassword?: boolean
  password?: string
  confirmPassword?: string
  onPasswordChange?: (value: string) => void
  onConfirmPasswordChange?: (value: string) => void
  onPasswordClick?: () => void
  onDeletePassword?: () => void
  isDeletingPassword?: boolean

  // Edit mode specific
  isEditMode?: boolean
  onAssignSectionsClick?: () => void
}

export function StaffFormFields({
  phone,
  name,
  gender,
  imageUrl,
  role = "staff",
  onPhoneChange,
  onNameChange,
  onGenderChange,
  onImageUrlChange,
  onImageUpload,
  onRoleChange,
  showPasswordSection = false,
  hasPassword = false,
  password = "",
  confirmPassword = "",
  onPasswordChange,
  onConfirmPasswordChange,
  onPasswordClick,
  onDeletePassword,
  isDeletingPassword = false,
  isEditMode = false,
  onAssignSectionsClick,
}: StaffFormFieldsProps) {

  return (
    <div className="space-y-4">
      {onRoleChange && (
        <div>
          <Label className="text-slate-300">نقش (Role)</Label>
          <Select value={role} onValueChange={onRoleChange}>
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="انتخاب نقش" />
            </SelectTrigger>
            <SelectContent>
              {ROLE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div>
        <Label htmlFor="staff-phone">شماره موبایل *</Label>
        <Input
          id="staff-phone"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="۰۹۱۲۳۴۵۶۷۸۹"
          className="mt-2"
          dir="ltr"
        />
      </div>
      
      <div>
        <Label htmlFor="staff-name">نام</Label>
        <Input
          id="staff-name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="نام کارمند"
          className="mt-2"
        />
      </div>
      
      <div>
        <Label className="text-slate-300">جنسیت</Label>
        <Select value={gender} onValueChange={onGenderChange}>
          <SelectTrigger className="mt-2">
            <SelectValue placeholder="انتخاب کنید" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">—</SelectItem>
            <SelectItem value="male">مرد</SelectItem>
            <SelectItem value="female">زن</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div>
        <Label className="text-slate-300">تصویر پروفایل</Label>
        <ImageUpload
          value={imageUrl}
          onChange={onImageUrlChange}
          onUpload={onImageUpload}
          usage="staff"
          className="mt-2"
        />
      </div>

      {/* Password section (for both create and edit) */}
      {showPasswordSection && (
        <div className="pt-2 border-t border-slate-700">
          <div className="flex items-center justify-between mb-2">
            <Label className="text-slate-300">رمز عبور</Label>
            {isEditMode && hasPassword && onDeletePassword && (
              <Button
                variant="danger"
                size="xs"
                onClick={onDeletePassword}
                disabled={isDeletingPassword}
              >
                حذف رمز عبور
              </Button>
            )}
          </div>
          
          {isEditMode && onPasswordClick ? (
            // Edit mode: Button to open password dialog
            <Button
              variant="outline"
              size="sm"
              className="w-full mb-2"
              onClick={onPasswordClick}
            >
              {hasPassword ? "تغییر رمز عبور" : "تنظیم رمز عبور"}
            </Button>
          ) : (
            // Create mode: Direct password input fields
            <>
              <div>
                <Label htmlFor="staff-password">رمز عبور {isEditMode ? "" : "(اختیاری)"}</Label>
                <Input
                  id="staff-password"
                  type="password"
                  value={password}
                  onChange={(e) => onPasswordChange?.(e.target.value)}
                  placeholder="رمز عبور (حداقل 6 کاراکتر)"
                  className="mt-2"
                />
              </div>
              {password && (
                <div>
                  <Label htmlFor="staff-confirm-password">تکرار رمز عبور</Label>
                  <Input
                    id="staff-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => onConfirmPasswordChange?.(e.target.value)}
                    placeholder="رمز عبور را دوباره وارد کنید"
                    className="mt-2"
                  />
                </div>
              )}
            </>
          )}
          
          {/* Assign sections button (for both create and edit) */}
          {onAssignSectionsClick && (
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-2"
              onClick={onAssignSectionsClick}
            >
              <MapPin className="h-4 w-4" />
              اختصاص سکشن
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
