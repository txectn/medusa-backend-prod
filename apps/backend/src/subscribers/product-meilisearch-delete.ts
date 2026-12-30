import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { removeProductsFromMeilisearch } from "../modules/search/meilisearch-indexer"

type ProductEventPayload = {
  id?: string
  ids?: string[]
}

export default async function productMeilisearchDeleteHandler({
  event,
}: SubscriberArgs<ProductEventPayload>) {
  const payload = event.data ?? {}
  const ids = Array.from(
    new Set([
      ...(payload.id ? [payload.id] : []),
      ...(payload.ids ?? []),
    ].filter(Boolean))
  )

  if (ids.length === 0) return

  try {
    await removeProductsFromMeilisearch(ids)
  } catch (err) {
    console.error("[meilisearch-sync] Failed deleting products:", ids, err)
  }
}

export const config: SubscriberConfig = {
  event: ["product.deleted"],
}