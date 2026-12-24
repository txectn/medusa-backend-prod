import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { BRAND_MODULE } from "../modules/brand"
import BrandModuleService from "../modules/brand/service"

export type DeleteBrandInput = {
  id: string
}

const deleteBrandStep = createStep(
  "delete-brand-step",
  async (input: DeleteBrandInput, { container }) => {
    const brandModuleService: BrandModuleService =
      container.resolve(BRAND_MODULE)

    const existing = await brandModuleService.retrieveBrand(input.id)
    await brandModuleService.deleteBrands(input.id)

    return new StepResponse({ id: input.id, deleted: true }, existing.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }

    const brandModuleService: BrandModuleService =
      container.resolve(BRAND_MODULE)

    await brandModuleService.restoreBrands([id])
  }
)

export const deleteBrandWorkflow = createWorkflow(
  "delete-brand",
  (input: DeleteBrandInput) => {
    const result = deleteBrandStep(input)
    return new WorkflowResponse(result)
  }
)