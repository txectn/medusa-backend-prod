import { z } from "@medusajs/framework/zod"

export const PostAdminSetProductBrand = z.object({
  brand_id: z.string().nullable(),
})