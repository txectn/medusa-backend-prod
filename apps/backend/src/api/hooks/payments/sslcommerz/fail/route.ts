import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { extractCallbackPayload, getStorefrontUrl } from "../_shared"

async function handleFail(req: MedusaRequest, res: MedusaResponse) {
  const payload = extractCallbackPayload(req)
  const redirectUrl = new URL(`${getStorefrontUrl()}/checkout`)
  redirectUrl.searchParams.set("payment", "failed")
  if (payload.tran_id) redirectUrl.searchParams.set("tran_id", payload.tran_id)
  if (payload.error) redirectUrl.searchParams.set("reason", payload.error)

  return res.redirect(redirectUrl.toString())
}

export const POST = handleFail
export const GET = handleFail