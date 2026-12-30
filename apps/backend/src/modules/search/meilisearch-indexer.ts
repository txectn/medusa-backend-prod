import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  ensureProductsIndexSettings,
  getMeilisearchClient,
  PRODUCTS_INDEX_NAME,
} from "./meilisearch-client"

type GraphQueryClient = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

type IndexableProduct = {
  id: string
  title?: string | null
  subtitle?: string | null
  description?: string | null
  handle?: string | null
  status?: string | null
  created_at?: string | Date | null
  updated_at?: string | Date | null
  metadata?: Record<string, unknown> | null
  collection_id?: string | null
  type_id?: string | null
  collection?: { title?: string | null } | null
  type?: { value?: string | null } | null
  brand?: { id?: string | null; name?: string | null } | null
  categories?: { id?: string | null; name?: string | null }[] | null
  tags?: { id?: string | null; value?: string | null }[] | null
  variants?: {
    sku?: string | null
    prices?: { amount?: number | null; currency_code?: string | null }[] | null
  }[] | null
}

const INDEX_FIELDS = [
  "id",
  "title",
  "subtitle",
  "description",
  "handle",
  "status",
  "created_at",
  "updated_at",
  "metadata",
  "collection_id",
  "type_id",
  "collection.title",
  "type.value",
  "brand.id",
  "brand.name",
  "categories.id",
  "categories.name",
  "tags.id",
  "tags.value",
  "variants.sku",
  "variants.prices.amount",
  "variants.prices.currency_code",
]

function toTimestamp(value: string | Date | null | undefined): number {
  if (!value) return 0
  const ts = new Date(value).getTime()
  return Number.isFinite(ts) ? ts : 0
}

function getMinPrice(product: IndexableProduct): number | null {
  const defaultCurrency = (
    process.env.MEILISEARCH_DEFAULT_CURRENCY || ""
  )
    .trim()
    .toLowerCase()

  const amounts: number[] = []

  for (const variant of product.variants ?? []) {
    for (const price of variant.prices ?? []) {
      if (
        defaultCurrency &&
        (price.currency_code ?? "").toLowerCase() !== defaultCurrency
      ) {
        continue
      }
      if (typeof price.amount === "number" && Number.isFinite(price.amount)) {
        amounts.push(price.amount)
      }
    }
  }

  return amounts.length > 0 ? Math.min(...amounts) : null
}

function toMeiliDocument(product: IndexableProduct) {
  const meta = product.metadata ?? {}
  const trendingScore = Number(
    meta.trending_score ?? meta.sold_count ?? meta.views ?? 0
  )

  return {
    id: product.id,
    title: product.title ?? "",
    subtitle: product.subtitle ?? "",
    description: product.description ?? "",
    handle: product.handle ?? "",
    status: product.status ?? "draft",
    collection_id: product.collection_id ?? null,
    collection_title: product.collection?.title ?? "",
    type_id: product.type_id ?? null,
    type_value: product.type?.value ?? "",
    brand_id: product.brand?.id ?? null,
    brand_name: product.brand?.name ?? "",
    category_ids: (product.categories ?? [])
      .map((c) => c.id)
      .filter((v): v is string => Boolean(v)),
    category_names: (product.categories ?? [])
      .map((c) => c.name)
      .filter((v): v is string => Boolean(v)),
    tag_ids: (product.tags ?? [])
      .map((t) => t.id)
      .filter((v): v is string => Boolean(v)),
    tag_values: (product.tags ?? [])
      .map((t) => t.value)
      .filter((v): v is string => Boolean(v)),
    skus: (product.variants ?? [])
      .map((v) => v.sku)
      .filter((v): v is string => Boolean(v)),
    min_price: getMinPrice(product),
    trending_score: Number.isFinite(trendingScore) ? trendingScore : 0,
    created_at_ts: toTimestamp(product.created_at),
    updated_at_ts: toTimestamp(product.updated_at),
  }
}

export async function syncProductsToMeilisearch(
  scope: { resolve: (key: string) => unknown },
  productIds?: string[]
): Promise<void> {
  const client = getMeilisearchClient()
  if (!client) return

  await ensureProductsIndexSettings()

  const query = scope.resolve(
    ContainerRegistrationKeys.QUERY
  ) as unknown as GraphQueryClient

  const filters: Record<string, unknown> =
    productIds && productIds.length > 0 ? { id: productIds } : {}

  const { data } = await query.graph({
    entity: "product",
    fields: INDEX_FIELDS,
    filters,
  })

  const products = data as IndexableProduct[]
  const index = client.index(PRODUCTS_INDEX_NAME)

  const foundIds = new Set(products.map((p) => p.id))
  const toDeleteIds: string[] = []

  if (productIds && productIds.length > 0) {
    for (const id of productIds) {
      if (!foundIds.has(id)) {
        toDeleteIds.push(id)
      }
    }
  }

  const docsToUpsert = products
    .filter((p) => p.status === "published")
    .map(toMeiliDocument)

  const draftOrUnpublishedIds = products
    .filter((p) => p.status !== "published")
    .map((p) => p.id)

  const idsToRemove = Array.from(
    new Set([...toDeleteIds, ...draftOrUnpublishedIds])
  )

  if (docsToUpsert.length > 0) {
    await index.addDocuments(docsToUpsert, { primaryKey: "id" })
  }

  if (idsToRemove.length > 0) {
    await index.deleteDocuments(idsToRemove)
  }
}

export async function removeProductsFromMeilisearch(
  productIds: string[]
): Promise<void> {
  if (!productIds.length) return
  const client = getMeilisearchClient()
  if (!client) return

  await client.index(PRODUCTS_INDEX_NAME).deleteDocuments(productIds)
}