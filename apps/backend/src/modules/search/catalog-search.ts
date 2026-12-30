import { getMeilisearchClient, PRODUCTS_INDEX_NAME } from "./meilisearch-client"

export type PromoScopeFilter = {
  appliesToAll: boolean
  productIds: Set<string>
  collectionIds: Set<string>
  categoryIds: Set<string>
  tagIds: Set<string>
}

export type CatalogSearchInput = {
  q: string
  filters?: {
    brandIds?: string[]
    categoryIds?: string[]
    collectionIds?: string[]
    tagIds?: string[]
    typeIds?: string[]
    minPrice?: number
    maxPrice?: number
    promoScope?: PromoScopeFilter | null
  }
  limit: number
  offset: number
}

export type CatalogSearchResult = {
  hits: { id: string }[]
  total: number
  facets: Record<string, Record<string, number>> | null
}

function escapeMeiliValue(val: string): string {
  return `"${val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
}

function buildInClause(field: string, values?: string[]): string | null {
  if (!values || values.length === 0) return null
  return `${field} IN [${values.map(escapeMeiliValue).join(", ")}]`
}

function buildFilterArray(
  filters: CatalogSearchInput["filters"]
): string[] {
  const clauses: string[] = ['status = "published"']
  if (!filters) return clauses

  const brandClause = buildInClause("brand_id", filters.brandIds)
  if (brandClause) clauses.push(brandClause)

  const catClause = buildInClause("category_ids", filters.categoryIds)
  if (catClause) clauses.push(catClause)

  const colClause = buildInClause("collection_id", filters.collectionIds)
  if (colClause) clauses.push(colClause)

  const tagClause = buildInClause("tag_ids", filters.tagIds)
  if (tagClause) clauses.push(tagClause)

  const typeClause = buildInClause("type_id", filters.typeIds)
  if (typeClause) clauses.push(typeClause)

  if (typeof filters.minPrice === "number") {
    clauses.push(`min_price >= ${filters.minPrice}`)
  }

  if (typeof filters.maxPrice === "number") {
    clauses.push(`min_price <= ${filters.maxPrice}`)
  }

  if (filters.promoScope && !filters.promoScope.appliesToAll) {
    const orParts: string[] = []
    const pIds = Array.from(filters.promoScope.productIds)
    const cIds = Array.from(filters.promoScope.collectionIds)
    const catIds = Array.from(filters.promoScope.categoryIds)
    const tIds = Array.from(filters.promoScope.tagIds)

    const pClause = buildInClause("id", pIds)
    if (pClause) orParts.push(pClause)

    const colPromoClause = buildInClause("collection_id", cIds)
    if (colPromoClause) orParts.push(colPromoClause)

    const catPromoClause = buildInClause("category_ids", catIds)
    if (catPromoClause) orParts.push(catPromoClause)

    const tagPromoClause = buildInClause("tag_ids", tIds)
    if (tagPromoClause) orParts.push(tagPromoClause)

    if (orParts.length > 0) {
      clauses.push(`(${orParts.join(" OR ")})`)
    }
  }

  return clauses
}

export async function searchCatalogProducts(
  input: CatalogSearchInput
): Promise<CatalogSearchResult | null> {
  const client = getMeilisearchClient()
  if (!client) return null

  const filter = buildFilterArray(input.filters)

  const res = await client.index(PRODUCTS_INDEX_NAME).search<{ id: string }>(
    input.q,
    {
      filter,
      limit: input.limit,
      offset: input.offset,
      attributesToRetrieve: ["id"],
      facets: ["brand_id", "category_ids", "collection_id", "tag_ids", "type_id"],
    }
  )

  return {
    hits: res.hits ?? [],
    total: res.estimatedTotalHits ?? res.hits?.length ?? 0,
    facets: res.facetDistribution ?? null,
  }
}