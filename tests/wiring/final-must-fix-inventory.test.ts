import fs from "fs"
import path from "path"
import { describe, expect, it } from "vitest"

function read(rel: string) {
  return fs.readFileSync(path.resolve(process.cwd(), rel), "utf8")
}

describe("Phase 3/7 — must-fix wiring inventory", () => {
  const mustImportDatesOrOccupancy = [
    "lib/capacity/calculator.ts",
    "lib/pricing/engine.ts",
    "lib/time-slots/resolver.ts",
    "lib/time-slots/generator.ts",
    "app/api/tables/[id]/availability/route.ts",
    "app/api/events/[id]/capacity/route.ts",
    "app/api/time-slots/route.ts",
    "app/api/reservations/[id]/cancel/route.ts",
    "app/api/reservations/route.ts",
  ]

  const forbidSetHoursDayBounds = [
    "lib/capacity/calculator.ts",
    "lib/pricing/engine.ts",
    "lib/time-slots/resolver.ts",
    "lib/time-slots/generator.ts",
    "app/api/tables/[id]/availability/route.ts",
    "app/api/events/[id]/capacity/route.ts",
    "app/api/time-slots/route.ts",
    "app/api/reservations/route.ts",
    "app/api/reservations/[id]/cancel/route.ts",
  ]

  it("must-fix files import dates or occupancy or create", () => {
    for (const file of mustImportDatesOrOccupancy) {
      const src = read(file)
      const ok =
        src.includes("@/lib/dates") ||
        src.includes("@/lib/reservations/occupancy") ||
        src.includes("@/lib/reservations/create")
      expect(ok, `${file} missing dates/occupancy/create import`).toBe(true)
    }
  })

  it("must-fix files do not use setHours(0 for day bounds", () => {
    for (const file of forbidSetHoursDayBounds) {
      const src = read(file)
      expect(src.includes("setHours(0"), `${file} still has setHours(0`).toBe(
        false
      )
      expect(src.includes("setHours(23"), `${file} still has setHours(23`).toBe(
        false
      )
    }
  })

  it("capacity/availability use occupying statuses not pending+confirmed only", () => {
    for (const file of [
      "lib/capacity/calculator.ts",
      "app/api/tables/[id]/availability/route.ts",
      "app/api/events/[id]/capacity/route.ts",
    ]) {
      const src = read(file)
      expect(src).toMatch(/OCCUPYING_RESERVATION_STATUSES/)
      expect(src).not.toMatch(
        /in:\s*\[\s*["']pending["']\s*,\s*["']confirmed["']\s*\]/
      )
    }
  })

  it("SMS module has new payload; no old dgtech fields", () => {
    const src = read("lib/sms/dgtech24.ts")
    expect(src).toContain("client_id")
    expect(src).toContain("toE164")
    expect(src).not.toContain("messageBodies")
    expect(src).not.toContain("recipientNumbers")
  })

  it("send-otp does not use static 123456 OTP", () => {
    const src = read("app/api/auth/send-otp/route.ts")
    expect(src).not.toMatch(/otpCode\s*=\s*["']123456["']/)
    expect(src).toContain("sendOTP")
  })

  it("create.ts has no card_to_card", () => {
    const src = read("lib/reservations/create.ts")
    expect(src).not.toContain("card_to_card")
    expect(src).not.toContain("receiptImageUrl")
  })

  it("no phase2-card-to-card test file", () => {
    expect(
      fs.existsSync(
        path.resolve(process.cwd(), "tests/phase2-card-to-card.test.ts")
      )
    ).toBe(false)
  })

  it("package.json lists @internationalized/date and vitest", () => {
    const pkg = JSON.parse(read("package.json"))
    expect(pkg.dependencies["@internationalized/date"]).toBeTruthy()
    expect(pkg.devDependencies.vitest).toBeTruthy()
  })
})
