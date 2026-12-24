// src/api/store/brands/route.ts
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const queryConfig = req.queryConfig ?? {}
  const fields =
    Array.isArray(queryConfig.fields) && queryConfig.fields.length > 0
      ? queryConfig.fields
      : ["id", "name"]

  const { data: brands, metadata } = await query.graph({
    entity: "brand",
    ...queryConfig,
    fields,
  })

  res.json({
    brands,
    count: metadata?.count ?? brands.length,
    limit: metadata?.take ?? queryConfig.pagination?.take,
    offset: metadata?.skip ?? queryConfig.pagination?.skip,
  })
}