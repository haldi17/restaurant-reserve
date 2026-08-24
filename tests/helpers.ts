import { expect } from "vitest"
import { PrismaClient, UserRole, LocationType } from "@prisma/client"
import { signToken } from "@/lib/auth/jwt"

const globalForTest = globalThis as unknown as {
  testPrisma?: PrismaClient
}

export const UNIQUE_INDEX_SQL = `
CREATE UNIQUE INDEX IF NOT EXISTS reservation_active_table_slot_uniq
ON "Reservation" ("tableId", (DATE("date")), sans)
WHERE "tableId" IS NOT NULL
  AND status IN ('pending', 'confirmed', 'seated', 'payment_completed');
`

export function getTestPrisma(): PrismaClient {
  if (!globalForTest.testPrisma) {
    globalForTest.testPrisma = new PrismaClient({
      datasources: {
        db: { url: process.env.DATABASE_URL },
      },
      log: ["error"],
    })
  }
  return globalForTest.testPrisma
}

/** Truncate all app tables for a clean slate between tests. */
export async function resetDatabase(): Promise<void> {
  const prisma = getTestPrisma()
  await prisma.$executeRawUnsafe(`
    DO $$ DECLARE
      r RECORD;
    BEGIN
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'TRUNCATE TABLE "' || r.tablename || '" RESTART IDENTITY CASCADE';
      END LOOP;
    END $$;
  `)
}

export async function ensureUniqueIndex(): Promise<void> {
  const prisma = getTestPrisma()
  await prisma.$executeRawUnsafe(UNIQUE_INDEX_SQL)
}

export async function createTestUser(overrides?: {
  phone?: string
  role?: UserRole
  name?: string
}) {
  const prisma = getTestPrisma()
  const phone = overrides?.phone ?? `09${String(Date.now()).slice(-9)}`
  return prisma.user.create({
    data: {
      phone,
      name: overrides?.name ?? "Test User",
      role: overrides?.role ?? "client",
    },
  })
}

export function authHeaderFor(user: {
  id: string
  phone: string
  role: UserRole
}) {
  const token = signToken({
    userId: user.id,
    phone: user.phone,
    role: user.role,
  })
  return { Authorization: `Bearer ${token}` }
}

export function assertPaymentGatewayShape(payment: Record<string, unknown>) {
  expect(payment).toHaveProperty("amount")
  expect(payment).toHaveProperty("status", "unpaid")
  expect(payment).not.toHaveProperty("receiptImageUrl")
  expect(Object.prototype.hasOwnProperty.call(payment, "method")).toBe(false)
}

export async function createVenueFixture(opts?: {
  tableCount?: number
  tableCapacity?: number
  sans?: string
  timeZone?: string
  calendar?: string
}) {
  const prisma = getTestPrisma()
  const tableCount = opts?.tableCount ?? 2
  const tableCapacity = opts?.tableCapacity ?? 4
  const sans = opts?.sans ?? "21:00"

  const location = await prisma.location.create({
    data: {
      name: "Test Lounge",
      type: LocationType.lounge,
      isActive: true,
      openingHours: {
        default: [{ open: "20:00", close: "02:00" }],
      },
      slotInterval: 60,
      timeZone: opts?.timeZone ?? "Asia/Tehran",
      calendar: opts?.calendar ?? "persian",
    },
  })

  const section = await prisma.section.create({
    data: {
      locationId: location.id,
      name: "Main",
      minCapacity: 1,
      maxCapacity: tableCount * tableCapacity,
      isActive: true,
    },
  })

  const tables = []
  for (let i = 0; i < tableCount; i++) {
    tables.push(
      await prisma.table.create({
        data: {
          sectionId: section.id,
          name: `T${i + 1}`,
          capacity: tableCapacity,
          maxCapacity: tableCapacity,
          tableType: "square",
          x: i * 50,
          y: 0,
          width: 40,
          height: 40,
          isActive: true,
        },
      })
    )
  }

  await prisma.pricingRule.create({
    data: {
      sectionId: section.id,
      dayOfWeek: [],
      specificDate: null,
      sans: null,
      minReservePerPerson: 100000,
      minOrderPerPerson: 200000,
      isActive: true,
    },
  })

  await prisma.timeSlot.create({
    data: {
      locationId: location.id,
      sectionId: section.id,
      date: null,
      sans,
      isActive: true,
    },
  })

  return { location, section, tables, sans }
}

export async function disconnectTestPrisma(): Promise<void> {
  if (globalForTest.testPrisma) {
    await globalForTest.testPrisma.$disconnect()
    globalForTest.testPrisma = undefined
  }
}
