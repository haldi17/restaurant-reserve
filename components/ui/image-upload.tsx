"use client";

import * as React from "react";
import { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import {
  Upload,
  X,
  Check,
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  Smartphone,
  Monitor,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface ImageUploadProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onChange"
> {
  value?: string | null;
  onChange?: (url: string | null) => void;
  aspectRatio?: number | string; // width/height ratio (e.g., 0.71 for 5:7) or string like "16/9"
  recommendedWidth?: number;
  recommendedHeight?: number;
  recommendedSize?: string; // Convenience prop like "1200x675"
  maxSizeMB?: number;
  label?: string;
  error?: boolean;
  success?: boolean;
  className?: string;
  onUpload?: (file: File) => Promise<string>; // Upload function that returns URL
  /** When true, desktop and mobile previews use the same aspect ratio (no different cropping). Best for square (e.g. 500x500) category/item images. */
  sameAspectDesktopMobile?: boolean;
}

const ImageUpload = React.forwardRef<HTMLDivElement, ImageUploadProps>(
  (
    {
      value,
      onChange,
      aspectRatio = 0.8, // Flexible ratio that works for both (4:5)
      recommendedWidth = 1200,
      recommendedHeight = 1500,
      recommendedSize,
      maxSizeMB = 5,
      label,
      error,
      success,
      className,
      onUpload,
      sameAspectDesktopMobile = false,
      ...props
    },
    ref,
  ) => {
    // Parse aspectRatio if it's a string like "16/9"
    const parsedAspectRatio =
      typeof aspectRatio === "string"
        ? aspectRatio.includes("/")
          ? (() => {
              const [w, h] = aspectRatio.split("/").map(Number);
              return !isNaN(w) && !isNaN(h) && h !== 0 ? w / h : 0.8;
            })()
          : parseFloat(aspectRatio) || 0.8
        : aspectRatio;

    // Parse recommendedSize if provided (e.g., "1200x675")
    let finalRecommendedWidth = recommendedWidth;
    let finalRecommendedHeight = recommendedHeight;
    if (recommendedSize) {
      const [width, height] = recommendedSize.split("x").map(Number);
      if (!isNaN(width) && !isNaN(height)) {
        finalRecommendedWidth = width;
        finalRecommendedHeight = height;
      }
    }
    const [preview, setPreview] = useState<string | null>(value || null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [imageInfo, setImageInfo] = useState<{
      width: number;
      height: number;
      ratio: number;
      isValid: boolean;
    } | null>(null);
    const [showDevicePreviews, setShowDevicePreviews] = useState(false);

    // Desktop ratio: 5:7 (0.714), Mobile ratio: ~1:1.2 (0.833). When sameAspectDesktopMobile, both use parsedAspectRatio.
    const desktopRatio = sameAspectDesktopMobile ? parsedAspectRatio : 5 / 7;
    const mobileRatio = sameAspectDesktopMobile ? parsedAspectRatio : 1 / 1.2;

    const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const ratio = width / height;
      const isValid = sameAspectDesktopMobile
        ? Math.abs(ratio - parsedAspectRatio) <= Math.max(0.05, parsedAspectRatio * 0.05)
        : ratio >= 0.7 && ratio <= 0.9;

      setImageInfo({ width, height, ratio, isValid });
      setShowDevicePreviews(true);
    };

    const onDrop = useCallback(
      async (acceptedFiles: File[]) => {
        const file = acceptedFiles[0];
        if (!file) return;

        // Validate file size
        if (file.size > maxSizeMB * 1024 * 1024) {
          setUploadError(`حجم فایل باید کمتر از ${maxSizeMB} مگابایت باشد`);
          return;
        }

        // Validate file type
        if (!file.type.startsWith("image/")) {
          setUploadError("فقط فایل‌های تصویری مجاز هستند");
          return;
        }

        setUploadError(null);
        setUploading(true);

        // Create preview first
        const reader = new FileReader();
        reader.onload = async (e) => {
          const result = e.target?.result as string;
          setPreview(result);

          // Upload if upload function provided
          if (onUpload) {
            try {
              const url = await onUpload(file);
              onChange?.(url);
              setUploading(false);
            } catch (err) {
              setUploadError("خطا در آپلود تصویر. لطفا دوباره تلاش کنید.");
              setUploading(false);
              setPreview(null);
            }
          } else {
            // If no upload function, just use the preview
            onChange?.(result);
            setUploading(false);
          }
        };
        reader.readAsDataURL(file);
      },
      [onUpload, onChange, maxSizeMB],
    );

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
      onDrop,
      accept: {
        "image/*": [".png", ".jpg", ".jpeg", ".webp", ".gif"],
      },
      maxFiles: 1,
      disabled: uploading,
    });

    const handleRemove = () => {
      setPreview(null);
      setImageInfo(null);
      setShowDevicePreviews(false);
      onChange?.(null);
      setUploadError(null);
    };

    const formatRatio = (ratio: number) => {
      if (ratio < 1) {
        return `1:${(1 / ratio).toFixed(2)}`;
      }
      return `${ratio.toFixed(2)}:1`;
    };

    return (
      <div className={cn("w-full space-y-4", className)} ref={ref} {...props}>
        {label && (
          <label className="label text-slate-300 block mb-2">{label}</label>
        )}

        {/* Compact Info Card */}
        <div className="glass-light rounded-lg border border-bronze-500/20 p-2.5 mb-3 relative overflow-hidden">
          <div className="relative flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-bronze-400 shrink-0" />
            <span className="text-slate-300">
              {sameAspectDesktopMobile ? "نسبت پیشنهادی (دسکتاپ و موبایل یکسان):" : "نسبت پیشنهادی:"}
            </span>
            {sameAspectDesktopMobile ? (
              <span className="text-bronze-400 font-medium">
                {parsedAspectRatio === 1 ? "1:1 (مربعی)" : `${parsedAspectRatio.toFixed(2)}`}
              </span>
            ) : (
              <span className="text-bronze-400 font-medium">0.7 - 0.9</span>
            )}
            <span className="text-slate-500">
              (مثال: {finalRecommendedWidth.toLocaleString()} ×{" "}
              {finalRecommendedHeight.toLocaleString()} پیکسل)
            </span>
          </div>
        </div>

        {preview ? (
          <div className="space-y-4">
            {/* Main Preview */}
            <div className="relative group">
              <div className="relative rounded-2xl overflow-hidden border-2 border-slate-700 bg-dark-200 shadow-luxury">
                <div
                  className={cn(
                    "relative max-h-[300px]",
                    sameAspectDesktopMobile ? "" : "aspect-[3/4]",
                  )}
                  style={sameAspectDesktopMobile ? { aspectRatio: String(parsedAspectRatio) } : undefined}
                >
                  <img
                    src={preview}
                    alt="Preview"
                    onLoad={handleImageLoad}
                    className={cn(
                      "w-full h-full object-cover transition-all duration-500",
                      imageInfo && !imageInfo.isValid && "opacity-70",
                    )}
                  />

                  {/* Flexible Aspect Ratio Guide */}
                  <div className="absolute inset-0 pointer-events-none">
                    <div
                      className="absolute inset-0 border-2 border-dashed border-bronze-400/40"
                      style={{
                        aspectRatio: String(sameAspectDesktopMobile ? parsedAspectRatio : 0.8),
                        margin: "auto",
                        maxWidth: "90%",
                        maxHeight: "90%",
                      }}
                    />
                  </div>

                  {/* Uploading Overlay */}
                  {uploading && (
                    <div className="absolute inset-0 bg-dark-900/90 backdrop-blur-sm flex items-center justify-center z-10">
                      <div className="text-center">
                        <Loader2 className="w-10 h-10 text-bronze-400 animate-spin mx-auto mb-3" />
                        <p className="text-sm font-medium text-slate-200">
                          در حال آپلود...
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          لطفا صبر کنید
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Remove Button */}
                  <button
                    onClick={handleRemove}
                    disabled={uploading}
                    className="absolute top-4 left-4 p-2.5 rounded-full bg-dark-900/95 backdrop-blur-md text-slate-300 hover:text-red-400 hover:bg-red-500/20 transition-all duration-200 opacity-0 group-hover:opacity-100 disabled:opacity-0 z-20 shadow-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  {/* Image Info Badge */}
                  {imageInfo && (
                    <div
                      className={cn(
                        "absolute bottom-4 left-4 px-4 py-2 rounded-xl backdrop-blur-md text-xs font-semibold transition-all duration-200 shadow-lg",
                        imageInfo.isValid
                          ? "bg-success-500/20 text-success-300 border border-success-500/40"
                          : "bg-warning-500/20 text-warning-300 border border-warning-500/40",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        {imageInfo.isValid ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <AlertCircle className="w-4 h-4" />
                        )}
                        <span>
                          {imageInfo.width.toLocaleString()} ×{" "}
                          {imageInfo.height.toLocaleString()}
                        </span>
                        <span className="opacity-70">
                          ({formatRatio(imageInfo.ratio)})
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Device Previews - Compact version */}
              {showDevicePreviews && imageInfo && (
                <div className="mt-4 grid grid-cols-2 gap-3 animate-fade-in">
                  {/* Mobile Preview */}
                  <div className="glass-light rounded-lg border border-blue-500/20 p-2.5">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Smartphone className="w-3 h-3 text-blue-400" />
                      <span className="text-[10px] font-semibold text-slate-300">
                        موبایل
                      </span>
                    </div>
                    <div className="relative bg-dark-900 rounded-lg p-2 shadow-inner">
                      <div
                        className="rounded overflow-hidden border border-slate-700"
                        style={{ aspectRatio: String(mobileRatio) }}
                      >
                        <img
                          src={preview}
                          alt="Mobile preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div
                        className={cn(
                          "absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-medium",
                          imageInfo.isValid
                            ? "bg-success-500/20 text-success-300 border border-success-500/30"
                            : "bg-warning-500/20 text-warning-300 border border-warning-500/30",
                        )}
                      >
                        {imageInfo.isValid ? "✓" : "⚠"}
                      </div>
                    </div>
                  </div>

                  {/* Desktop Preview */}
                  <div className="glass-light rounded-lg border border-bronze-500/20 p-2.5">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Monitor className="w-3 h-3 text-bronze-400" />
                      <span className="text-[10px] font-semibold text-slate-300">
                        دسکتاپ
                      </span>
                    </div>
                    <div className="relative bg-dark-900 rounded-lg p-2 shadow-inner">
                      <div
                        className="rounded overflow-hidden border border-slate-700"
                        style={{ aspectRatio: String(desktopRatio) }}
                      >
                        <img
                          src={preview}
                          alt="Desktop preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div
                        className={cn(
                          "absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-medium",
                          imageInfo.isValid
                            ? "bg-success-500/20 text-success-300 border border-success-500/30"
                            : "bg-warning-500/20 text-warning-300 border border-warning-500/30",
                        )}
                      >
                        {imageInfo.isValid ? "✓" : "⚠"}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Warning Message - Compact */}
              {imageInfo && !imageInfo.isValid && (
                <div className="mt-3 p-3 rounded-lg bg-warning-500/10 border border-warning-500/30 animate-fade-in">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-warning-400 mt-0.5 shrink-0" />
                    <div className="text-xs text-warning-200">
                      <div className="font-semibold mb-1">
                        نسبت تصویر نیاز به تنظیم دارد
                      </div>
                      <div className="text-warning-300/80">
                        {sameAspectDesktopMobile ? (
                          <>
                            نسبت باید نزدیک به{" "}
                            <span className="text-warning-200 font-medium">
                              {parsedAspectRatio === 1 ? "1:1 (مربعی)" : parsedAspectRatio.toFixed(2)}
                            </span>{" "}
                            باشد (مثال: {finalRecommendedWidth} × {finalRecommendedHeight})
                          </>
                        ) : (
                          <>
                            نسبت باید بین{" "}
                            <span className="text-warning-200 font-medium">
                              0.7 تا 0.9
                            </span>{" "}
                            باشد (مثال: 1200 × 1500)
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            {...getRootProps()}
            className={cn(
              "relative rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer group",
              "hover:border-bronze-500 hover:bg-bronze-500/5 hover:shadow-bronze-glow",
              isDragActive &&
                "border-bronze-500 bg-bronze-500/10 scale-[1.01] shadow-bronze-glow-lg",
              error && "border-error-500 bg-error-50/5",
              success && "border-success-500 bg-success-50/5",
              uploading && "opacity-50 cursor-not-allowed",
            )}
          >
            <input {...getInputProps()} />
            <div className="min-h-[200px] max-h-[300px] flex flex-col items-center justify-center p-4">
              {/* Animated Upload Icon */}
              <div
                className={cn(
                  "mb-3 p-2.5 rounded-lg bg-gradient-bronze transition-all duration-300 shadow-bronze-glow",
                  "group-hover:scale-105 group-hover:shadow-bronze-glow-lg group-hover:rotate-2",
                  isDragActive && "scale-105 rotate-3",
                )}
              >
                <Upload className="w-7 h-7 text-dark-900" />
              </div>

              <div className="text-center space-y-1">
                <p className="text-sm font-bold text-slate-200">
                  {isDragActive
                    ? "رها کنید!"
                    : "تصویر را اینجا بکشید یا کلیک کنید"}
                </p>
                <p className="text-xs text-slate-400">
                  PNG, JPG, WEBP تا {maxSizeMB} مگابایت
                </p>
                <div className="flex items-center justify-center gap-2 mt-2 text-xs text-slate-500">
                  <div className="flex items-center gap-1">
                    <Smartphone className="w-3 h-3 text-blue-400" />
                    <span>موبایل</span>
                  </div>
                  <div className="w-px h-3 bg-slate-700" />
                  <div className="flex items-center gap-1">
                    <Monitor className="w-3 h-3 text-bronze-400" />
                    <span>دسکتاپ</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error Message */}
        {uploadError && (
          <div className="p-4 rounded-xl bg-error-500/10 border border-error-500/30 animate-fade-in">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-error-400 shrink-0" />
              <p className="text-sm text-error-300 font-medium">
                {uploadError}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
ImageUpload.displayName = "ImageUpload";

export { ImageUpload };
