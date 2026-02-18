import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

const DEFAULT_TESTIMONIALS = {
  enabled: true,
  title: "نظرات مهمانان",
  items: [
    {
      name: "سارا احمدی",
      role: "مهمان VIP",
      quote: "بهترین تجربه غذاخوری که تا به حال داشتم. هر جزئیات عالی بود.",
      rating: 5,
    },
    {
      name: "علی رضایی",
      role: "مشتری دائمی",
      quote: "فضای لوکس، غذاهای خارق‌العاده و سرویس بی‌نظیر.",
      rating: 5,
    },
    {
      name: "مریم کریمی",
      role: "منتقد غذا",
      quote: "کاوو لانژ تعریف جدیدی از تجربه رستوران ارائه می‌دهد.",
      rating: 5,
    },
  ],
}

export async function GET() {
  try {
    const setting = await prisma.appSettings.findUnique({
      where: { key: "home_testimonials" },
    })

    if (!setting || !setting.value || typeof setting.value !== "object") {
      return NextResponse.json({ testimonials: DEFAULT_TESTIMONIALS })
    }

    const value = setting.value as {
      enabled?: boolean
      title?: string
      items?: Array<{ name: string; role: string; quote: string; rating: number }>
    }
    const testimonials = {
      enabled: value.enabled ?? DEFAULT_TESTIMONIALS.enabled,
      title: value.title ?? DEFAULT_TESTIMONIALS.title,
      items: Array.isArray(value.items) && value.items.length > 0
        ? value.items.filter(
            (i) =>
              i &&
              typeof i.name === "string" &&
              typeof i.role === "string" &&
              typeof i.quote === "string" &&
              typeof i.rating === "number"
          )
        : DEFAULT_TESTIMONIALS.items,
    }

    return NextResponse.json({ testimonials })
  } catch (error) {
    console.error("Get home testimonials error:", error)
    return NextResponse.json({ testimonials: DEFAULT_TESTIMONIALS })
  }
}
