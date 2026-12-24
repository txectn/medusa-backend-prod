import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { LinkDefinition } from "@medusajs/framework/types"
import { BRAND_MODULE } from "../modules/brand"
import BrandModuleService from "../modules/brand/service"

export type SetProductBrandInput = {
  product_id: string
  brand_id: string | null
}

const setProductBrandStep = createStep(
  "set-product-brand-step",
  async (input: SetProductBrandInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const link = container.resolve(ContainerRegistrationKeys.LINK)

    // 1. Validate the new brand exists (if one is being assigned)
    if (input.brand_id) {
      const brandModuleService: BrandModuleService =
        container.resolve(BRAND_MODULE)
      await brandModuleService.retrieveBrand(input.brand_id)
    }

    // 2. Find any currently linked brand for this product
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "brand.id"],
      filters: { id: input.product_id },
    })

    const previousBrandId = products?.[0]?.brand?.id ?? null

    // Nothing changed
    if (previousBrandId === input.brand_id) {
      return new StepResponse(
        { product_id: input.product_id, brand_id: input.brand_id },
        {
          product_id: input.product_id,
          previousBrandId,
          newBrandId: input.brand_id,
          changed: false,
        }
      )
    }

    // 3. Dismiss the old link if it existed
    if (previousBrandId) {
      await link.dismiss({
        [Modules.PRODUCT]: { product_id: input.product_id },
        [BRAND_MODULE]: { brand_id: previousBrandId },
      })
    }

    // 4. Create the new link if a brand_id was provided
    if (input.brand_id) {
      const newLink: LinkDefinition = {
        [Modules.PRODUCT]: { product_id: input.product_id },
        [BRAND_MODULE]: { brand_id: input.brand_id },
      }
      await link.create(newLink)
    }

    return new StepResponse(
      { product_id: input.product_id, brand_id: input.brand_id },
      {
        product_id: input.product_id,
        previousBrandId,
        newBrandId: input.brand_id,
        changed: true,
      }
    )
  },
  async (compensationData, { container }) => {
    if (!compensationData?.changed) {
      return
    }

    const link = container.resolve(ContainerRegistrationKeys.LINK)

    // Undo newly created link
    if (compensationData.newBrandId) {
      await link.dismiss({
        [Modules.PRODUCT]: { product_id: compensationData.product_id },
        [BRAND_MODULE]: { brand_id: compensationData.newBrandId },
      })
    }

    // Restore previous link if one existed
    if (compensationData.previousBrandId) {
      await link.create({
        [Modules.PRODUCT]: { product_id: compensationData.product_id },
        [BRAND_MODULE]: { brand_id: compensationData.previousBrandId },
      })
    }
  }
)

export const setProductBrandWorkflow = createWorkflow(
  "set-product-brand",
  (input: SetProductBrandInput) => {
    const result = setProductBrandStep(input)
    return new WorkflowResponse(result)
  }
)