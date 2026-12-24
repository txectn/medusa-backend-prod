import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import {
  extractCallbackPayload,
  getStorefrontUrl,
  validateSslCommerzTransaction,
} from "../_shared"

async function handleSuccess(req: MedusaRequest, res: MedusaResponse) {
  const payload = extractCallbackPayload(req)
  const tranId = payload.tran_id || ""
  const valId = payload.val_id || ""
  const storefront = getStorefrontUrl()

  if (!valId) {
    return res.redirect(
      `${storefront}/checkout?payment=failed&reason=missing_val_id&tran_id=${encodeURIComponent(tranId)}`
    )
  }

  const validation = await validateSslCommerzTransaction({
    valId,
    expectedTranId: tranId || undefined,
    expectedAmount: payload.amount || undefined,
  })

  if (!validation.valid) {
    return res.redirect(
      `${storefront}/checkout?payment=failed&reason=${encodeURIComponent(validation.reason)}&tran_id=${encodeURIComponent(tranId)}`
    )
  }

  try {
    const paymentModule = req.scope.resolve(Modules.PAYMENT) as unknown as {
      listPaymentCollections?: (
        filters: Record<string, unknown>,
        config?: Record<string, unknown>
      ) => Promise<
        Array<{
          id: string
          currency_code?: string
          payment_sessions?: Array<{
            id: string
            status?: string
            provider_id?: string
            data?: Record<string, unknown>
          }>
        }>
      >
      authorizePaymentSession?: (
        sessionId: string,
        context: Record<string, unknown>
      ) => Promise<unknown>
      updatePaymentSession?: (input: Record<string, unknown>) => Promise<unknown>
    }

    if (paymentModule.listPaymentCollections) {
      const collections = await paymentModule.listPaymentCollections(
        {},
        { relations: ["payment_sessions"] }
      )

      const matchingCollection = collections.find((col) =>
        (col.payment_sessions || []).some((session) => session.data?.tran_id === tranId)
      )
      const matchingSession = matchingCollection?.payment_sessions?.find(
        (session) => session.data?.tran_id === tranId
      )

      if (matchingSession && matchingSession.status !== "authorized") {
        if (paymentModule.updatePaymentSession) {
          const sessionData = (matchingSession.data || {}) as Record<string, unknown>
          const validationRecord = (validation.result || {}) as Record<string, unknown>

          await paymentModule.updatePaymentSession({
            id: matchingSession.id,
            currency_code:
              matchingCollection?.currency_code ||
              (typeof sessionData.currency_code === "string"
                ? sessionData.currency_code
                : "BDT"),
            amount: Number(sessionData.amount ?? validationRecord.amount ?? 0),
            data: {
              ...sessionData,
              val_id: valId,
              bank_tran_id: validationRecord.bank_tran_id,
              status: "authorized",
              validation: validation.result,
            },
          })
        }

        if (paymentModule.authorizePaymentSession) {
          await paymentModule.authorizePaymentSession(matchingSession.id, {
            val_id: valId,
          })
        }
      }
    }
  } catch (err) {
    const logger = req.scope.resolve("logger") as { warn?: (msg: string) => void }
    logger?.warn?.(
      `[sslcommerz/success] Session sync warning for ${tranId}: ${(err as Error).message}`
    )
  }

  const redirectUrl = new URL(`${storefront}/checkout`)
  redirectUrl.searchParams.set("payment", "success")
  if (tranId) redirectUrl.searchParams.set("tran_id", tranId)
  if (valId) redirectUrl.searchParams.set("val_id", valId)

  return res.redirect(redirectUrl.toString())
}

export const POST = handleSuccess
export const GET = handleSuccess