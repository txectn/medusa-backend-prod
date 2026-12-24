import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type BrandWithProducts = {
  id: string
  products?: { id: string }[]
}

type CatalogProduct = {
  id: string
  title?: string
  subtitle?: string | null
  handle?: string
  thumbnail?: string | null
  status?: string
  collection_id?: string | null
  collection?: {
    id: string
    title?: string
    handle?: string
  } | null
  categories?: {
    id: string
    name?: string
    handle?: string
  }[]
  brand?: {
    id: string
    name?: string
  } | null
  variants?: {
    id: string
    title?: string
    sku?: string | null
  }[]
  images?: {
    id: string
    url?: string
  }[]
}

const DEFAULT_FIELDS = [
  "id",
  "title",
  "subtitle",
  "handle",
  "thumbnail",
  "status",
  "collection_id",
  "collection.id",
  "collection.title",
  "collection.handle",
  "categories.id",
  "categories.name",
  "categories.handle",
  "brand.id",
  "brand.name",
  "variants.id",
  "variants.title",
  "variants.sku",
  "images.id",
  "images.url",
]

const FIELD_ALIAS_MAP: Record<string, string[]> = {
  id: ["id"],
  title: ["title"],
  name: ["title"],
  subtitle: ["subtitle"],
  handle: ["handle"],
  thumbnail: ["thumbnail"],
  status: ["status"],
  collection_id: ["collection_id"],
  brand: ["brand.id", "brand.name"],
  "*brand": ["brand.id", "brand.name"],
  "+brand": ["brand.id", "brand.name"],
  categories: ["categories.id", "categories.name", "categories.handle"],
  "*categories": ["categories.id", "categories.name", "categories.handle"],
  "+categories": ["categories.id", "categories.name", "categories.handle"],
  collection: [
    "collection_id",
    "collection.id",
    "collection.title",
    "collection.handle",
  ],
  "*collection": [
    "collection_id",
    "collection.id",
    "collection.title",
    "collection.handle",
  ],
  "+collection": [
    "collection_id",
    "collection.id",
    "collection.title",
    "collection.handle",
  ],
  images: ["images.id", "images.url"],
  "*images": ["images.id", "images.url"],
  "+images": ["images.id", "images.url"],
  variants: ["variants.id", "variants.title", "variants.sku"],
  "*variants": ["variants.id", "variants.title", "variants.sku"],
  "+variants": ["variants.id", "variants.title", "variants.sku"],
}

const DEFAULT_TOP_LEVEL_KEYS = [
  "id",
  "title",
  "subtitle",
  "handle",
  "thumbnail",
  "status",
  "collection_id",
  "collection",
  "categories",
  "brand",
  "variants",
  "images",
]

const TOP_LEVEL_ALIAS_MAP: Record<string, string> = {
  id: "id",
  title: "title",
  name: "title",
  subtitle: "subtitle",
  handle: "handle",
  thumbnail: "thumbnail",
  status: "status",
  collection_id: "collection_id",
  collection: "collection",
  "*collection": "collection",
  "+collection": "collection",
  categories: "categories",
  "*categories": "categories",
  "+categories": "categories",
  brand: "brand",
  "*brand": "brand",
  "+brand": "brand",
  variants: "variants",
  "*variants": "variants",
  "+variants": "variants",
  images: "images",
  "*images": "images",
  "+images": "images",
}

function toStringArray(value: unknown): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  return [String(value)].filter(Boolean)
}

function resolveFieldsConfig(rawFields: unknown): {
  queryFields: string[]
  outputKeys: Set<string>
  isCustom: boolean
} {
  if (typeof rawFields !== "string" || !rawFields.trim()) {
    return {
      queryFields: DEFAULT_FIELDS,
      outputKeys: new Set(DEFAULT_TOP_LEVEL_KEYS),
      isCustom: false,
    }
  }

  const tokens = rawFields
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)

  const queryFields = new Set<string>(["id"])
  const outputKeys = new Set<string>(["id"])

  for (const token of tokens) {
    const normalized = token.replace(/^\+/, "").replace(/\.\*$/, "")
    const mapped = FIELD_ALIAS_MAP[token] ?? FIELD_ALIAS_MAP[normalized]

    if (mapped) {
      mapped.forEach((f) => queryFields.add(f))
    } else if (
      /^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)?$/.test(normalized) &&
      DEFAULT_FIELDS.includes(normalized)
    ) {
      queryFields.add(normalized)
    }

    const topKey =
      TOP_LEVEL_ALIAS_MAP[token] ?? TOP_LEVEL_ALIAS_MAP[normalized]
    if (topKey) {
      outputKeys.add(topKey)
    } else if (
      /^[a-zA-Z0-9_]+$/.test(normalized) &&
      DEFAULT_TOP_LEVEL_KEYS.includes(normalized)
    ) {
      outputKeys.add(normalized)
    }
  }

  return {
    queryFields: Array.from(queryFields),
    outputKeys,
    isCustom: true,
  }
}

function pickProductKeys(
  product: CatalogProduct,
  outputKeys: Set<string>
): Partial<CatalogProduct> {
  const result: Record<string, unknown> = {}
  for (const key of outputKeys) {
    if (key in product) {
      result[key] = product[key as keyof CatalogProduct]
    }
  }
  return result as Partial<CatalogProduct>
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const limit = Math.min(Math.max(Number(req.query.limit ?? 12) || 12, 1), 100)
  const offset = Math.max(Number(req.query.offset ?? 0) || 0, 0)

  const brandIds = toStringArray(req.query.brand_id)
  const categoryIds = toStringArray(req.query.category_id)
  const collectionIds = toStringArray(req.query.collection_id)
  const q =
    typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : ""

  const { queryFields, outputKeys, isCustom } = resolveFieldsConfig(
    req.query.fields
  )

  const filters: Record<string, unknown> = {
    status: "published",
  }

  // 1. Resolve linked product IDs when filtering by brand(s)
  if (brandIds.length > 0) {
    const { data: brands } = await query.graph({
      entity: "brand",
      fields: ["id", "products.id"],
      filters: { id: brandIds },
    })

    const productIds = Array.from(
      new Set(
        (brands as BrandWithProducts[]).flatMap((b) =>
          (b.products ?? []).map((p) => p.id)
        )
      )
    )

    if (productIds.length === 0) {
      return res.json({ products: [], count: 0, limit, offset })
    }

    filters.id = productIds
  }

  if (collectionIds.length > 0) {
    filters.collection_id = collectionIds
  }

  // 2. Ensure category IDs are loaded if filtering by category_id
  const effectiveQueryFields =
    categoryIds.length > 0 && !queryFields.includes("categories.id")
      ? [...queryFields, "categories.id"]
      : queryFields

  // 3. Fetch products with allowlisted fields
  const { data: products } = await query.graph({
    entity: "product",
    fields: effectiveQueryFields,
    filters,
  })

  let items = products as CatalogProduct[]

  // 4. Filter by category IDs (match any selected category)
  if (categoryIds.length > 0) {
    const categorySet = new Set(categoryIds)
    items = items.filter((p) =>
      (p.categories ?? []).some((c) => categorySet.has(c.id))
    )
  }

  // 5. Filter by search term
  if (q) {
    items = items.filter(
      (p) =>
        (p.title ?? "").toLowerCase().includes(q) ||
        (p.handle ?? "").toLowerCase().includes(q)
    )
  }

  const count = items.length
  const paginated = items
    .slice(offset, offset + limit)
    .map((item) => (isCustom ? pickProductKeys(item, outputKeys) : item))

  return res.json({
    products: paginated,
    count,
    limit,
    offset,
  })
}