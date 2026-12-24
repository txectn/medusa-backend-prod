import { createClerkClient } from "@clerk/backend"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  Modules,
  generateJwtToken,
} from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const authModuleService = req.scope.resolve(Modules.AUTH)
  const customerModuleService = req.scope.resolve(Modules.CUSTOMER)
  const configModule = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE)

  const normalizedHeaders: Record<string, string> = Object.fromEntries(
    Object.entries(req.headers).flatMap(([key, value]) => {
      if (typeof value === "string") return [[key, value]]
      if (Array.isArray(value)) return [[key, value.join(", ")]]
      return []
    })
  )

  const normalizedQuery: Record<string, string> = Object.fromEntries(
    Object.entries(req.query ?? {}).flatMap(([key, value]) => {
      if (typeof value === "string") return [[key, value]]
      if (Array.isArray(value)) {
        const strings = value.filter((v): v is string => typeof v === "string")
        return strings.length ? [[key, strings.join(",")]] : []
      }
      return []
    })
  )

  const normalizedBody =
    req.body && typeof req.body === "object"
      ? (req.body as Record<string, string>)
      : undefined

  // 1. Authenticate via our custom Clerk provider
  const { success, authIdentity, error } = await authModuleService.authenticate(
    "clerk",
    {
      url: req.url,
      headers: normalizedHeaders,
      query: normalizedQuery,
      body: normalizedBody,
      protocol: req.protocol,
    }
  )

  if (!success || !authIdentity) {
    return res.status(401).json({
      message: error || "Authentication failed",
    })
  }

  // 2. Check if a Medusa customer is already linked to this auth_identity
  let customerId = authIdentity.app_metadata?.customer_id as string | undefined

  if (!customerId) {
    const providerIdentity = authIdentity.provider_identities?.[0]
    const providerMetadata = (providerIdentity?.user_metadata ??
      {}) as Record<string, unknown>

    let email =
      (authIdentity.app_metadata?.email as string | undefined) ??
      (providerMetadata.email as string | undefined)
    let firstName =
      (authIdentity.app_metadata?.first_name as string | undefined) ??
      (providerMetadata.first_name as string | undefined)
    let lastName =
      (authIdentity.app_metadata?.last_name as string | undefined) ??
      (providerMetadata.last_name as string | undefined)

    if (!email && providerIdentity?.entity_id && process.env.CLERK_SECRET_KEY) {
      const clerkClient = createClerkClient({
        secretKey: process.env.CLERK_SECRET_KEY,
      })
      const clerkUser = await clerkClient.users.getUser(
        providerIdentity.entity_id
      )
      email =
        clerkUser.emailAddresses.find(
          (e) => e.id === clerkUser.primaryEmailAddressId
        )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress
      firstName = firstName ?? clerkUser.firstName ?? undefined
      lastName = lastName ?? clerkUser.lastName ?? undefined
    }

    if (!email) {
      return res.status(400).json({
        message: "Clerk user does not have an email address",
      })
    }

    // Check if a customer with this email already exists
    const existingCustomers = await customerModuleService.listCustomers({
      email,
    })

    if (existingCustomers.length > 0) {
      customerId = existingCustomers[0].id
      await authModuleService.updateAuthIdentities({
        id: authIdentity.id,
        app_metadata: {
          ...authIdentity.app_metadata,
          customer_id: customerId,
          email,
          first_name: firstName,
          last_name: lastName,
        },
      })
    } else {
      // Create customer and link to auth_identity in one workflow
      const { result: customer } = await createCustomerAccountWorkflow(
        req.scope
      ).run({
        input: {
          authIdentityId: authIdentity.id,
          customerData: {
            email,
            first_name: firstName,
            last_name: lastName,
          },
        },
      })
      customerId = customer.id
    }
  }

  // 3. Mint Medusa JWT for the customer actor
  const { http } = configModule.projectConfig
  const token = generateJwtToken(
    {
      actor_id: customerId,
      actor_type: "customer",
      auth_identity_id: authIdentity.id,
      app_metadata: {
        customer_id: customerId,
      },
    },
    {
      secret: http.jwtSecret,
      expiresIn: http.jwtExpiresIn,
    }
  )

  return res.status(200).json({
    token,
    customer_id: customerId,
  })
}