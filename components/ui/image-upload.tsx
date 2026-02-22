"use client"

import * as React from "react"
import { useCallback, useState, useEffect } from "react"
import { useDropzone } from "react-dropzone"
import { Upload, X, Loader2, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils/cn"

/** Preset dimensions and label by usage context. Single upload flow, no mobile/desktop variants. */
export const IMAGE_USAGE_PRESETS: Record<
  string,
  { width: number; height: number; label: string }
> = {
  staff: { width: 400, height: 400, label: "تصویر پروفایل کارمند" },
  category: { width: 800, height: 800, label: "تصویر دسته‌بندی" },
  "menu-item": { width: 800, height: 1000, label: "تصویر آیتم منو" },
  location: { width: 1200, height: 675, label: "تصویر محل" },
  event: { width: 1200, height: 630, label: "تصویر رویداد" },
  generic: { width: 1200, height: 1200, label: "تصویر" },
}

export interface ImageUploadProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
  value?: string | null
  onChange?: (url: string | null) => void
  /** Usage context: shows recommended dimensions for that use. */
  usage?: keyof typeof IMAGE_USAGE_PRESETS
  recommendedWidth?: number
  recommendedHeight?: number
  recommendedSize?: string
  maxSizeMB?: number
  label?: string
  error?: boolean
  success?: boolean
  className?: string
  onUpload?: (file: File) => Promise<string>
}

const ImageUpload = React.forwardRef<HTMLDivElement, ImageUploadProps>(
  (
    {
      value,
      onChange,
      usage,
      recommendedWidth: propWidth,
      recommendedHeight: propHeight,
      recommendedSize,
      maxSizeMB = 5,
      label,
      error,
      success,
      className,
      onUpload,
      ...props
    },
    ref
  ) => {
    const preset = usage ? IMAGE_USAGE_PRESETS[usage] : null
    let width = propWidth ?? preset?.width ?? 1200
    let height = propHeight ?? preset?.height ?? 1200
    if (recommendedSize) {
      const [w, h] = recommendedSize.split("x").map(Number)
      if (!isNaN(w) && !isNaN(h)) {
        width = w
        height = h
      }
    }
    const usageLabel = preset?.label

    const [preview, setPreview] = useState<string | null>(value ?? null)
    const [uploading, setUploading] = useState(false)
    const [uploadError, setUploadError] = useState<string | null>(null)

    useEffect(() => {
      setPreview(value ?? null)
    }, [value])

    const onDrop = useCallback(
      async (acceptedFiles: File[]) => {
        const file = acceptedFiles[0]
        if (!file) return
        if (file.size > maxSizeMB * 1024 * 1024) {
          setUploadError(`حجم فایل باید کمتر از ${maxSizeMB} مگابایت باشد`)
          return
        }
        if (!file.type.startsWith("image/")) {
          setUploadError("فقط فایل‌های تصویری مجاز هستند")
          return
        }
        setUploadError(null)
        setUploading(true)
        const reader = new FileReader()
        reader.onload = async (e) => {
          const result = e.target?.result as string
          setPreview(result)
          if (onUpload) {
            try {
              const url = await onUpload(file)
              onChange?.(url)
            } catch {
              setUploadError("خطا در آپلود تصویر. لطفا دوباره تلاش کنید.")
              setPreview(null)
            }
          } else {
            onChange?.(result)
          }
          setUploading(false)
        }
        reader.readAsDataURL(file)
      },
      [onUpload, onChange, maxSizeMB]
    )

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
      onDrop,
      accept: { "image/*": [".png", ".jpg", ".jpeg", ".webp", ".gif"] },
      maxFiles: 1,
      disabled: uploading,
    })

    const handleRemove = () => {
      setPreview(null)
      onChange?.(null)
      setUploadError(null)
    }

    return (
      <div className={cn("w-full space-y-3", className)} ref={ref} {...props}>
        {label && (
          <label className="label text-slate-300 block mb-2">{label}</label>
        )}

        <div className="rounded-lg border border-bronze-500/20 bg-dark-200/50 p-3">
          <p className="text-xs text-slate-400">
            {usageLabel && (
              <span className="text-slate-300">{usageLabel}: </span>
            )}
            <span className="text-bronze-400/90">
              بهترین اندازه برای آپلود:{" "}
              <strong>
                {width.toLocaleString()} × {height.toLocaleString()}
              </strong>{" "}
              پیکسل
            </span>
          </p>
        </div>

        {preview ? (
          <div className="space-y-3">
            <div className="relative group">
              <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-dark-200">
                <div
                  className="relative max-h-[280px] flex items-center justify-center bg-dark-900/50"
                  style={{ aspectRatio: `${width} / ${height}` }}
                >
                  <img
                    src={preview}
                    alt="Preview"
                    className="w-full h-full object-contain"
                  />
                  {uploading && (
                    <div className="absolute inset-0 bg-dark-900/80 flex items-center justify-center">
                      <Loader2 className="w-8 h-8 text-bronze-400 animate-spin" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleRemove}
                    disabled={uploading}
                    className="absolute top-2 left-2 p-2 rounded-full bg-dark-900/90 text-slate-300 hover:text-red-400 opacity-0 group-hover:opacity-100 disabled:opacity-0 transition-opacity"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            {...getRootProps()}
            className={cn(
              "rounded-xl border-2 border-dashed min-h-[160px] flex flex-col items-center justify-center p-4 cursor-pointer transition-all",
              "hover:border-bronze-500 hover:bg-bronze-500/5",
              isDragActive && "border-bronze-500 bg-bronze-500/10",
              error && "border-error-500 bg-error-500/5",
              success && "border-success-500 bg-success-500/5",
              uploading && "opacity-50 cursor-not-allowed"
            )}
          >
            <input {...getInputProps()} />
            <Upload className="w-8 h-8 text-bronze-400/80 mb-2" />
            <p className="text-sm text-slate-300">
              {isDragActive ? "رها کنید" : "تصویر را بکشید یا کلیک کنید"}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              PNG, JPG, WEBP — حداکثر {maxSizeMB} مگابایت
            </p>
          </div>
        )}

        {uploadError && (
          <div className="flex items-center gap-2 text-sm text-error-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>
    )
  }
)
ImageUpload.displayName = "ImageUpload"

export { ImageUpload }
