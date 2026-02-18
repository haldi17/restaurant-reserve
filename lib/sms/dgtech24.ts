import axios from "axios"
import { prisma } from "@/lib/db/prisma"

const SMS_API_URL = process.env.SMS_API_URL || "https://api.dgtech24.com/v1/sms-temp"
const SMS_API_KEY = process.env.SMS_API_KEY || ""

export interface SendSMSOptions {
  phone: string
  message: string
}

export async function sendSMS({ phone, message }: SendSMSOptions): Promise<boolean> {
  try {
    // Format phone number (remove spaces, ensure it starts with 0 or country code)
    const formattedPhone = phone.replace(/\s+/g, "").trim()
    
    const response = await axios.post(
      SMS_API_URL,
      {
        messageBodies: [message],
        recipientNumbers: formattedPhone,
      },
      {
        headers: {
          "Content-Type": "application/json",
          ...(SMS_API_KEY && { Authorization: `Bearer ${SMS_API_KEY}` }),
        },
      }
    )

    // Log SMS to database
    await prisma.sMSLog.create({
      data: {
        phone: formattedPhone,
        message,
        status: "sent",
      },
    })

    return response.status === 200 || response.status === 201
  } catch (error: any) {
    console.error("SMS sending error:", error)
    
    // Log failed SMS
    await prisma.sMSLog.create({
      data: {
        phone,
        message,
        status: "failed",
        error: error.message || "Unknown error",
      },
    })

    return false
  }
}

export async function sendOTP(phone: string, code: string): Promise<boolean> {
  const message = `کد تایید شما: ${code}\nکاوو لانژ`
  return sendSMS({ phone, message })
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
  return sendSMS({ phone, message })
}
