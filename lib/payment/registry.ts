/**
 * Gateway registry: slug -> adapter for initiate, verifyCallback, verify.
 * Adding a new gateway = implement adapter + register here + add DB row (and env).
 */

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

export interface GatewayAdapter {
  initiate(
    amount: number,
    orderId: string,
    callbackUrl: string
  ): Promise<PaymentResponse>
  verifyCallback(
    token: string,
    resCode: string,
    refNum?: string
  ): PaymentVerification
  verify(token: string, refNum: string): Promise<PaymentVerification>
}

const registry = new Map<string, GatewayAdapter>()

export function registerGateway(slug: string, adapter: GatewayAdapter): void {
  registry.set(slug, adapter)
}

export function getGateway(slug: string): GatewayAdapter | undefined {
  return registry.get(slug)
}

export function getRegisteredSlugs(): string[] {
  return Array.from(registry.keys())
}

// Register band_saman (reads env inside the adapter)
import {
  initiatePayment,
  verifyPaymentCallback,
  verifyPayment,
} from "./band-saman"

registerGateway("band_saman", {
  initiate: (amount, orderId, callbackUrl) =>
    initiatePayment(amount, orderId, callbackUrl),
  verifyCallback: (token, resCode, refNum) =>
    verifyPaymentCallback(token, resCode, refNum),
  verify: (token, refNum) => verifyPayment(token, refNum),
})
