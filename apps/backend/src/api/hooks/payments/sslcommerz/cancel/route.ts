import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { extractCallbackPayload, getStorefrontUrl } from "../_shared"

async function handleCancel(req: MedusaRequest, res: MedusaResponse) {
  const payload = extractCallbackPayload(req)
  const redirectUrl = new URL(`${getStorefrontUrl()}/checkout`)
  redirectUrl.searchParams.set("payment", "canceled")
  if (payload.tran_id) redirectUrl.searchParams.set("tran_id", payload.tran_id)

  return res.redirect(redirectUrl.toString())
}

export const POST = handleCancel
export const GET = handleCancel