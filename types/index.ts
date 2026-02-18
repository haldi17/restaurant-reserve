import { UserRole, ReservationStatus, PaymentStatus, DayType, LocationType } from "@prisma/client"

export type { UserRole, ReservationStatus, PaymentStatus, DayType, LocationType }

export interface User {
  id: string
  phone: string
  name: string | null
  role: UserRole
  createdAt: Date
  updatedAt: Date
}

export interface Location {
  id: string
  name: string
  type: LocationType
  description: string | null
  imageUrl: string | null
  floorPlan: any | null // JSON floor plan data
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface Section {
  id: string
  locationId: string
  name: string
  viewType: string
  minCapacity: number
  maxCapacity: number
  isBestView: boolean
  isActive: boolean
  shape: any | null // JSON shape data from floor plan designer
  attributes: any | null // JSON custom attributes
  location?: Location
}

export interface Reservation {
  id: string
  userId: string
  locationId: string
  date: Date
  sans: string
  guestCount: number
  sectionId: string
  status: ReservationStatus
  paymentStatus: PaymentStatus
  user?: User
  location?: Location
  section?: Section
  payment?: Payment
}

export interface Payment {
  id: string
  reservationId: string
  amount: number
  coverCharge: number
  minSpend: number
  status: PaymentStatus
  transactionId: string | null
  paidAt: Date | null
}

export interface PricingRule {
  id: string
  sectionId: string
  dayOfWeek: number[] // Array of day numbers: [0,1,2,3,4,5,6] for Sunday-Saturday
  specificDate: Date | null // If set, applies only to this date (takes priority over dayOfWeek)
  minReservePerPerson: number // Minimum reservation fee per person (cover charge)
  minOrderPerPerson: number // Minimum order amount per person
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  section?: Section
}

export interface ProgramItem {
  time: string
  title: string
  description: string
}

export interface Event {
  id: string
  name: string
  heroTitle?: string | null
  heroSubtitle?: string | null
  imageUrl?: string | null
  ctaLabel?: string | null
  ctaHref?: string | null
  date: Date
  djName: string | null
  popularity: number
  multiplier: number
  description: string | null
  programItems?: string | ProgramItem[] // JSON string or parsed array
  startingPrice?: number | null
  priceLabel?: string | null
  fullDetailsLink?: string | null
  pricePerPerson?: number | null // Additional price per person that gets added to section pricing
  isActive: boolean
}

export interface AppSettings {
  id: string
  key: string
  value: any // JSON value
  description: string | null
  updatedAt: Date
}

export interface StaffSectionAssignment {
  id: string
  staffId: string
  sectionId: string
  assignedAt: Date
  assignedBy: string | null
  staff?: User
  section?: Section
}

export interface CapacityInfo {
  sectionId: string
  sectionName: string
  currentBookings: number
  availableCapacity: number
  maxCapacity: number
  minCapacity: number
}
