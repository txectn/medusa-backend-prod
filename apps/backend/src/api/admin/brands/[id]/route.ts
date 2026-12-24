import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { updateBrandWorkflow } from "../../../../workflows/update-brand"
import { deleteBrandWorkflow } from "../../../../workflows/delete-brand"
import { PostAdminUpdateBrand } from "./validators"

type PostAdminUpdateBrandType = z.infer<typeof PostAdminUpdateBrand>

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: brands } = await query.graph({
    entity: "brand",
    fields: ["id", "name", "products.id", "products.title", "products.status"],
    filters: { id: req.params.id },
  })

  if (!brands?.length) {
    res.status(404).json({ message: "Brand not found" })
    return
  }

  res.json({ brand: brands[0] })
}

export const POST = async (
  req: MedusaRequest<PostAdminUpdateBrandType>,
  res: MedusaResponse
) => {
  const { result } = await updateBrandWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      name: req.validatedBody.name,
    },
  })

  res.json({ brand: result })
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const { result } = await deleteBrandWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  })

  res.json(result)
}