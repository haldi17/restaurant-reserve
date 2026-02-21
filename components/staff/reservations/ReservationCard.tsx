"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { format } from "date-fns-jalali"
import { faIR } from "date-fns-jalali/locale"
import { CheckCircle2, XCircle, UserCheck, CreditCard, Calendar, Clock, Users, MapPin, CreditCard as PaymentIcon } from "lucide-react"

const STATUS_LABELS: Record<string, string> = {
  pending: "در انتظار",
  confirmed: "تایید شده",
  seated: "نشسته",
  payment_completed: "پرداخت انجام شده",
  cancelled: "لغو شده",
  no_show: "عدم حضور",
}

function getStatusVariant(status: string): "success" | "error" | "warning" | "blue" {
  switch (status) {
    case "confirmed":
    case "seated":
      return "success"
    case "payment_completed":
      return "blue"
    case "cancelled":
    case "no_show":
      return "error"
    default:
      return "warning"
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "confirmed":
      return <CheckCircle2 className="w-4 h-4" />
    case "seated":
      return <UserCheck className="w-4 h-4" />
    case "payment_completed":
      return <PaymentIcon className="w-4 h-4" />
    case "cancelled":
    case "no_show":
      return <XCircle className="w-4 h-4" />
    default:
      return null
  }
}

interface ReservationCardProps {
  reservation: {
    id: string
    date: string
    sans: string
    guestCount: number
    status: string
    paymentStatus: string
    guestNotes?: string | null
    user?: {
      name?: string | null
      phone?: string
    } | null
    section?: {
      name?: string
    } | null
    table?: {
      name?: string
    } | null
  }
  onStatusUpdate?: (id: string, status: string) => void
  isUpdating?: boolean
}

export function ReservationCard({
  reservation,
  onStatusUpdate,
  isUpdating = false,
}: ReservationCardProps) {
  return (
    <Card variant="outlined" hover className="border-slate-700/50 hover:border-slate-600 animate-fade-in group">
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-6">
          {/* Left: Customer Info & Details */}
          <div className="flex-1 min-w-0">
            {/* Customer Name */}
            <div className="flex items-center gap-3 mb-4">
              <div className="shrink-0 w-10 h-10 rounded-full bg-gradient-bronze flex items-center justify-center text-white font-heading font-bold text-sm">
                {(reservation.user?.name || reservation.user?.phone || "م")[0]}
              </div>
              <div className="min-w-0 flex-1">
                <p className="h4 font-heading font-semibold text-slate-100 truncate">
                  {reservation.user?.name || reservation.user?.phone || "مهمان"}
                </p>
                {reservation.user?.phone && (
                  <p className="body-small text-slate-500 mt-0.5">{reservation.user.phone}</p>
                )}
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-dark-200/50 border border-slate-700/50">
                <Calendar className="w-4 h-4 text-bronze-400 shrink-0" />
                <span className="body-small text-slate-300">
                  {format(new Date(reservation.date), "d MMMM yyyy", {
                    locale: faIR,
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-dark-200/50 border border-slate-700/50">
                <Clock className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="body-small text-slate-300">{reservation.sans}</span>
              </div>
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-dark-200/50 border border-slate-700/50">
                <Users className="w-4 h-4 text-success-400 shrink-0" />
                <span className="body-small text-slate-300">
                  {reservation.guestCount} نفر
                </span>
              </div>
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-dark-200/50 border border-slate-700/50">
                <MapPin className="w-4 h-4 text-purple-400 shrink-0" />
                <span className="body-small text-slate-300 truncate">
                  {reservation.section?.name}
                  {reservation.table && ` - میز ${reservation.table.name}`}
                </span>
              </div>
            </div>
            {reservation.guestNotes && (
              <div className="mt-3 px-3 py-2 rounded-lg bg-bronze-500/10 border border-bronze-500/30">
                <p className="text-xs text-slate-500 mb-0.5">درخواست خاص</p>
                <p className="body-small text-slate-300">{reservation.guestNotes}</p>
              </div>
            )}
          </div>

          {/* Right: Status & Actions */}
          <div className="flex flex-col items-end gap-3 shrink-0">
            {/* Status Badge - Enhanced */}
            <div className="flex flex-col items-end gap-2">
              <Badge 
                variant={getStatusVariant(reservation.status)} 
                size="md"
                className="px-4 py-1.5 flex items-center gap-2 font-semibold shadow-lg"
              >
                {getStatusIcon(reservation.status)}
                <span>{STATUS_LABELS[reservation.status] ?? reservation.status}</span>
              </Badge>
              
              {/* Payment Badge */}
              {reservation.paymentStatus === "paid" && reservation.status !== "payment_completed" && (
                <Badge variant="success" style="subtle" size="sm" className="px-3 py-1 flex items-center gap-1.5">
                  <PaymentIcon className="w-3.5 h-3.5" />
                  <span>پرداخت شده</span>
                </Badge>
              )}
            </div>

            {/* Action Buttons - Enhanced Design */}
            {reservation.status === "pending" && onStatusUpdate && (
              <div className="flex flex-col gap-2 w-full min-w-[140px]">
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "confirmed")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 shadow-lg shadow-success-500/20"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تایید رزرو</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "no_show")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 border-amber-500/50 text-amber-400 hover:bg-amber-500/10"
                >
                  <XCircle className="w-4 h-4" />
                  <span>عدم حضور</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "cancelled")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 shadow-lg shadow-error-500/20"
                >
                  <XCircle className="w-4 h-4" />
                  <span>لغو رزرو</span>
                </Button>
              </div>
            )}
            
            {reservation.status === "confirmed" && onStatusUpdate && (
              <div className="flex flex-col gap-2 w-full min-w-[140px]">
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "seated")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 shadow-lg shadow-success-500/20"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>نشستن مهمان</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "no_show")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 border-amber-500/50 text-amber-400 hover:bg-amber-500/10"
                >
                  <XCircle className="w-4 h-4" />
                  <span>عدم حضور</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "cancelled")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 shadow-lg shadow-error-500/20"
                >
                  <XCircle className="w-4 h-4" />
                  <span>لغو رزرو</span>
                </Button>
              </div>
            )}
            
            {reservation.status === "seated" && onStatusUpdate && (
              <div className="flex flex-col gap-2 w-full min-w-[140px]">
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "payment_completed")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 shadow-lg shadow-success-500/20"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>پرداخت انجام شد</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => onStatusUpdate(reservation.id, "cancelled")}
                  disabled={isUpdating}
                  className="w-full justify-center gap-2 shadow-lg shadow-error-500/20"
                >
                  <XCircle className="w-4 h-4" />
                  <span>لغو رزرو</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
