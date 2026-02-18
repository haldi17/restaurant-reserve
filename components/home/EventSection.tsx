"use client"

import { useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import gsap from "gsap"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export function EventSection() {
  const containerRef = useRef<HTMLDivElement | null>(null)

  const { data: eventData } = useQuery({
    queryKey: ["public", "active-event"],
    queryFn: async () => {
      const response = await axios.get("/api/events?active=1")
      return response.data.event
    },
  })

  // Fetch available tables count for the event
  const { data: capacityData } = useQuery({
    queryKey: ["event-capacity", eventData?.id],
    queryFn: async () => {
      if (!eventData?.id) return null
      const response = await axios.get(`/api/events/${eventData.id}/capacity`)
      return response.data
    },
    enabled: !!eventData?.id,
  })

  useEffect(() => {
    if (!containerRef.current) return

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out", duration: 1 } })

      tl.fromTo(
        "[data-animate='eyebrow']",
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7 }
      )
        .fromTo(
          "[data-animate='title']",
          { y: 28, opacity: 0 },
          { y: 0, opacity: 1, duration: 1.1 },
          "-=0.3"
        )
        .fromTo(
          "[data-animate='subtitle']",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1 },
          "-=0.6"
        )
        .fromTo(
          "[data-animate='body']",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1 },
          "-=0.5"
        )
        .fromTo(
          "[data-animate='meta']",
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1 },
          "-=0.4"
        )
        .fromTo(
          "[data-animate='menu']",
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1 },
          "-=0.4"
        )
        .fromTo(
          "[data-animate='cta']",
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1 },
          "-=0.35"
        )
        .fromTo(
          "[data-animate='image-frame']",
          { scale: 0.94, opacity: 0 },
          { scale: 1, opacity: 1, duration: 1.2 },
          "-=0.9"
        )
        .fromTo(
          "[data-animate='image-glow']",
          { opacity: 0 },
          { opacity: 1, duration: 1 },
          "-=0.9"
        )

      const floaters = gsap.utils.toArray<HTMLElement>("[data-float]")
      floaters.forEach((el, index) => {
        gsap.to(el, {
          y: index % 2 === 0 ? -14 : 16,
          x: index % 3 === 0 ? 10 : -8,
          duration: 6 + index,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        })
      })
    }, containerRef)

    return () => ctx.revert()
  }, [eventData])

  if (!eventData) {
    return null
  }

  const title = eventData.heroTitle || eventData.name
  const subtitle = eventData.heroSubtitle || "شب ویژه کاوو لانژ"
  const description = eventData.description || "رزرو محدود، اجرای زنده، منوی اختصاصی."
  const imageUrl = eventData.imageUrl || "https://images.unsplash.com/photo-1521017432531-fbd92d768814?q=80&w=1400&auto=format&fit=crop"
  const ctaLabel = eventData.ctaLabel || "رزرو میز برای این رویداد"
  const ctaHref = eventData.ctaHref || "/reservation"

  return (
    <section ref={containerRef} className="section-spacing relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div data-float className="absolute -top-24 right-10 h-64 w-64 rounded-full bg-gradient-radial-bronze blur-3xl opacity-30" />
        <div data-float className="absolute bottom-10 -left-16 h-72 w-72 rounded-full bg-gradient-radial-blue blur-3xl opacity-30" />
        <div data-float className="absolute top-1/2 right-1/2 h-48 w-48 rounded-full bg-gradient-radial-bronze blur-2xl opacity-20" />
      </div>
      <div className="container-wide max-w-6xl relative z-10">
        <Card variant="glass" className="glass-premium shadow-luxury overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Content */}
            <div className="lg:col-span-7 p-8 lg:p-12 flex flex-col justify-center">
              <div
                data-animate="eyebrow"
                className="inline-flex items-center gap-3 mb-6"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-bronze-500 animate-pulse" />
                <span className="label text-bronze-300 tracking-[0.3em]">رویداد ویژه</span>
                <span className="h-px flex-1 bg-gradient-to-l from-bronze-500/50 to-transparent" />
              </div>

              <h2 data-animate="title" className="h1-persian text-gradient-luxury mb-4">
                {title}
              </h2>

              <p data-animate="subtitle" className="h3-persian text-slate-200 mb-4">
                {subtitle}
              </p>

              <p data-animate="body" className="body-large text-slate-400 mb-8">
                {description}
              </p>

              <div data-animate="meta" className="flex flex-wrap gap-3 mb-8">
                {capacityData && capacityData.availableTables > 0 && (
                  <span className="rounded-full border border-bronze-500/30 bg-bronze-500/10 px-4 py-2 text-xs text-bronze-300 backdrop-blur font-semibold">
                    فقط {capacityData.availableTables} میز باقی مانده
                  </span>
                )}
                {[
                  capacityData && capacityData.availableTables > 0 ? null : "ظرفیت محدود",
                  "اجرای زنده",
                  "منوی اختصاصی",
                  "VIP تجربه",
                ].filter(Boolean).map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-300 backdrop-blur"
                  >
                    {item}
                  </span>
                ))}
              </div>

              <div data-animate="menu" className="mb-10">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs text-slate-500">منو امضا</span>
                  <span className="h-px flex-1 bg-gradient-to-l from-blue-500/40 to-transparent" />
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm text-slate-300">
                  <span className="rounded-xl bg-dark-200/60 px-4 py-3 border border-white/5">
                    کوکتل‌های امضا
                  </span>
                  <span className="rounded-xl bg-dark-200/60 px-4 py-3 border border-white/5">
                    استیک طلایی
                  </span>
                  <span className="rounded-xl bg-dark-200/60 px-4 py-3 border border-white/5">
                    پاستا ترافل
                  </span>
                  <span className="rounded-xl bg-dark-200/60 px-4 py-3 border border-white/5">
                    دسرهای آتشین
                  </span>
                </div>
              </div>

              <div data-animate="cta" className="flex flex-wrap items-center gap-4">
                <Link href={ctaHref}>
                  <Button size="lg" className="shadow-bronze-premium">
                    {ctaLabel}
                  </Button>
                </Link>
                <span className="text-slate-500 text-sm">
                  تاریخ: {new Date(eventData.date).toLocaleDateString("fa-IR")}
                </span>
              </div>
            </div>

            {/* Image */}
            <div className="lg:col-span-5 relative min-h-[420px] md:min-h-[520px] lg:min-h-[640px]">
              <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/10 via-transparent to-blue-500/10" />
              <div className="absolute inset-0 p-4 md:p-6 lg:p-8">
                <div
                  data-animate="image-frame"
                  className="h-full w-full rounded-3xl overflow-hidden shadow-bronze-premium relative"
                >
                  <div
                    data-animate="image-glow"
                    className="absolute -inset-12 bg-gradient-to-br from-bronze-500/20 via-transparent to-blue-500/20 blur-2xl opacity-60"
                  />
                  <img
                    src={imageUrl}
                    alt={title}
                    className="relative z-10 h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-900/70 via-transparent to-transparent" />
                  <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between rounded-2xl border border-white/10 bg-dark-900/40 px-4 py-3 backdrop-blur">
                    <span className="text-xs text-slate-300">شب طلایی کاوو لانژ</span>
                    <span className="text-xs text-bronze-300">رزرو محدود</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}
