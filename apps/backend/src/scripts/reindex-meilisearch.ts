import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  ensureProductsIndexSettings,
  getMeilisearchClient,
  PRODUCTS_INDEX_NAME,
} from "../modules/search/meilisearch-client"
import { syncProductsToMeilisearch } from "../modules/search/meilisearch-indexer"

type ProductIdRow = {
  id: string
  status?: string | null
}

const BATCH_SIZE = 100

export default async function reindexMeilisearch({ container }: ExecArgs) {
  const client = getMeilisearchClient()
  if (!client) {
    console.warn(
      "[reindex-meilisearch] MEILISEARCH_HOST is not set; skipping backfill."
    )
    return
  }

  await ensureProductsIndexSettings()

  const query = container.resolve(ContainerRegistrationKeys.QUERY) as unknown as {
    graph: (args: {
      entity: string
      fields: string[]
      filters?: Record<string, unknown>
    }) => Promise<{ data: unknown[] }>
  }

  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "status"],
  })

  const products = data as ProductIdRow[]
  const publishedIds = products
    .filter((p) => p.status === "published")
    .map((p) => p.id)

  const nonPublishedIds = products
    .filter((p) => p.status !== "published")
    .map((p) => p.id)

  console.log(
    `[reindex-meilisearch] Found ${publishedIds.length} published products and ${nonPublishedIds.length} non-published products.`
  )

  for (let i = 0; i < publishedIds.length; i += BATCH_SIZE) {
    const batch = publishedIds.slice(i, i + BATCH_SIZE)
    await syncProductsToMeilisearch(container, batch)
    console.log(
      `[reindex-meilisearch] Synced batch ${Math.floor(i / BATCH_SIZE) + 1} (${batch.length} products)`
    )
  }

  if (nonPublishedIds.length > 0) {
    const index = client.index(PRODUCTS_INDEX_NAME)
    for (let i = 0; i < nonPublishedIds.length; i += BATCH_SIZE) {
      const batch = nonPublishedIds.slice(i, i + BATCH_SIZE)
      await index.deleteDocuments(batch)
    }
    console.log(
      `[reindex-meilisearch] Removed ${nonPublishedIds.length} draft/non-published products from index.`
    )
  }

  console.log("[reindex-meilisearch] Backfill complete.")
}