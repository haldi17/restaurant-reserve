import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  createTestUser,
  disconnectTestPrisma,
  getTestPrisma,
  resetDatabase,
} from "./helpers"

describe("Phase 0 — test harness smoke", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterAll(async () => {
    await disconnectTestPrisma()
  })

  it("DATABASE_URL points at test DB", () => {
    const url = process.env.DATABASE_URL ?? ""
    expect(url).toContain("5433")
    expect(url).toContain("cavo_test")
  })

  it("resolves prisma and can SELECT 1", async () => {
    const prisma = getTestPrisma()
    const rows = await prisma.$queryRawUnsafe<{ "?column?": number }[]>(
      "SELECT 1"
    )
    expect(rows.length).toBeGreaterThan(0)
  })

  it("inserts and reads a user", async () => {
    const prisma = getTestPrisma()
    const user = await createTestUser({ phone: "09111111111", name: "Smoke" })
    const found = await prisma.user.findUnique({ where: { id: user.id } })
    expect(found?.phone).toBe("09111111111")
    expect(found?.name).toBe("Smoke")
  })

  it("resetDatabase clears previous rows", async () => {
    const prisma = getTestPrisma()
    await createTestUser({ phone: "09222222222" })
    await resetDatabase()
    const count = await prisma.user.count()
    expect(count).toBe(0)
  })
})
