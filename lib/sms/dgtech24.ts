import axios from "axios"
import { prisma } from "@/lib/db/prisma"

export type SmsIntent = "OTP" | "TRANSACTIONAL" | "MARKETING"

const SMS_API_URL = process.env.SMS_API_URL || ""
const SMS_API_KEY = process.env.SMS_API_KEY || ""
const SMS_CLIENT_ID = process.env.SMS_CLIENT_ID || "cavo"

export interface SendSMSOptions {
  phone: string
  message: string
  intent?: SmsIntent
}

/** Convert local Iranian 09… numbers (and common variants) to E.164. */
export function toE164(phone: string): string {
  const trimmed = phone.replace(/\s+/g, "").trim()
  const digits = trimmed.replace(/\D/g, "")
  if (trimmed.startsWith("+") && digits.length >= 10) {
    return `+${digits}`
  }
  if (digits.startsWith("0098") && digits.length >= 14) {
    return `+98${digits.slice(4)}`
  }
  if (digits.startsWith("98") && digits.length >= 12) {
    return `+${digits}`
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return `+98${digits.slice(1)}`
  }
  if (digits.length === 10 && digits.startsWith("9")) {
    return `+98${digits}`
  }
  return trimmed.startsWith("+") ? trimmed : `+${digits}`
}

export async function sendSMS({
  phone,
  message,
  intent = "TRANSACTIONAL",
}: SendSMSOptions): Promise<boolean> {
  const formattedPhone = toE164(phone)

  if (!SMS_API_KEY || !SMS_API_URL) {
    console.error("SMS_API_KEY or SMS_API_URL is not set")
    await prisma.sMSLog.create({
      data: {
        phone: formattedPhone,
        message,
        status: "failed",
        error: !SMS_API_KEY
          ? "SMS_API_KEY is not set"
          : "SMS_API_URL is not set",
      },
    })
    return false
  }

  try {
    const response = await axios.post(
      SMS_API_URL,
      {
        client_id: SMS_CLIENT_ID,
        intent,
        to: formattedPhone,
        body: message,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SMS_API_KEY}`,
        },
        timeout: 15_000,
        validateStatus: () => true,
      }
    )

    const payload = response.data as
      | { status?: string; error?: { message?: string } }
      | undefined
    const accepted =
      (response.status === 200 || response.status === 201) &&
      payload?.status !== "failed"

    await prisma.sMSLog.create({
      data: {
        phone: formattedPhone,
        message,
        status: accepted ? "sent" : "failed",
        error: accepted
          ? null
          : payload?.error?.message || `SMS HTTP ${response.status}`,
      },
    })

    return accepted
  } catch (error: unknown) {
    const err = error as { message?: string }
    console.error("SMS sending error:", err)
    await prisma.sMSLog.create({
      data: {
        phone: formattedPhone,
        message,
        status: "failed",
        error: err.message || "Unknown error",
      },
    })

    return false
  }
}

export async function sendOTP(phone: string, code: string): Promise<boolean> {
  const message = `کد تایید شما: ${code}\nکاوو لانژ`
  return sendSMS({ phone, message, intent: "OTP" })
}

export async function sendReservationConfirmation(
  phone: string,
  reservationDetails: {
    date: string
    sans: string
    section: string
    guestCount: number
  }
): Promise<boolean> {
  const message = `رزرو شما با موفقیت ثبت شد.\nتاریخ: ${reservationDetails.date}\nسانس: ${reservationDetails.sans}\nسکشن: ${reservationDetails.section}\nتعداد مهمان: ${reservationDetails.guestCount}\nکاوو لانژ`
  return sendSMS({ phone, message, intent: "TRANSACTIONAL" })
}
