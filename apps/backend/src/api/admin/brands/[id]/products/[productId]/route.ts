import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { BRAND_MODULE } from "../../../../../../modules/brand"

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const { id: brandId, productId } = req.params
  const link = req.scope.resolve(ContainerRegistrationKeys.LINK)

  try {
    await link.dismiss({
      [Modules.PRODUCT]: { product_id: productId },
      [BRAND_MODULE]: { brand_id: brandId },
    })

    return res.status(200).json({
      brand_id: brandId,
      product_id: productId,
      removed: true,
    })
  } catch (err: any) {
    console.error("[DELETE /admin/brands/:id/products/:productId]", err)
    return res.status(500).json({
      message: err?.message ?? "Failed to dismiss product-brand link",
    })
  }
}