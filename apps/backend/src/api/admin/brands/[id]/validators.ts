import { z } from "@medusajs/framework/zod"

export const PostAdminUpdateBrand = z.object({
  name: z.string().min(1),
})