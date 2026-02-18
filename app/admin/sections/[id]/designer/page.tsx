"use client"

import { use } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SectionFloorPlanDesigner } from "@/components/admin/floor-plan/SectionFloorPlanDesigner"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { FloorPlanData } from "@/types/floor-plan"

export default function SectionDesignerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)

  const { data: section, isLoading } = useQuery({
    queryKey: ["section", id],
    queryFn: async () => {
      const response = await axios.get(`/api/sections/${id}`)
      return response.data.section
    },
  })

  const { data: floorPlanData } = useQuery({
    queryKey: ["section-floor-plan", id],
    queryFn: async () => {
      const response = await axios.get(`/api/sections/${id}/floor-plan`)
      return (response.data.sectionFloorPlan as FloorPlanData) || null
    },
  })

  const handleSave = async (data: FloorPlanData) => {
    await axios.patch(`/api/sections/${id}/floor-plan`, {
      sectionFloorPlan: data,
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen text-slate-400">
        در حال بارگذاری...
      </div>
    )
  }

  if (!section) {
    return (
      <div className="flex items-center justify-center h-screen text-slate-400">
        بخش یافت نشد
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-50 p-6">
      <div className="mb-6">
        <Link
          href="/admin/sections"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors mb-4"
        >
          <ArrowRight className="w-4 h-4" />
          بازگشت به بخش‌ها
        </Link>
        <h1 className="h1-persian text-gradient-bronze mb-2">
          طراحی بخش {section.name}
        </h1>
        <p className="body-large text-slate-400">
          میزها و چیدمان بخش را طراحی کنید
        </p>
      </div>

      <Card className="glass-premium border-2 border-slate-700/50 h-[calc(100vh-12rem)] flex flex-col">
        <CardHeader className="border-b border-slate-700/50 flex-shrink-0">
          <CardTitle className="text-xl text-slate-100">
            نقشه کف بخش {section.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 flex-1 overflow-hidden">
          <SectionFloorPlanDesigner
            sectionId={id}
            sectionName={section.name}
            initialData={floorPlanData}
            onSave={handleSave}
          />
        </CardContent>
      </Card>
    </div>
  )
}
