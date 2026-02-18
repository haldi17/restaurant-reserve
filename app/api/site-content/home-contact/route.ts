import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

const DEFAULT_CONTACT = {
  enabled: true,
  title: "تماس با ما",
  description: "ما منتظر میزبانی شما در فضایی لوکس و به یاد ماندنی هستیم",
  address: "تهران، خیابان ولیعصر، پلاک 123",
  phone: "021-12345678",
  workingHours: {
    weekdays: "یکشنبه تا پنج‌شنبه: 19:00 - 02:00",
    weekends: "جمعه و شنبه: 20:00 - 03:00",
  },
  instagramUrl: "https://instagram.com",
  instagramText: "اینستاگرام کاوو لانژ",
}

export async function GET() {
  try {
    const setting = await prisma.appSettings.findUnique({
      where: { key: "home_contact" },
    })

    if (!setting || !setting.value || typeof setting.value !== "object") {
      return NextResponse.json({ contact: DEFAULT_CONTACT })
    }

    const value = setting.value as {
      enabled?: boolean
      title?: string
      description?: string
      address?: string
      phone?: string
      workingHours?: { weekdays?: string; weekends?: string }
      instagramUrl?: string
      instagramText?: string
    }
    const contact = {
      enabled: value.enabled ?? DEFAULT_CONTACT.enabled,
      title: value.title ?? DEFAULT_CONTACT.title,
      description: value.description ?? DEFAULT_CONTACT.description,
      address: value.address ?? DEFAULT_CONTACT.address,
      phone: value.phone ?? DEFAULT_CONTACT.phone,
      workingHours: {
        weekdays: value.workingHours?.weekdays ?? DEFAULT_CONTACT.workingHours.weekdays,
        weekends: value.workingHours?.weekends ?? DEFAULT_CONTACT.workingHours.weekends,
      },
      instagramUrl: value.instagramUrl ?? DEFAULT_CONTACT.instagramUrl,
      instagramText: value.instagramText ?? DEFAULT_CONTACT.instagramText,
    }

    return NextResponse.json({ contact })
  } catch (error) {
    console.error("Get home contact error:", error)
    return NextResponse.json({ contact: DEFAULT_CONTACT })
  }
}
