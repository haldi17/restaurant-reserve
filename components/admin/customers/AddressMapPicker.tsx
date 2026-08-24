"use client"

import React, { useCallback, useEffect, useRef, useState } from "react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import axios from "axios"

const TEHRAN_LAT = 35.6892
const TEHRAN_LNG = 51.389

// Leaflet CSS must be loaded for map tiles and layout; marker icon paths break in Next.js
const LEAFLET_ICON_URL = "https://unpkg.com/leaflet@1.9.4/dist/images"

export interface AddressMapPickerProps {
  latitude: number | null
  longitude: number | null
  onLatLngChange: (lat: number | null, lng: number | null) => void
  onAddressSuggest?: (address: string) => void
  className?: string
  height?: number
}

/**
 * Renders a map (OSM via Leaflet when available); on click/drag updates lat/lng
 * and triggers reverse geocode; suggests address string to parent.
 * Parent shows editable address text field.
 */
export function AddressMapPicker({
  latitude,
  longitude,
  onLatLngChange,
  onAddressSuggest,
  className,
  height = 320,
}: AddressMapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapError, setMapError] = useState(false)
  const [loading, setLoading] = useState(false)
  const mapRef = useRef<{ setLatLng: (lat: number, lng: number) => void; invalidateSize: () => void; destroy: () => void } | null>(null)

  const fetchAddress = useCallback(
    async (lat: number, lng: number) => {
      if (!onAddressSuggest) return
      setLoading(true)
      try {
        const res = await axios.get("/api/geocode/reverse", { params: { lat, lng } })
        const addr = res.data?.address
        if (typeof addr === "string" && addr) onAddressSuggest(addr)
      } catch {
        // ignore
      } finally {
        setLoading(false)
      }
    },
    [onAddressSuggest]
  )

  useEffect(() => {
    let cancelled = false
    const lat = latitude ?? TEHRAN_LAT
    const lng = longitude ?? TEHRAN_LNG

    const init = async () => {
      if (typeof document === "undefined") return
      // Load Leaflet CSS so map and tiles render correctly
      const existing = document.querySelector('link[href*="leaflet.css"]')
      if (!existing) {
        const link = document.createElement("link")
        link.rel = "stylesheet"
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        link.crossOrigin = "anonymous"
        document.head.appendChild(link)
      }

      const L = await import("leaflet")
      if (cancelled || !containerRef.current) return

      // Fix default marker icon (broken in Next/webpack: images path is wrong)
      const DefaultIcon = L.default.Icon.Default
      if (DefaultIcon && !(DefaultIcon as unknown as { _fixed?: boolean })._fixed) {
        delete (DefaultIcon.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl
        DefaultIcon.mergeOptions({
          iconRetinaUrl: `${LEAFLET_ICON_URL}/marker-icon-2x.png`,
          iconUrl: `${LEAFLET_ICON_URL}/marker-icon.png`,
          shadowUrl: `${LEAFLET_ICON_URL}/marker-shadow.png`,
        })
        ;(DefaultIcon as unknown as { _fixed?: boolean })._fixed = true
      }

      const map = L.default.map(containerRef.current).setView([lat, lng], 13)
      L.default.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
      }).addTo(map)

      const marker = L.default.marker([lat, lng], { draggable: true }).addTo(map)
      marker.on("dragend", () => {
        const pos = marker.getLatLng()
        onLatLngChange(pos.lat, pos.lng)
        fetchAddress(pos.lat, pos.lng)
      })
      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        marker.setLatLng(e.latlng)
        onLatLngChange(e.latlng.lat, e.latlng.lng)
        fetchAddress(e.latlng.lat, e.latlng.lng)
      })

      mapRef.current = {
        setLatLng: (newLat: number, newLng: number) => {
          marker.setLatLng([newLat, newLng])
          map.setView([newLat, newLng])
        },
        invalidateSize: () => map.invalidateSize(),
        destroy: () => {
          map.remove()
          mapRef.current = null
        },
      }
      setMapReady(true)
      // Container may have 0 size when inside a dialog; recalc after layout
      requestAnimationFrame(() => {
        mapRef.current?.invalidateSize()
      })
      setTimeout(() => mapRef.current?.invalidateSize(), 150)
    }

    init().catch(() => setMapError(true))

    return () => {
      cancelled = true
      mapRef.current?.destroy()
      mapRef.current = null
      setMapReady(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mapReady || !mapRef.current) return
    const lat = latitude ?? TEHRAN_LAT
    const lng = longitude ?? TEHRAN_LNG
    mapRef.current.setLatLng(lat, lng)
  }, [mapReady, latitude, longitude])

  // When container is resized or becomes visible (e.g. dialog opened), recalc map size
  useEffect(() => {
    if (!mapReady || !mapRef.current || !containerRef.current) return
    const el = containerRef.current
    const ro = new ResizeObserver(() => {
      mapRef.current?.invalidateSize()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [mapReady])

  if (mapError) {
    return (
      <div className={className}>
        <Label className="text-slate-300 mb-1 block">موقعیت (عرض و طول جغرافیایی)</Label>
        <p className="text-slate-500 text-sm mb-2">برای نمایش نقشه، پکیج leaflet را نصب کنید: npm install leaflet react-leaflet</p>
        <div className="flex gap-2 flex-wrap">
          <input
            type="number"
            step="any"
            placeholder="عرض (مثلاً 35.68)"
            value={latitude ?? ""}
            onChange={(e) => onLatLngChange(e.target.value ? parseFloat(e.target.value) : null, longitude)}
            className="rounded-lg border border-slate-600 bg-dark-200 px-3 py-2 text-slate-100 w-32"
          />
          <input
            type="number"
            step="any"
            placeholder="طول (مثلاً 51.38)"
            value={longitude ?? ""}
            onChange={(e) => onLatLngChange(latitude, e.target.value ? parseFloat(e.target.value) : null)}
            className="rounded-lg border border-slate-600 bg-dark-200 px-3 py-2 text-slate-100 w-32"
          />
          {onAddressSuggest && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => latitude != null && longitude != null && fetchAddress(latitude, longitude)}
              disabled={latitude == null || longitude == null || loading}
            >
              {loading ? "در حال دریافت..." : "دریافت آدرس"}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      <Label className="text-slate-300 mb-1 block">موقعیت روی نقشه</Label>
      <div
        ref={containerRef}
        className="rounded-xl border-2 border-slate-600 overflow-hidden bg-dark-200 w-full [&_.leaflet-container]:z-0"
        style={{ height: `${height}px`, width: "100%", minHeight: `${height}px`, direction: "ltr" }}
      />
      {loading && (
        <p className="text-sm text-slate-400 mt-1">در حال دریافت آدرس...</p>
      )}
      <p className="text-xs text-slate-500 mt-1">روی نقشه کلیک یا مارکر را جابه‌جا کنید؛ آدرس پیشنهادی در کادر آدرس قابل ویرایش است.</p>
    </div>
  )
}
