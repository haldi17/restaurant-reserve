"use client"

import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { Card, CardContent } from "@/components/ui/card"
import { DndContext, DragEndEvent, useDraggable, useDroppable } from "@dnd-kit/core"
import { CSS } from "@dnd-kit/utilities"

interface Section {
  id: string
  name: string
  viewType: string
  minCapacity: number
  maxCapacity: number
}

function DraggableSection({ section }: { section: Section }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: section.id,
  })

  const style = {
    transform: CSS.Translate.toString(transform),
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className="cursor-move rounded-lg border border-gold bg-dark-light p-4 text-center"
    >
      <p className="font-bold text-gold">سکشن {section.name}</p>
      <p className="text-sm text-gray-400">{section.viewType}</p>
      <p className="text-xs text-gray-500">
        ظرفیت: {section.minCapacity} - {section.maxCapacity}
      </p>
    </div>
  )
}

function DroppableArea({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({
    id,
  })

  return (
    <div
      ref={setNodeRef}
      className="min-h-[200px] rounded-lg border-2 border-dashed border-gray-600 p-4"
    >
      {children}
    </div>
  )
}

export function RestaurantLayout() {
  const { data: sections } = useQuery({
    queryKey: ["sections"],
    queryFn: async () => {
      const response = await axios.get("/api/sections")
      return response.data.sections
    },
  })

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over) {
      console.log(`Moved ${active.id} to ${over.id}`)
      // Here you would update the reservation's section
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <h2 className="mb-4 text-xl font-bold text-gold">نقشه سالن</h2>
        <DndContext onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-3 gap-4">
            {sections?.map((section: Section) => (
              <DraggableSection key={section.id} section={section} />
            ))}
          </div>
          <div className="mt-8">
            <h3 className="mb-4 text-lg text-white">منطقه رزرو</h3>
            <DroppableArea id="reservation-area">
              <p className="text-center text-gray-400">
                رزروها را اینجا بکشید
              </p>
            </DroppableArea>
          </div>
        </DndContext>
      </CardContent>
    </Card>
  )
}
