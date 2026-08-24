import fs from "fs"
import path from "path"
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  createTestUser,
  disconnectTestPrisma,
  getTestPrisma,
  resetDatabase,
} from "../helpers"

vi.mock("@/lib/sms/dgtech24", async () => {
  const actual = await vi.importActual<typeof import("@/lib/sms/dgtech24")>(
    "@/lib/sms/dgtech24"
  )
  return {
    ...actual,
    sendOTP: vi.fn().mockResolvedValue(true),
    sendSMS: vi.fn().mockResolvedValue(true),
  }
})

import { sendOTP, sendSMS } from "@/lib/sms/dgtech24"

describe("Phase 6 — SMS call-site wiring", () => {
  beforeEach(async () => {
    await resetDatabase()
    vi.mocked(sendOTP).mockClear()
    vi.mocked(sendSMS).mockClear()
  })

  it("send-otp generates non-static code and calls sendOTP", async () => {
    vi.mocked(sendOTP).mockResolvedValue(true)
    const { POST } = await import("@/app/api/auth/send-otp/route")
    const res = await POST(
      new Request("http://localhost/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "09127778899" }),
      }) as any
    )
    expect(res.status).toBe(200)
    expect(sendOTP).toHaveBeenCalledTimes(1)
    const [, code] = vi.mocked(sendOTP).mock.calls[0]
    expect(code).toMatch(/^\d{6}$/)
    expect(code).not.toBe("123456")

    const otp = await getTestPrisma().oTPCode.findFirst({
      where: { phone: "09127778899" },
      orderBy: { createdAt: "desc" },
    })
    expect(otp?.code).toBe(code)

    const body = await res.json()
    expect(JSON.stringify(body)).not.toContain("123456")
  })

  it("send-otp deletes OTP when SMS fails", async () => {
    vi.mocked(sendOTP).mockResolvedValue(false)
    const { POST } = await import("@/app/api/auth/send-otp/route")
    const res = await POST(
      new Request("http://localhost/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "09127770000" }),
      }) as any
    )
    expect(res.status).toBe(500)
    const count = await getTestPrisma().oTPCode.count({
      where: { phone: "09127770000", used: false },
    })
    expect(count).toBe(0)
  })

  it("admin marketing routes pass MARKETING intent in source", () => {
    for (const file of [
      "app/api/admin/clients/send-sms/route.ts",
      "app/api/admin/clients/send-promo/route.ts",
      "app/api/admin/events/[id]/promote-sms/route.ts",
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), file), "utf8")
      expect(src).toMatch(/intent:\s*["']MARKETING["']/)
    }
  })
})

describe("Phase 6 teardown", () => {
  it("disconnect", async () => {
    await disconnectTestPrisma()
  })
})
