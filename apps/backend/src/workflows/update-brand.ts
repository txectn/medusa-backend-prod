import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { BRAND_MODULE } from "../modules/brand"
import BrandModuleService from "../modules/brand/service"

export type UpdateBrandInput = {
  id: string
  name: string
}

const updateBrandStep = createStep(
  "update-brand-step",
  async (input: UpdateBrandInput, { container }) => {
    const brandModuleService: BrandModuleService =
      container.resolve(BRAND_MODULE)

    const previous = await brandModuleService.retrieveBrand(input.id)
    const updated = await brandModuleService.updateBrands(input)

    return new StepResponse(updated, {
      id: previous.id,
      name: previous.name,
    })
  },
  async (prevData, { container }) => {
    if (!prevData) {
      return
    }

    const brandModuleService: BrandModuleService =
      container.resolve(BRAND_MODULE)

    await brandModuleService.updateBrands(prevData)
  }
)

export const updateBrandWorkflow = createWorkflow(
  "update-brand",
  (input: UpdateBrandInput) => {
    const brand = updateBrandStep(input)
    return new WorkflowResponse(brand)
  }
)