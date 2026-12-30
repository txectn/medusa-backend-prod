export const PRODUCTS_INDEX_NAME =
  process.env.MEILISEARCH_PRODUCTS_INDEX || "products"

export type MeiliSearchHitResponse<T = Record<string, unknown>> = {
  hits: T[]
  estimatedTotalHits?: number
  facetDistribution?: Record<string, Record<string, number>>
}

export type MeiliSearchIndexLike = {
  updateSettings: (settings: Record<string, unknown>) => Promise<unknown>
  search: <T = Record<string, unknown>>(
    query: string,
    options?: Record<string, unknown>
  ) => Promise<MeiliSearchHitResponse<T>>
  addDocuments: (
    docs: Record<string, unknown>[],
    options?: { primaryKey?: string }
  ) => Promise<unknown>
  deleteDocuments: (ids: string[]) => Promise<unknown>
}

export type MeiliSearchClientLike = {
  index: (name: string) => MeiliSearchIndexLike
}

let clientInstance: MeiliSearchClientLike | null = null

function createHttpClient(
  host: string,
  apiKey?: string
): MeiliSearchClientLike {
  const baseUrl = host.replace(/\/+$/, "")
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }

  return {
    index(name: string): MeiliSearchIndexLike {
      const uid = encodeURIComponent(name)
      return {
        async updateSettings(settings) {
          const res = await fetch(`${baseUrl}/indexes/${uid}/settings`, {
            method: "PATCH",
            headers,
            body: JSON.stringify(settings),
          })
          if (!res.ok) {
            const body = await res.text().catch(() => "")
            throw new Error(
              `Meilisearch updateSettings failed (${res.status}): ${body}`
            )
          }
          return res.json()
        },
        async search<T = Record<string, unknown>>(
          q: string,
          options: Record<string, unknown> = {}
        ) {
          const res = await fetch(`${baseUrl}/indexes/${uid}/search`, {
            method: "POST",
            headers,
            body: JSON.stringify({ q, ...options }),
          })
          if (!res.ok) {
            const body = await res.text().catch(() => "")
            throw new Error(
              `Meilisearch search failed (${res.status}): ${body}`
            )
          }
          return (await res.json()) as MeiliSearchHitResponse<T>
        },
        async addDocuments(docs, options) {
          const query = options?.primaryKey
            ? `?primaryKey=${encodeURIComponent(options.primaryKey)}`
            : ""
          const res = await fetch(
            `${baseUrl}/indexes/${uid}/documents${query}`,
            {
              method: "POST",
              headers,
              body: JSON.stringify(docs),
            }
          )
          if (!res.ok) {
            const body = await res.text().catch(() => "")
            throw new Error(
              `Meilisearch addDocuments failed (${res.status}): ${body}`
            )
          }
          return res.json()
        },
        async deleteDocuments(ids) {
          const res = await fetch(
            `${baseUrl}/indexes/${uid}/documents/delete-batch`,
            {
              method: "POST",
              headers,
              body: JSON.stringify(ids),
            }
          )
          if (!res.ok) {
            const body = await res.text().catch(() => "")
            throw new Error(
              `Meilisearch deleteDocuments failed (${res.status}): ${body}`
            )
          }
          return res.json()
        },
      }
    },
  }
}

export function getMeilisearchClient(): MeiliSearchClientLike | null {
  const host = process.env.MEILISEARCH_HOST?.trim()
  const apiKey = process.env.MEILISEARCH_API_KEY?.trim()

  if (!host) {
    return null
  }

  if (!clientInstance) {
    clientInstance = createHttpClient(host, apiKey || undefined)
  }

  return clientInstance
}

export async function ensureProductsIndexSettings(): Promise<void> {
  const client = getMeilisearchClient()
  if (!client) return

  const index = client.index(PRODUCTS_INDEX_NAME)

  await index.updateSettings({
    searchableAttributes: [
      "title",
      "brand_name",
      "skus",
      "handle",
      "subtitle",
      "category_names",
      "tag_values",
      "collection_title",
      "description",
    ],
    filterableAttributes: [
      "id",
      "status",
      "brand_id",
      "category_ids",
      "collection_id",
      "tag_ids",
      "type_id",
      "min_price",
    ],
    sortableAttributes: [
      "min_price",
      "trending_score",
      "updated_at_ts",
      "created_at_ts",
    ],
    rankingRules: [
      "words",
      "typo",
      "proximity",
      "attribute",
      "sort",
      "exactness",
    ],
    typoTolerance: {
      enabled: true,
      minWordSizeForTypos: {
        oneTypo: 4,
        twoTypos: 8,
      },
    },
  })
}