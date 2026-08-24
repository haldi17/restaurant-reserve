import { config } from "dotenv"
import path from "path"
import { PrismaClient } from "@prisma/client"

config({ path: path.resolve(process.cwd(), ".env.test") })

const INDEX_SQL = `
CREATE UNIQUE INDEX IF NOT EXISTS reservation_active_table_slot_uniq
ON "Reservation" ("tableId", (DATE("date")), sans)
WHERE "tableId" IS NOT NULL
  AND status IN ('pending', 'confirmed', 'seated', 'payment_completed');
`

async function main() {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL } },
  })
  try {
    await prisma.$executeRawUnsafe(INDEX_SQL)
    console.log("Ensured reservation_active_table_slot_uniq")
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
