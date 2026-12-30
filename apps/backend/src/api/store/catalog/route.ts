import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { searchCatalogProducts } from "../../../modules/search/catalog-search"

type BrandWithProducts = {
  id: string
  products?: { id: string }[]
}

type VariantPrice = {
  amount?: number
  currency_code?: string
}

type ProductVariant = {
  id: string
  title?: string
  sku?: string | null
  prices?: VariantPrice[]
}

type CatalogProduct = {
  id: string
  title?: string
  subtitle?: string | null
  description?: string | null
  handle?: string
  thumbnail?: string | null
  status?: string
  created_at?: string | Date
  updated_at?: string | Date
  metadata?: Record<string, unknown> | null
  collection_id?: string | null
  type_id?: string | null
  collection?: {
    id: string
    title?: string
    handle?: string
  } | null
  type?: {
    id: string
    value?: string
  } | null
  tags?: {
    id: string
    value?: string
  }[]
  categories?: {
    id: string
    name?: string
    handle?: string
  }[]
  brand?: {
    id: string
    name?: string
  } | null
  variants?: ProductVariant[]
  images?: {
    id: string
    url?: string
  }[]
}

type GraphQueryClient = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

type SortOption = "relevant" | "trending" | "newest" | "price_asc" | "price_desc"

const DEFAULT_FIELDS = [
  "id",
  "title",
  "subtitle",
  "description",
  "handle",
  "thumbnail",
  "status",
  "created_at",
  "updated_at",
  "metadata",
  "collection_id",
  "type_id",
  "collection.id",
  "collection.title",
  "collection.handle",
  "type.id",
  "type.value",
  "tags.id",
  "tags.value",
  "categories.id",
  "categories.name",
  "categories.handle",
  "brand.id",
  "brand.name",
  "variants.id",
  "variants.title",
  "variants.sku",
  "variants.prices.amount",
  "variants.prices.currency_code",
  "images.id",
  "images.url",
]

function toStringArray(value: unknown): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  return [String(value)].filter(Boolean)
}

function parseNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined
  const num = Number(value)
  return Number.isFinite(num) ? num : undefined
}

function parseSort(raw: unknown, hasQuery: boolean): SortOption {
  const val = typeof raw === "string" ? raw.trim().toLowerCase() : ""
  if (
    val === "relevant" ||
    val === "trending" ||
    val === "newest" ||
    val === "price_asc" ||
    val === "price_desc"
  ) {
    return val
  }
  return hasQuery ? "relevant" : "newest"
}

function parseRequestedFields(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw.trim()) return []
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  )
}

function pickProductKeys(
  product: Record<string, unknown>,
  fields: string[]
): Record<string, unknown> {
  const topLevelKeys = Array.from(
    new Set(fields.map((f) => f.split(".")[0]).filter(Boolean))
  )
  const out: Record<string, unknown> = {}

  for (const key of topLevelKeys) {
    if (key in product) {
      out[key] = product[key]
    }
  }

  return out
}

function getProductMinPrice(
  product: CatalogProduct,
  currencyCode?: string
): number | null {
  const amounts: number[] = []
  for (const variant of product.variants ?? []) {
    for (const price of variant.prices ?? []) {
      if (
        currencyCode &&
        (price.currency_code ?? "").toLowerCase() !== currencyCode
      ) {
        continue
      }
      if (typeof price.amount === "number") {
        amounts.push(price.amount)
      }
    }
  }
  return amounts.length > 0 ? Math.min(...amounts) : null
}

function computeRelevanceScore(product: CatalogProduct, qLower: string): number {
  let score = 0
  const title = (product.title ?? "").toLowerCase()
  const handle = (product.handle ?? "").toLowerCase()
  const subtitle = (product.subtitle ?? "").toLowerCase()
  const brand = (product.brand?.name ?? "").toLowerCase()
  const description = (product.description ?? "").toLowerCase()

  if (title === qLower) score += 100
  else if (title.startsWith(qLower)) score += 60
  else if (title.includes(qLower)) score += 40

  if (brand.includes(qLower)) score += 25
  if (handle.includes(qLower)) score += 20
  if (subtitle.includes(qLower)) score += 15
  if (description.includes(qLower)) score += 5

  return score
}

async function resolveBrandProductIds(
  query: GraphQueryClient,
  brandIds: string[]
): Promise<string[]> {
  if (brandIds.length === 0) return []
  const { data: brands } = await query.graph({
    entity: "brand",
    fields: ["id", "products.id"],
    filters: { id: brandIds },
  })

  return Array.from(
    new Set(
      (brands as BrandWithProducts[]).flatMap((b) =>
        (b.products ?? []).map((p) => p.id).filter(Boolean)
      )
    )
  )
}

async function resolvePromotionProductScope(
  query: GraphQueryClient,
  promotionIds: string[]
): Promise<{
  appliesToAll: boolean
  productIds: Set<string>
  collectionIds: Set<string>
  categoryIds: Set<string>
  tagIds: Set<string>
}> {
  const scope = {
    appliesToAll: false,
    productIds: new Set<string>(),
    collectionIds: new Set<string>(),
    categoryIds: new Set<string>(),
    tagIds: new Set<string>(),
  }

  if (promotionIds.length === 0) return scope

  const { data: promotions } = await query.graph({
    entity: "promotion",
    fields: [
      "id",
      "application_method.target_type",
      "application_method.target_rules.attribute",
      "application_method.target_rules.operator",
      "application_method.target_rules.values.value",
    ],
    filters: { id: promotionIds },
  })

  for (const promo of promotions as Record<string, unknown>[]) {
    const appMethod = promo.application_method as
      | {
          target_type?: string
          target_rules?: {
            attribute?: string
            operator?: string
            values?: { value?: string }[]
          }[]
        }
      | undefined

    const targetRules = appMethod?.target_rules ?? []
    if (targetRules.length === 0) {
      scope.appliesToAll = true
      return scope
    }

    for (const rule of targetRules) {
      const attr = rule.attribute ?? ""
      const values = (rule.values ?? [])
        .map((v) => v.value)
        .filter((v): v is string => Boolean(v))

      if (attr.includes("product_id") || attr === "items.product.id") {
        values.forEach((v) => scope.productIds.add(v))
      } else if (attr.includes("collection_id")) {
        values.forEach((v) => scope.collectionIds.add(v))
      } else if (attr.includes("category_id") || attr.includes("categories.id")) {
        values.forEach((v) => scope.categoryIds.add(v))
      } else if (attr.includes("tag_id") || attr.includes("tags.id")) {
        values.forEach((v) => scope.tagIds.add(v))
      }
    }
  }

  return scope
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(
    ContainerRegistrationKeys.QUERY
  ) as unknown as GraphQueryClient

  const limit = Math.min(Math.max(Number(req.query.limit ?? 12) || 12, 1), 100)
  const offset = Math.max(Number(req.query.offset ?? 0) || 0, 0)

  const q = typeof req.query.q === "string" ? req.query.q.trim() : ""
  const brandIds = toStringArray(req.query.brand_id)
  const categoryIds = toStringArray(req.query.category_id)
  const collectionIds = toStringArray(req.query.collection_id)
  const tagIds = toStringArray(req.query.tag_id)
  const typeIds = toStringArray(req.query.type_id)
  const promotionIds = toStringArray(req.query.promotion_id)
  const requestedFields = parseRequestedFields(req.query.fields)

  const minPrice = parseNumber(req.query.min_price)
  const maxPrice = parseNumber(req.query.max_price)
  const sort = parseSort(req.query.sort, Boolean(q))

  let currencyCode =
    typeof req.query.currency_code === "string"
      ? req.query.currency_code.trim().toLowerCase()
      : ""

  const regionId =
    typeof req.query.region_id === "string" ? req.query.region_id.trim() : ""

  if (!currencyCode && regionId) {
    try {
      const regionModule = req.scope.resolve(Modules.REGION) as {
        retrieveRegion?: (id: string) => Promise<{ currency_code?: string }>
      }
      const region = await regionModule.retrieveRegion?.(regionId)
      if (region?.currency_code) {
        currencyCode = region.currency_code.toLowerCase()
      }
    } catch {
      // Continue without currency filter
    }
  }

  // 1. Resolve brand -> product IDs
  let brandProductIds: string[] = []
  if (brandIds.length > 0) {
    brandProductIds = await resolveBrandProductIds(query, brandIds)
    if (brandProductIds.length === 0) {
      return res.json({ products: [], count: 0, limit, offset, facets: null })
    }
  }

  // 2. Resolve promotion -> target scope
  const promoScope =
    promotionIds.length > 0
      ? await resolvePromotionProductScope(query, promotionIds)
      : null

  if (
    promoScope &&
    !promoScope.appliesToAll &&
    promoScope.productIds.size === 0 &&
    promoScope.collectionIds.size === 0 &&
    promoScope.categoryIds.size === 0 &&
    promoScope.tagIds.size === 0
  ) {
    return res.json({ products: [], count: 0, limit, offset, facets: null })
  }

  let items: CatalogProduct[] = []
  let facets: Record<string, unknown> | null = null
  let totalCount = 0
  let usedMeili = false

  // 3. Meilisearch path for text queries (including price & promo filtering)
  const canUseMeili = Boolean(q)

  if (canUseMeili) {
    try {
      const searchRes = await searchCatalogProducts({
        q,
        filters: {
          brandIds,
          categoryIds,
          collectionIds,
          tagIds,
          typeIds,
          minPrice,
          maxPrice,
          promoScope,
        },
        limit: sort === "relevant" ? limit : 100,
        offset: sort === "relevant" ? offset : 0,
      })

      if (searchRes) {
        facets = searchRes.facets
        const hitIds = searchRes.hits.map((h) => h.id)

        if (hitIds.length === 0) {
          return res.json({ products: [], count: 0, limit, offset, facets })
        }

        const { data: hydrated } = await query.graph({
          entity: "product",
          fields: DEFAULT_FIELDS,
          filters: { id: hitIds, status: "published" },
        })

        const byId = new Map<string, CatalogProduct>(
          (hydrated as CatalogProduct[]).map((p) => [p.id, p])
        )

        items = hitIds
          .map((id) => byId.get(id))
          .filter((p): p is CatalogProduct => Boolean(p))

        totalCount = sort === "relevant" ? searchRes.total : items.length
        usedMeili = true
      }
    } catch {
      usedMeili = false
    }
  }

  // 4. Fallback / non-search path via query.graph
  if (!usedMeili) {
    const graphFilters: Record<string, unknown> = { status: "published" }
    if (brandProductIds.length > 0) graphFilters.id = brandProductIds
    if (collectionIds.length > 0) graphFilters.collection_id = collectionIds
    if (typeIds.length > 0) graphFilters.type_id = typeIds

    const { data: products } = await query.graph({
      entity: "product",
      fields: DEFAULT_FIELDS,
      filters: graphFilters,
    })

    items = products as CatalogProduct[]

    const catSet = categoryIds.length > 0 ? new Set(categoryIds) : null
    const tagSet = tagIds.length > 0 ? new Set(tagIds) : null
    const qLower = q.toLowerCase()

    items = items.filter((p) => {
      if (catSet && !(p.categories ?? []).some((c) => catSet.has(c.id))) {
        return false
      }

      if (tagSet && !(p.tags ?? []).some((t) => tagSet.has(t.id))) {
        return false
      }

      if (promoScope && !promoScope.appliesToAll) {
        const matchesProduct = promoScope.productIds.has(p.id)
        const matchesCollection = Boolean(
          p.collection_id && promoScope.collectionIds.has(p.collection_id)
        )
        const matchesCategory = (p.categories ?? []).some((c) =>
          promoScope.categoryIds.has(c.id)
        )
        const matchesTag = (p.tags ?? []).some((t) =>
          promoScope.tagIds.has(t.id)
        )
        if (
          !matchesProduct &&
          !matchesCollection &&
          !matchesCategory &&
          !matchesTag
        ) {
          return false
        }
      }

      if (qLower) {
        const haystacks = [
          p.title,
          p.subtitle,
          p.description,
          p.handle,
          p.brand?.name,
          ...(p.variants ?? []).map((v) => v.sku),
          ...(p.variants ?? []).map((v) => v.title),
          ...(p.tags ?? []).map((t) => t.value),
        ]
        const hit = haystacks.some(
          (val) => typeof val === "string" && val.toLowerCase().includes(qLower)
        )
        if (!hit) return false
      }

      if (minPrice !== undefined || maxPrice !== undefined) {
        const price = getProductMinPrice(p, currencyCode || undefined)
        if (price === null) return false
        if (minPrice !== undefined && price < minPrice) return false
        if (maxPrice !== undefined && price > maxPrice) return false
      }

      return true
    })

    totalCount = items.length
  }

  // 5. Sort when not already rank-ordered by Meilisearch
  const qLower = q.toLowerCase()
  const needsClientSort = !(usedMeili && sort === "relevant")

  if (needsClientSort) {
    items = [...items].sort((a, b) => {
      if (sort === "relevant" && qLower) {
        return (
          computeRelevanceScore(b, qLower) - computeRelevanceScore(a, qLower)
        )
      }

      if (sort === "trending") {
        const scoreA = Number(
          a.metadata?.trending_score ??
            a.metadata?.sold_count ??
            a.metadata?.views ??
            0
        )
        const scoreB = Number(
          b.metadata?.trending_score ??
            b.metadata?.sold_count ??
            b.metadata?.views ??
            0
        )
        if (scoreB !== scoreA) return scoreB - scoreA
        return (
          new Date(b.updated_at ?? 0).getTime() -
          new Date(a.updated_at ?? 0).getTime()
        )
      }

      if (sort === "price_asc" || sort === "price_desc") {
        const pa = getProductMinPrice(a, currencyCode || undefined)
        const pb = getProductMinPrice(b, currencyCode || undefined)

        if (pa === null && pb === null) return 0
        if (pa === null) return 1
        if (pb === null) return -1

        return sort === "price_asc" ? pa - pb : pb - pa
      }

      return (
        new Date(b.created_at ?? 0).getTime() -
        new Date(a.created_at ?? 0).getTime()
      )
    })
  }

  // 6. Paginate for non-Meili or client-sorted Meili responses
  if (!usedMeili || sort !== "relevant") {
    items = items.slice(offset, offset + limit)
  }

  // 7. Apply requested field projection last
  const projectedProducts =
    requestedFields.length > 0
      ? items.map((item) =>
          pickProductKeys(item as Record<string, unknown>, requestedFields)
        )
      : items

  return res.json({
    products: projectedProducts,
    count: totalCount,
    limit,
    offset,
    facets,
  })
}