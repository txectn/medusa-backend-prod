import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { setProductBrandWorkflow } from "../../../../../workflows/set-product-brand"
import { PostAdminSetProductBrand } from "./validators"

type PostAdminSetProductBrandType = z.infer<typeof PostAdminSetProductBrand>

export const POST = async (
  req: MedusaRequest<PostAdminSetProductBrandType>,
  res: MedusaResponse
) => {
  const { result } = await setProductBrandWorkflow(req.scope).run({
    input: {
      product_id: req.params.id,
      brand_id: req.validatedBody.brand_id,
    },
  })

  res.json(result)
}