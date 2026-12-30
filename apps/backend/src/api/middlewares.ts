import {
  configureStoreSearch,
  defineMiddlewares,
  allowFields,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { z } from "@medusajs/framework/zod"
import { PostAdminCreateBrand } from "./admin/brands/validators"
import { PostAdminSetProductBrand } from "./admin/products/[id]/brand/validators"
import { PostAdminUpdateBrand } from "./admin/brands/[id]/validators"

export const GetBrandsSchema = createFindParams()

export default defineMiddlewares({
  routes: [
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: { product: true },
        }),
      ],
    },
    {
      matcher: "/admin/brands",
      method: "POST",
      middlewares: [validateAndTransformBody(PostAdminCreateBrand)],
    },
    {
      matcher: "/admin/brands",
      method: "GET",
      middlewares: [
        validateAndTransformQuery(GetBrandsSchema, {
          defaults: ["id", "name", "products.*"],
          isList: true,
        }),
      ],
    },
    {
      matcher: "/admin/products",
      method: ["POST"],
      additionalDataValidator: {
        brand_id: z.string().optional(),
      },
    },
    {
      matcher: "/admin/products/:id/brand",
      method: "POST",
      middlewares: [validateAndTransformBody(PostAdminSetProductBrand)],
    },
    {
      matcher: "/admin/brands/:id",
      method: "POST",
      middlewares: [validateAndTransformBody(PostAdminUpdateBrand)],
    },
    {
      matcher: "/store/brands",
      method: "GET",
      middlewares: [
        validateAndTransformQuery(GetBrandsSchema, {
          defaults: ["id", "name"],
          isList: true,
        }),
      ],
    },
    {
      matcher: "/store/products",
      middlewares: [allowFields("brand")],
    },
  ],
})