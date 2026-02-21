export default function ReservationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="reservation-flow" data-reservation-flow="true">
      {children}
    </div>
  )
}
