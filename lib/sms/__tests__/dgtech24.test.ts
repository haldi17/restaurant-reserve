import { beforeEach, describe, expect, it, vi } from "vitest"

const smsLogCreate = vi.fn().mockResolvedValue({})

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    sMSLog: {
      create: (...args: unknown[]) => smsLogCreate(...args),
    },
  },
}))

vi.mock("axios", () => ({
  default: {
    post: vi.fn(),
  },
}))

import axios from "axios"
import {
  sendOTP,
  sendReservationConfirmation,
  sendSMS,
  toE164,
} from "@/lib/sms/dgtech24"

describe("Phase 6 — SMS toE164 + intent", () => {
  beforeEach(() => {
    smsLogCreate.mockClear()
    vi.mocked(axios.post).mockReset()
    process.env.SMS_API_KEY = "test-key"
    process.env.SMS_API_URL = "http://sms.test/sms"
    process.env.SMS_CLIENT_ID = "cavo"
  })

  it("toE164 matrix", () => {
    expect(toE164("09121234567")).toBe("+989121234567")
    expect(toE164("989121234567")).toBe("+989121234567")
    expect(toE164("00989121234567")).toBe("+989121234567")
    expect(toE164("+989121234567")).toBe("+989121234567")
    expect(toE164("0912 123 4567")).toBe("+989121234567")
    expect(toE164("9121234567")).toBe("+989121234567")
  })

  it("sendOTP uses intent OTP and new payload keys", async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: { status: "ok" },
    })
    await sendOTP("09121234567", "654321")
    expect(axios.post).toHaveBeenCalled()
    const [, body] = vi.mocked(axios.post).mock.calls[0]
    expect(body).toEqual({
      client_id: "cavo",
      intent: "OTP",
      to: "+989121234567",
      body: expect.stringContaining("654321"),
    })
    expect(body).not.toHaveProperty("messageBodies")
    expect(body).not.toHaveProperty("recipientNumbers")
  })

  it("sendReservationConfirmation uses TRANSACTIONAL", async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: { status: "ok" },
    })
    await sendReservationConfirmation("09121234567", {
      date: "1",
      sans: "21:00",
      section: "Main",
      guestCount: 2,
    })
    const [, body] = vi.mocked(axios.post).mock.calls[0]
    expect((body as { intent: string }).intent).toBe("TRANSACTIONAL")
  })

  it("explicit MARKETING forwarded", async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: { status: "ok" },
    })
    await sendSMS({
      phone: "09121234567",
      message: "promo",
      intent: "MARKETING",
    })
    const [, body] = vi.mocked(axios.post).mock.calls[0]
    expect((body as { intent: string }).intent).toBe("MARKETING")
  })

  it("missing API key fails and logs", async () => {
    process.env.SMS_API_KEY = ""
    const ok = await sendSMS({ phone: "09121234567", message: "x" })
    expect(ok).toBe(false)
    expect(smsLogCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "failed" }),
      })
    )
  })

  it("HTTP payload status failed returns false", async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: { status: "failed", error: { message: "blocked" } },
    })
    const ok = await sendSMS({ phone: "09121234567", message: "x" })
    expect(ok).toBe(false)
  })

  it("axios throw returns false", async () => {
    vi.mocked(axios.post).mockRejectedValue(new Error("network"))
    const ok = await sendSMS({ phone: "09121234567", message: "x" })
    expect(ok).toBe(false)
  })
})
