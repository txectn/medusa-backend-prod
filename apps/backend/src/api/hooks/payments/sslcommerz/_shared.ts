import type { MedusaRequest } from "@medusajs/framework/http"

export type SSLCommerzCallbackPayload = Record<string, string>

export function extractCallbackPayload(req: MedusaRequest): SSLCommerzCallbackPayload {
  const out: SSLCommerzCallbackPayload = {}

  const query = (req.query || {}) as Record<string, unknown>
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") {
      out[key] = value
    }
  }

  const body = req.body
  if (body && typeof body === "object" && !Array.isArray(body)) {
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      if (value !== undefined && value !== null) {
        out[key] = String(value)
      }
    }
  }

  return out
}

export function getStorefrontUrl(): string {
  return (process.env.SSLCOMMERZ_STOREFRONT_URL || "http://localhost:3000").replace(/\/+$/, "")
}

export function getSslCommerzBaseUrl(): string {
  return process.env.SSLCOMMERZ_IS_LIVE === "true"
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com"
}

export async function validateSslCommerzTransaction(params: {
  valId: string
  expectedTranId?: string
  expectedAmount?: string
}) {
  const storeId = process.env.SSLCOMMERZ_STORE_ID
  const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWORD

  if (!storeId || !storePasswd) {
    return { valid: false, reason: "missing_credentials", result: null }
  }

  const url = new URL(`${getSslCommerzBaseUrl()}/validator/api/validationserverAPI.php`)
  url.searchParams.set("val_id", params.valId)
  url.searchParams.set("store_id", storeId)
  url.searchParams.set("store_passwd", storePasswd)
  url.searchParams.set("v", "1")
  url.searchParams.set("format", "json")

  const response = await fetch(url.toString())
  const result = (await response.json()) as Record<string, unknown>

  const status = String(result.status || "")
  const validStatus = status === "VALID" || status === "VALIDATED"
  const matchesTran =
    !params.expectedTranId || String(result.tran_id || "") === params.expectedTranId
  const matchesAmount =
    !params.expectedAmount ||
    Math.abs(Number(result.amount) - Number(params.expectedAmount)) < 0.01

  return {
    valid: validStatus && matchesTran && matchesAmount,
    reason: validStatus ? "ok" : `invalid_status_${status || "empty"}`,
    result,
  }
}