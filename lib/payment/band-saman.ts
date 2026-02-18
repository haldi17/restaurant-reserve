import axios from "axios"
import crypto from "crypto"

const MERCHANT_ID = process.env.BAND_SAMAN_MERCHANT_ID || ""
const TERMINAL_ID = process.env.BAND_SAMAN_TERMINAL_ID || ""
const SECRET_KEY = process.env.BAND_SAMAN_SECRET_KEY || ""
const CALLBACK_URL = process.env.BAND_SAMAN_CALLBACK_URL || ""

export interface PaymentRequest {
  amount: number
  orderId: string
  callbackUrl: string
  additionalData?: string
}

export interface PaymentResponse {
  success: boolean
  token?: string
  paymentUrl?: string
  error?: string
}

export interface PaymentVerification {
  success: boolean
  refNum?: string
  transactionId?: string
  error?: string
}

/**
 * Initialize payment with Band Saman gateway
 */
export async function initiatePayment(
  amount: number,
  orderId: string,
  callbackUrl?: string
): Promise<PaymentResponse> {
  try {
    // Convert amount to Rials (if in Tomans)
    const amountInRials = amount * 10

    // Create payment request
    const paymentData = {
      MerchantID: MERCHANT_ID,
      TerminalID: TERMINAL_ID,
      Amount: amountInRials,
      OrderId: orderId,
      CallBackUrl: callbackUrl || CALLBACK_URL,
      AdditionalData: "",
    }

    // Generate sign data
    const signData = `${paymentData.TerminalID};${paymentData.OrderId};${paymentData.Amount}`
    const sign = crypto
      .createHash("sha256")
      .update(signData + SECRET_KEY)
      .digest("hex")

    // Send request to Band Saman gateway
    // Note: Replace with actual Band Saman API endpoint
    const response = await axios.post(
      "https://sep.shaparak.ir/payment/init", // Placeholder - replace with actual endpoint
      {
        ...paymentData,
        Sign: sign,
      },
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    )

    if (response.data && response.data.Token) {
      return {
        success: true,
        token: response.data.Token,
        paymentUrl: `https://sep.shaparak.ir/payment/start/${response.data.Token}`, // Placeholder
      }
    }

    return {
      success: false,
      error: "Failed to initialize payment",
    }
  } catch (error: any) {
    console.error("Payment initiation error:", error)
    return {
      success: false,
      error: error.message || "Payment initiation failed",
    }
  }
}

/**
 * Verify payment callback from Band Saman
 */
export function verifyPaymentCallback(
  token: string,
  resCode: string,
  refNum?: string
): PaymentVerification {
  // Verify response code
  if (resCode !== "0") {
    return {
      success: false,
      error: `Payment failed with code: ${resCode}`,
    }
  }

  // Verify reference number if provided
  if (refNum) {
    return {
      success: true,
      refNum,
      transactionId: refNum,
    }
  }

  return {
    success: true,
  }
}

/**
 * Verify payment status with gateway
 */
export async function verifyPayment(
  token: string,
  refNum: string
): Promise<PaymentVerification> {
  try {
    // Create verification request
    const verifyData = {
      Token: token,
      RefNum: refNum,
    }

    // Generate sign
    const signData = `${refNum};${token}`
    const sign = crypto
      .createHash("sha256")
      .update(signData + SECRET_KEY)
      .digest("hex")

    // Send verification request
    // Note: Replace with actual Band Saman verification endpoint
    const response = await axios.post(
      "https://sep.shaparak.ir/payment/verify", // Placeholder
      {
        ...verifyData,
        Sign: sign,
      }
    )

    if (response.data && response.data.Success) {
      return {
        success: true,
        refNum: response.data.RefNum,
        transactionId: response.data.RefNum,
      }
    }

    return {
      success: false,
      error: "Payment verification failed",
    }
  } catch (error: any) {
    console.error("Payment verification error:", error)
    return {
      success: false,
      error: error.message || "Payment verification failed",
    }
  }
}
