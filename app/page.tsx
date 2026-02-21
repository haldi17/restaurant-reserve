"use client"

import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import gsap from "gsap"
import { 
  Calendar, 
  Clock, 
  Users, 
  Sparkles, 
  ChevronLeft,
  Star,
  MapPin,
  Phone,
  Instagram,
  ChefHat,
  Wine,
  Music,
  Flame
} from "lucide-react"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { QuickReservationWidget } from "@/components/reservation/QuickReservationWidget"
import { OpeningHoursDisplay } from "@/components/location/OpeningHoursDisplay"

// ScrollTrigger will be imported and registered only in the component

export default function Home() {
  const { user, isAuthenticated, logout } = useAuth()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const heroRef = useRef<HTMLDivElement | null>(null)

  const { data: eventData, isLoading: isLoadingEvent } = useQuery({
    queryKey: ["public", "active-event"],
    queryFn: async () => {
      const response = await axios.get("/api/events?active=1")
      return response.data.event
    },
  })

  const { data: galleryData, isLoading: isLoadingGallery } = useQuery({
    queryKey: ["public", "home-gallery"],
    queryFn: async () => {
      const response = await axios.get("/api/site-content/home-gallery")
      return response.data.gallery as {
        enabled: boolean
        title: string
        subtitle: string
        items: { caption: string; image: string }[]
      }
    },
  })

  const { data: testimonialsData, isLoading: isLoadingTestimonials } = useQuery({
    queryKey: ["public", "home-testimonials"],
    queryFn: async () => {
      const response = await axios.get("/api/site-content/home-testimonials")
      return response.data.testimonials as {
        enabled: boolean
        title: string
        items: { name: string; role: string; quote: string; rating: number }[]
      }
    },
  })

  const { data: contactData, isLoading: isLoadingContact } = useQuery({
    queryKey: ["public", "home-contact"],
    queryFn: async () => {
      const response = await axios.get("/api/site-content/home-contact")
      return response.data.contact as {
        enabled: boolean
        title: string
        description: string
        address: string
        phone: string
        workingHours: { weekdays: string; weekends: string }
        instagramUrl: string
        instagramText: string
      }
    },
  })

  const { data: locationsData, isLoading: isLoadingLocations } = useQuery({
    queryKey: ["public", "locations"],
    queryFn: async () => {
      const response = await axios.get("/api/locations?active=1")
      return response.data.locations || []
    },
  })

  const isLoading = isLoadingEvent || isLoadingGallery || isLoadingTestimonials || isLoadingContact || isLoadingLocations

  // GSAP Animations - run once on mount, only re-run when eventData loads
  useEffect(() => {
    if (!containerRef.current) return

    // Import and register ScrollTrigger only when needed (on home page)
    let ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger | null = null
    if (typeof window !== "undefined") {
      try {
        const ST = require("gsap/ScrollTrigger")
        ScrollTrigger = ST.ScrollTrigger
        if (ScrollTrigger) {
          gsap.registerPlugin(ScrollTrigger)
        }
      } catch (e) {
        // ScrollTrigger not available, continue without it
        console.warn("ScrollTrigger not available, using fallback animations")
      }
    }

    const ctx = gsap.context(() => {
      // Hero timeline
      const heroTl = gsap.timeline({ defaults: { ease: "power4.out" } })

      heroTl
        .fromTo(
          "[data-hero='brand']",
          { y: 40, opacity: 0, scale: 0.95 },
          { y: 0, opacity: 1, scale: 1, duration: 1.2 }
        )
        .fromTo(
          "[data-hero='tagline']",
          { y: 30, opacity: 0 },
          { y: 0, opacity: 1, duration: 1 },
          "-=0.7"
        )
        .fromTo(
          "[data-hero='english']",
          { y: 24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.9 },
          "-=0.6"
        )
        .fromTo(
          "[data-hero='event-badge']",
          { scale: 0.8, opacity: 0, rotation: -5 },
          { scale: 1, opacity: 1, rotation: 0, duration: 0.8, ease: "back.out(1.7)" },
          "-=0.5"
        )
        .fromTo(
          "[data-hero='event-title']",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8 },
          "-=0.4"
        )
        .fromTo(
          "[data-hero='event-subtitle']",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7 },
          "-=0.4"
        )
        .fromTo(
          "[data-hero='cta-primary']",
          { y: 20, opacity: 0, scale: 0.95 },
          { y: 0, opacity: 1, scale: 1, duration: 0.8, ease: "back.out(1.4)" },
          "-=0.3"
        )
        .fromTo(
          "[data-hero='cta-secondary']",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7 },
          "-=0.5"
        )
        .fromTo(
          "[data-hero='image']",
          { scale: 1.1, opacity: 0 },
          { scale: 1, opacity: 1, duration: 1.4, ease: "power2.out" },
          "-=1"
        )
        .fromTo(
          "[data-hero='menu']",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8, stagger: 0.1 },
          "-=0.6"
        )

      // Floating orbs animation
      const floaters = gsap.utils.toArray<HTMLElement>("[data-float]")
      floaters.forEach((el, index) => {
        gsap.to(el, {
          y: index % 2 === 0 ? -20 : 24,
          x: index % 3 === 0 ? 15 : -12,
          rotation: index % 2 === 0 ? 5 : -5,
          duration: 8 + index * 0.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        })
      })

      // Candle flicker effect
      const candles = gsap.utils.toArray<HTMLElement>("[data-candle]")
      candles.forEach((candle) => {
        gsap.to(candle, {
          opacity: 0.6,
          duration: 2 + Math.random() * 1,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        })
      })

      // Scroll-triggered animations - once: true = play once, then kill trigger (no re-trigger on scroll back)
      if (ScrollTrigger) {
        gsap.utils.toArray<HTMLElement>("[data-scroll='fade']").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 60, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 1.2,
              ease: "power3.out",
              scrollTrigger: {
                trigger: el,
                start: "top 85%",
                once: true,
              },
            }
          )
        })

        // Parallax for hero image - scrub: 1.5 adds smoothing for buttery scroll
        const parallaxEl = containerRef.current?.querySelector("[data-parallax='image']")
        if (heroRef.current && parallaxEl) {
          gsap.to(parallaxEl, {
            y: 80,
            ease: "none",
            scrollTrigger: {
              trigger: heroRef.current,
              start: "top top",
              end: "bottom top",
              scrub: 1.5,
            },
          })
        }

        // Menu items stagger - once: true prevents re-trigger
        const menuContainer = containerRef.current?.querySelector("[data-menu='container']")
        if (menuContainer) {
          gsap.fromTo(
            "[data-menu='item']",
            { y: 30, opacity: 0, scale: 0.9 },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              duration: 0.6,
              stagger: 0.08,
              ease: "back.out(1.2)",
              scrollTrigger: {
                trigger: menuContainer,
                start: "top 80%",
                once: true,
              },
            }
          )
        }
      } else {
        // Fallback: Simple fade-in animations without scroll trigger
        gsap.utils.toArray<HTMLElement>("[data-scroll='fade']").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 60, opacity: 0 },
            { y: 0, opacity: 1, duration: 1.2, ease: "power3.out", delay: 0.2 }
          )
        })
        
        gsap.fromTo(
          "[data-menu='item']",
          { y: 30, opacity: 0, scale: 0.9 },
          { y: 0, opacity: 1, scale: 1, duration: 0.6, stagger: 0.08, ease: "back.out(1.2)", delay: 0.5 }
        )
      }

    }, containerRef)

    // Refresh ScrollTrigger after content/images load to prevent layout jump
    const refreshTimer = setTimeout(() => {
      ScrollTrigger?.refresh()
    }, 500)

    return () => {
      clearTimeout(refreshTimer)
      ctx.revert()
      // Clean up ScrollTrigger when component unmounts
      if (ScrollTrigger && typeof window !== "undefined") {
        ScrollTrigger.getAll().forEach((trigger: any) => trigger.kill())
        ScrollTrigger.refresh()
      }
    }
  }, [eventData])

  const title = eventData?.heroTitle || eventData?.name || "شب ویژه کاوو لانژ"
  const subtitle = eventData?.heroSubtitle || "فضایی لوکس، اجرای زنده، تجربه‌ای متفاوت"
  const description = eventData?.description || "رزرو محدود، اجرای زنده، منوی اختصاصی."
  const imageUrl =
    eventData?.imageUrl ||
    "https://images.unsplash.com/photo-1521017432531-fbd92d768814?q=80&w=1400&auto=format&fit=crop"
  const ctaLabel = eventData?.ctaLabel || "رزرو میز برای این رویداد"
  const ctaHref = eventData?.ctaHref || "/reservation"
  const eventDate = eventData?.date ? new Date(eventData.date) : null

  // Parse program items from JSON string
  const programItems = eventData?.programItems
    ? (typeof eventData.programItems === "string"
        ? JSON.parse(eventData.programItems)
        : eventData.programItems)
    : []

  // Event details
  const fullDetailsLink = eventData?.fullDetailsLink

  // Calculate days until event
  const daysUntilEvent = eventDate
    ? Math.ceil((eventDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-50">
        <div className="text-slate-400">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="min-h-screen bg-dark-50 relative overflow-hidden">
      {/* Animated Background Layers */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        {/* Candle flicker orbs */}
        <div data-candle className="absolute top-20 right-20 w-32 h-32 bg-gradient-radial-bronze rounded-full blur-2xl opacity-30" />
        <div data-candle className="absolute bottom-32 left-24 w-40 h-40 bg-gradient-radial-bronze rounded-full blur-3xl opacity-25" />
        
        {/* Floating orbs */}
        <div data-float className="absolute top-0 right-0 w-[900px] h-[900px] bg-gradient-radial-bronze rounded-full blur-3xl opacity-35" />
        <div data-float className="absolute bottom-0 left-0 w-[850px] h-[850px] bg-gradient-radial-blue rounded-full blur-3xl opacity-30" />
        <div data-float className="absolute top-1/3 left-1/3 w-[600px] h-[600px] bg-gradient-radial-bronze rounded-full blur-2xl opacity-20" />
        
        {/* Subtle mesh gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/5 via-transparent to-blue-500/5" />
      </div>

      {/* FULL-SCREEN CINEMATIC HERO */}
      <section
        ref={heroRef}
        className="relative min-h-screen flex items-center justify-center overflow-hidden"
      >
        {/* Hero Background Image with Parallax */}
        <div className="absolute inset-0 z-0">
          <div
            data-parallax="image"
            className="absolute inset-0 scale-110"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-dark-900/95 via-dark-900/85 to-dark-900/90 z-10" />
            <img
              src={imageUrl}
              alt={title}
              className="w-full h-full object-cover"
              loading="eager"
            />
            {/* Candlelight overlay effect */}
            <div className="absolute inset-0 bg-gradient-radial-bronze opacity-20 mix-blend-soft-light" />
          </div>
        </div>

        {/* Hero Content */}
        <div className="relative z-20 w-full page-frame py-32 md:py-40">
          <div className="container-wide max-w-7xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              
              {/* Left: Brand & Tagline */}
              <div className="lg:col-span-6 space-y-8">
                {/* Brand */}
                <div data-hero="brand">
                  <h1 className="display-persian text-gradient-luxury mb-6 leading-tight">
                    کاوو لانژ
          </h1>
                </div>

                {/* Tagline */}
                <div data-hero="tagline" className="space-y-4">
                  <p className="h1-persian text-slate-100 font-bold leading-relaxed">
                    سفری حسی از طریق طعم و تجمل
                  </p>
                  <p className="text-xl md:text-2xl text-slate-300 font-light tracking-wide" style={{ fontFamily: "var(--font-playfair)" }}>
                    A Sensory Journey Through Taste and Luxury
                  </p>
                </div>

                {/* Event Badge - Floating Glass Card */}
                {eventData && (
                  <div data-hero="event-badge" className="glass-premium rounded-2xl border border-bronze-500/30 p-6 shadow-bronze-glow-lg max-w-md">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 rounded-lg bg-bronze-500/20">
                        <Sparkles className="w-5 h-5 text-bronze-400" />
                      </div>
                      <span className="label text-bronze-300 tracking-wider">رویداد ویژه</span>
                    </div>
                    <h3 data-hero="event-title" className="h2-persian text-slate-100 mb-2">
                      {title}
                    </h3>
                    <p data-hero="event-subtitle" className="body-large text-slate-300 mb-4">
                      {subtitle}
                    </p>
                    {eventDate && (
                      <div className="flex items-center gap-4 text-sm text-slate-400 mb-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-bronze-400" />
                          <span>{format(eventDate, "d MMMM yyyy", { locale: faIR })}</span>
                        </div>
                        {daysUntilEvent !== null && daysUntilEvent > 0 && (
                          <div className="flex items-center gap-2 text-bronze-400">
                            <Clock className="w-4 h-4" />
                            <span className="font-semibold">{daysUntilEvent} روز تا رویداد</span>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Limited Seats Counter */}
                    <div className="flex items-center justify-between pt-4 border-t border-white/10">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Users className="w-4 h-4 text-bronze-400" />
                        <span>ظرفیت محدود</span>
                      </div>
                      <div className="px-3 py-1.5 rounded-full bg-bronze-500/20 border border-bronze-500/40">
                        <span className="text-xs font-bold text-bronze-300">فقط 12 میز باقی مانده</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* CTAs */}
                <div data-hero="cta-primary" className="flex flex-wrap gap-4">
                  <Link href={ctaHref}>
                    <Button
                      size="xl"
                      className="h-16 px-12 text-lg shadow-bronze-glow-lg hover:shadow-bronze-glow-xl transition-all duration-300 hover:scale-105"
                    >
                      {ctaLabel}
                    </Button>
                  </Link>
                  {!isAuthenticated && (
                    <Link href="/login">
                      <Button
                        variant="outline"
                        size="xl"
                        className="h-16 px-10 text-lg border-2"
                      >
                        ورود / ثبت نام
                      </Button>
                    </Link>
                  )}
                </div>

                {/* Menu Showcase */}
                <div data-menu="container" className="pt-8">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs text-slate-500 uppercase tracking-wider">منو امضا</span>
                    <span className="h-px flex-1 bg-gradient-to-l from-bronze-500/40 to-transparent" />
                  </div>
                  <div className="flex gap-3">
                    {[
                      { name: "کوکتل‌های امضا", icon: Wine },
                      { name: "استیک طلایی", icon: Flame },
                    ].map((item, index) => {
                      const Icon = item.icon
                      return (
                        <div
                          key={item.name}
                          data-menu="item"
                          className="group flex-1 glass-light rounded-xl border border-white/10 p-4 hover:border-bronze-500/40 transition-all duration-300 cursor-pointer hover:scale-105"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-bronze-500/10 group-hover:bg-bronze-500/20 transition-colors">
                              <Icon className="w-4 h-4 text-bronze-400" />
                            </div>
                            <span className="text-sm font-medium text-slate-300">{item.name}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Event Image Showcase */}
              <div className="lg:col-span-6 relative">
                <div data-hero="image" className="relative">
                  {/* Glow effect */}
                  <div className="absolute -inset-8 bg-gradient-to-br from-bronze-500/30 via-transparent to-blue-500/30 rounded-3xl blur-3xl opacity-60" />
                  
                  {/* Image Container */}
                  <div className="relative rounded-3xl overflow-hidden border-2 border-bronze-500/30 shadow-bronze-glow-lg">
                    <div className="aspect-[4/5] md:aspect-[5/7] relative">
                      <img
                        src={imageUrl}
                        alt={title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      {/* Gradient overlays */}
                      <div className="absolute inset-0 bg-gradient-to-t from-dark-900/90 via-dark-900/40 to-transparent" />
                      <div className="absolute inset-0 bg-gradient-to-br from-bronze-500/10 via-transparent to-blue-500/10" />
                      
                      {/* Floating info card */}
                      <div className="absolute bottom-6 left-6 right-6 glass-premium rounded-2xl border border-white/20 p-5 shadow-luxury backdrop-blur-xl">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h4 className="h3-persian text-slate-100 mb-1">{title}</h4>
                            <p className="text-sm text-slate-300">{subtitle}</p>
                          </div>
                          <div className="flex items-center gap-1 text-bronze-400">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className="w-4 h-4 fill-current" />
                            ))}
                          </div>
                        </div>
                        {eventDate && (
                          <div className="flex items-center gap-4 text-xs text-slate-400 pt-3 border-t border-white/10">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-bronze-400" />
                              <span>{format(eventDate, "EEEE d MMMM", { locale: faIR })}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4 text-blue-400" />
                              <span>20:00 - 02:00</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 animate-bounce">
          <div className="w-6 h-10 rounded-full border-2 border-bronze-500/40 flex items-start justify-center p-2">
            <div className="w-1.5 h-1.5 rounded-full bg-bronze-400 animate-pulse" />
          </div>
        </div>
      </section>

      {/* SECTION 2: Event Spotlight - Immersive Experience */}
      {eventData && (
        <section className="relative py-32 md:py-40 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-dark-900/30 to-transparent" />
          <div className="page-frame relative z-10">
            <div className="container-wide max-w-6xl">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
                {/* Left: Event Image */}
                <div data-scroll="fade" className="relative">
                  <div className="relative rounded-3xl overflow-hidden border-2 border-bronze-500/20 shadow-bronze-glow-lg">
                    <div className="aspect-[4/5] relative group">
                      <img
                        src={imageUrl}
                        alt={title}
                        className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-dark-900/80 via-transparent to-transparent" />
                      {/* Floating badge */}
                      <div className="absolute top-6 right-6 glass-premium rounded-xl border border-bronze-500/30 px-4 py-2 backdrop-blur-xl">
                        <span className="text-xs font-semibold text-bronze-300">رویداد ویژه</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Event Details */}
                <div data-scroll="fade" className="space-y-8">
                  <div>
                    <div className="inline-flex items-center gap-2 mb-6">
                      <span className="h-2 w-2 rounded-full bg-bronze-500 animate-pulse" />
                      <span className="label text-bronze-300 tracking-wider">تجربه‌ای منحصر به فرد</span>
                    </div>
                    <h2 className="h1-persian text-gradient-luxury mb-4">{title}</h2>
                    <p className="h3-persian text-slate-200 mb-6">{subtitle}</p>
                    <p className="body-large text-slate-400 leading-relaxed">{description}</p>
                  </div>

                  {/* Timeline */}
                  {programItems.length > 0 && (
                    <div className="glass-light rounded-2xl border border-white/10 p-6 space-y-4">
                      <h3 className="h4-persian text-slate-200 mb-4 flex items-center gap-2">
                        <Clock className="w-5 h-5 text-bronze-400" />
                        برنامه شب
                      </h3>
                      {programItems.map((item: { time: string; title: string; description: string }, index: number) => (
                        <div key={index} className="flex gap-4 pb-4 border-b border-white/5 last:border-0 last:pb-0">
                          <div className="flex-shrink-0 w-16 text-right">
                            <div className="text-lg font-bold text-bronze-400">{item.time}</div>
                          </div>
                          <div className="flex-1">
                            <div className="text-base font-semibold text-slate-200 mb-1">{item.title}</div>
                            {item.description && (
                              <div className="text-sm text-slate-400">{item.description}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* CTA Card */}
                  <div className="glass-premium rounded-2xl border-2 border-bronze-500/30 p-6 shadow-bronze-glow">
                    <Link href={ctaHref}>
                      <Button size="lg" className="w-full shadow-bronze-premium">
                        {ctaLabel}
                      </Button>
                    </Link>
                    {fullDetailsLink && (
                      <Link href={fullDetailsLink} className="block mt-3 text-center">
                        <span className="text-sm text-bronze-400 hover:text-bronze-300 transition-colors">
                          توضیحات کامل رویداد
                        </span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: Signature Experience - disabled
      <section className="relative py-32 md:py-40">
        <div className="page-frame">
          <div className="container-wide max-w-6xl">
            <div data-scroll="fade" className="text-center mb-16">
              <h2 className="h1-persian text-gradient-luxury mb-4">تجربه امضا</h2>
              <p className="text-xl text-slate-400 max-w-2xl mx-auto">
                هر جزئیات با دقت طراحی شده تا تجربه‌ای فراموش‌نشدنی خلق شود
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  icon: ChefHat,
                  title: "فلسفه سرآشپز",
                  desc: "استفاده از بهترین مواد اولیه فصلی و تکنیک‌های مدرن",
                  color: "bronze",
                },
                {
                  icon: Wine,
                  title: "مواد اولیه فصلی",
                  desc: "انتخاب دقیق بهترین محصولات محلی و بین‌المللی",
                  color: "blue",
                },
                {
                  icon: Sparkles,
                  title: "جفت‌سازی شراب",
                  desc: "مجموعه‌ای از بهترین شراب‌های جهان برای هر غذا",
                  color: "bronze",
                },
              ].map((item, index) => {
                const Icon = item.icon
                return (
                  <div
                    key={index}
                    data-scroll="fade"
                    className="group glass-premium rounded-3xl border border-white/10 p-8 hover:border-bronze-500/40 transition-all duration-500 hover:scale-105 hover:shadow-bronze-glow-lg"
                  >
                    <div className={`p-4 rounded-2xl bg-gradient-to-br ${
                      item.color === "bronze" 
                        ? "from-bronze-500/20 to-bronze-500/5" 
                        : "from-blue-500/20 to-blue-500/5"
                    } w-fit mb-6 group-hover:scale-110 transition-transform duration-300`}>
                      <Icon className={`w-8 h-8 ${
                        item.color === "bronze" ? "text-bronze-400" : "text-blue-400"
                      }`} />
                    </div>
                    <h3 className="h2-persian text-slate-100 mb-3">{item.title}</h3>
                    <p className="body text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      */}

      {/* SECTION 4: Instant Reservation Preview - disabled
      <section className="relative py-32 md:py-40 bg-gradient-to-b from-transparent via-dark-900/20 to-transparent">
        <div className="page-frame">
          <div className="container-wide max-w-4xl">
            <div data-scroll="fade" className="text-center mb-12">
              <h2 className="h1-persian text-gradient-luxury mb-4">رزرو آنی</h2>
              <p className="text-xl text-slate-400">تجربه رزروی سریع و راحت</p>
            </div>

            <QuickReservationWidget />
          </div>
        </div>
      </section>
      */}

      {/* SECTION 5: Atmosphere Gallery - Horizontal Scroller (فضای کاوو لانژ) */}
      {galleryData?.enabled !== false && (
        <section className="relative py-32 md:py-40 overflow-hidden">
          <div className="page-frame">
            <div data-scroll="fade" className="text-center mb-16">
              <h2 className="h1-persian text-gradient-luxury mb-4">
                {galleryData?.title ?? "فضای کاوو لانژ"}
              </h2>
              <p className="text-xl text-slate-400">
                {galleryData?.subtitle ?? "لحظاتی از تجربه‌های به یاد ماندنی"}
              </p>
            </div>

            <div className="overflow-x-auto pb-4 -mx-4 px-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              <div className="flex gap-4 min-w-max">
                {(galleryData?.items ?? [])
                  .filter((item) => item?.image)
                  .map((item, index) => (
                    <div
                      key={index}
                      data-scroll="fade"
                      className="group relative aspect-square w-[280px] md:w-[320px] flex-shrink-0 rounded-2xl overflow-hidden border border-white/10 hover:border-bronze-500/40 transition-all duration-500 hover:scale-105"
                    >
                      <img
                        src={item.image}
                        alt={item.caption || ""}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-dark-900/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      <div className="absolute bottom-0 left-0 right-0 p-4 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300">
                        <p className="text-sm font-semibold text-slate-100">{item.caption || ""}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 6: Testimonials - Horizontal Scroller (نظرات مهمانان) */}
      {testimonialsData?.enabled !== false && (
        <section className="relative py-32 md:py-40 bg-gradient-to-b from-transparent via-dark-900/30 to-transparent">
          <div className="page-frame">
            <div className="container-wide max-w-full">
              <div data-scroll="fade" className="text-center mb-16">
                <h2 className="h1-persian text-gradient-luxury mb-4">
                  {testimonialsData?.title ?? "نظرات مهمانان"}
                </h2>
              </div>

              <div className="overflow-x-auto pb-4 -mx-4 px-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <div className="flex gap-8 min-w-max">
                  {(testimonialsData?.items ?? []).map((testimonial, index) => (
                    <div
                      key={index}
                      data-scroll="fade"
                      className="glass-premium rounded-2xl border border-white/10 p-6 hover:border-bronze-500/30 transition-all duration-300 w-[320px] md:w-[380px] flex-shrink-0"
                    >
                      <div className="flex items-center gap-2 mb-4">
                        {[...Array(testimonial.rating)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 text-bronze-400 fill-current" />
                        ))}
                      </div>
                      <p className="body text-slate-300 mb-4 leading-relaxed">"{testimonial.quote}"</p>
                      <div className="flex items-center gap-3 pt-4 border-t border-white/10">
                        <div className="w-10 h-10 rounded-full bg-gradient-bronze flex items-center justify-center text-dark-900 font-bold">
                          {testimonial.name[0]}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-200">{testimonial.name}</div>
                          <div className="text-xs text-slate-400">{testimonial.role}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 7: Location & Contact - from admin */}
      {contactData?.enabled !== false && (
        <section className="relative py-32 md:py-40">
          <div className="page-frame">
            <div className="container-wide max-w-6xl">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Contact Info */}
                <div data-scroll="fade" className="space-y-8">
                  <div>
                    <h2 className="h1-persian text-gradient-luxury mb-6">
                      {contactData?.title ?? "تماس با ما"}
                    </h2>
                    <p className="body-large text-slate-400 mb-8">
                      {contactData?.description ?? "ما منتظر میزبانی شما در فضایی لوکس و به یاد ماندنی هستیم"}
                    </p>
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-bronze-500/10">
                        <MapPin className="w-6 h-6 text-bronze-400" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-300 mb-1">آدرس</div>
                        <div className="text-slate-400">{contactData?.address ?? "تهران، خیابان ولیعصر، پلاک 123"}</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-blue-500/10">
                        <Phone className="w-6 h-6 text-blue-400" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-300 mb-1">تلفن</div>
                        <div className="text-slate-400">{contactData?.phone ?? "021-12345678"}</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-bronze-500/10">
                        <Clock className="w-6 h-6 text-bronze-400" />
                      </div>
                      <div className="flex-1">
                        <div className="text-sm font-semibold text-slate-300 mb-3">ساعات کاری</div>
                        {locationsData && locationsData.length > 0 && locationsData[0]?.openingHours ? (
                          <OpeningHoursDisplay
                            openingHours={locationsData[0].openingHours as any}
                            showTitle={false}
                            compact={false}
                          />
                        ) : (
                          <div className="text-slate-400 space-y-1">
                            <div>{contactData?.workingHours?.weekdays ?? "یکشنبه تا پنج‌شنبه: 19:00 - 02:00"}</div>
                            <div>{contactData?.workingHours?.weekends ?? "جمعه و شنبه: 20:00 - 03:00"}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-slate-700/50">
                    <Link
                      href={contactData?.instagramUrl ?? "https://instagram.com"}
                      target="_blank"
                      className="inline-flex items-center gap-3 glass-light rounded-xl border border-white/10 px-6 py-4 hover:border-bronze-500/40 transition-all duration-300"
                    >
                      <Instagram className="w-5 h-5 text-bronze-400" />
                      <span className="text-slate-300">{contactData?.instagramText ?? "اینستاگرام کاوو لانژ"}</span>
                    </Link>
                  </div>
                </div>

                {/* Map Placeholder */}
                <div data-scroll="fade" className="relative rounded-3xl overflow-hidden border-2 border-bronze-500/20 shadow-bronze-glow-lg aspect-[4/3]">
                  <div className="absolute inset-0 bg-gradient-to-br from-dark-900 to-dark-800 flex items-center justify-center">
                    <div className="text-center">
                      <MapPin className="w-16 h-16 text-bronze-400/40 mx-auto mb-4" />
                      <p className="text-slate-500">نقشه تعاملی</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Floating Reserve Button - Sticky */}
      <div className="fixed bottom-8 left-8 z-50 hidden lg:block">
        <Link href="/reservation">
          <Button
            size="lg"
            className="shadow-bronze-glow-lg hover:shadow-bronze-glow-xl animate-pulse-glow h-14 px-8"
          >
            رزرو میز
          </Button>
        </Link>
      </div>
    </div>
  )
}
