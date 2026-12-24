import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import {
  extractCallbackPayload,
  validateSslCommerzTransaction,
} from "../_shared"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const payload = extractCallbackPayload(req)
  const tranId = payload.tran_id || ""
  const valId = payload.val_id || ""

  if (!tranId || !valId) {
    return res.status(400).json({
      received: false,
      error: "Missing tran_id or val_id",
    })
  }

  const validation = await validateSslCommerzTransaction({
    valId,
    expectedTranId: tranId,
    expectedAmount: payload.amount || undefined,
  })

  if (!validation.valid) {
    return res.status(400).json({
      received: false,
      tran_id: tranId,
      reason: validation.reason,
    })
  }

  try {
    const paymentModule = req.scope.resolve(Modules.PAYMENT) as unknown as {
      listPaymentCollections?: (filters: Record<string, unknown>, config?: Record<string, unknown>) => Promise<Array<{ id: string; payment_sessions?: Array<{ id: string; status?: string; data?: Record<string, unknown> }> }>>
      authorizePaymentSession?: (sessionId: string, context: Record<string, unknown>) => Promise<unknown>
      updatePaymentSession?: (input: Record<string, unknown>) => Promise<unknown>
    }

    if (paymentModule.listPaymentCollections) {
      const collections = await paymentModule.listPaymentCollections(
        {},
        { relations: ["payment_sessions"] }
      )

      const matchingSession = collections
        .flatMap((col) => col.payment_sessions || [])
        .find((session) => session.data?.tran_id === tranId)

      if (matchingSession && matchingSession.status !== "authorized") {
        if (paymentModule.updatePaymentSession) {
          await paymentModule.updatePaymentSession({
            id: matchingSession.id,
            data: {
              ...(matchingSession.data || {}),
              val_id: valId,
              status: "authorized",
              ipn_validated: true,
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
      `[sslcommerz/ipn] Session sync warning for ${tranId}: ${(err as Error).message}`
    )
  }

  return res.status(200).json({
    received: true,
    tran_id: tranId,
    val_id: valId,
    status: "VALIDATED",
  })
}