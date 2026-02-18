import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

const DEFAULT_GALLERY = {
  enabled: true,
  title: "فضای کاوو لانژ",
  subtitle: "لحظاتی از تجربه‌های به یاد ماندنی",
  items: [
    { caption: "شب‌های شمع‌افروز", image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800" },
    { caption: "غذاخوری خصوصی", image: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800" },
    { caption: "میز سرآشپز", image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800" },
    { caption: "فضای VIP", image: "https://images.unsplash.com/photo-1555396273-3672a3f7d3a4?w=800" },
  ],
}

export async function GET() {
  try {
    const setting = await prisma.appSettings.findUnique({
      where: { key: "home_gallery" },
    })

    if (!setting || !setting.value || typeof setting.value !== "object") {
      return NextResponse.json({ gallery: DEFAULT_GALLERY })
    }

    const value = setting.value as { enabled?: boolean; title?: string; subtitle?: string; items?: Array<{ caption: string; image: string }> }
    const gallery = {
      enabled: value.enabled ?? DEFAULT_GALLERY.enabled,
      title: value.title ?? DEFAULT_GALLERY.title,
      subtitle: value.subtitle ?? DEFAULT_GALLERY.subtitle,
      items: Array.isArray(value.items) && value.items.length > 0
        ? value.items.filter((i) => i && typeof i.caption === "string" && typeof i.image === "string")
        : DEFAULT_GALLERY.items,
    }

    return NextResponse.json({ gallery })
  } catch (error) {
    console.error("Get home gallery error:", error)
    return NextResponse.json({ gallery: DEFAULT_GALLERY })
  }
}
