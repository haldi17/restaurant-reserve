import { NextRequest, NextResponse } from "next/server"

/**
 * Reverse geocode: lat,lng -> short address string.
 * Uses OpenStreetMap Nominatim (no API key). Respect rate limits (1 req/sec).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const lat = searchParams.get("lat")
    const lng = searchParams.get("lng")
    if (lat == null || lng == null) {
      return NextResponse.json({ error: "lat and lng required" }, { status: 400 })
    }
    const latNum = parseFloat(lat)
    const lngNum = parseFloat(lng)
    if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      return NextResponse.json({ error: "Invalid lat or lng" }, { status: 400 })
    }

    const url = new URL("https://nominatim.openstreetmap.org/reverse")
    url.searchParams.set("lat", String(latNum))
    url.searchParams.set("lon", String(lngNum))
    url.searchParams.set("format", "json")
    url.searchParams.set("addressdetails", "1")

    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "CavoNext-App/1.0" },
    })
    if (!res.ok) {
      return NextResponse.json({ error: "Geocode request failed" }, { status: 502 })
    }
    const data = (await res.json()) as {
      address?: {
        road?: string
        neighbourhood?: string
        suburb?: string
        city?: string
        state?: string
        country?: string
      }
      display_name?: string
    }
    const addr = data?.address
    const parts: string[] = []
    if (addr?.road) parts.push(addr.road)
    if (addr?.neighbourhood) parts.push(addr.neighbourhood)
    else if (addr?.suburb) parts.push(addr.suburb)
    if (addr?.city) parts.push(addr.city)
    if (addr?.state && addr.state !== addr?.city) parts.push(addr.state)
    if (addr?.country) parts.push(addr.country)
    const shortAddress = parts.length > 0 ? parts.join("، ") : (data?.display_name ?? "")
    return NextResponse.json({ address: shortAddress })
  } catch (e: any) {
    console.error("[GET /api/geocode/reverse]", e)
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
