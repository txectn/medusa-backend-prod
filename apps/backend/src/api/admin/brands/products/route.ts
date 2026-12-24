import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const GET = async (
  req: MedusaRequest,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const brandName = req.query.brand_name as string | undefined
  const brandId = req.query.brand_id as string | undefined

  const brandFilter: Record<string, string> = {}
  if (brandName) {
    brandFilter.name = brandName
  }
  if (brandId) {
    brandFilter.id = brandId
  }

  const { data: products, metadata } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "status",
      "brand.id",
      "brand.name",
    ],
    ...(Object.keys(brandFilter).length
      ? { filters: { brand: brandFilter } }
      : {}),
    pagination: {
      take: Number(req.query.limit) || 20,
      skip: Number(req.query.offset) || 0,
    },
  })

  res.json({
    products,
    count: metadata?.count ?? products.length,
    offset: metadata?.skip ?? 0,
    limit: metadata?.take ?? 20,
  })
}