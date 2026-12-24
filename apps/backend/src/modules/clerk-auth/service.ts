import {
  AbstractAuthModuleProvider,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  AuthIdentityProviderService,
  AuthenticationInput,
  AuthenticationResponse,
  Logger,
} from "@medusajs/framework/types"
import { createClerkClient, verifyToken } from "@clerk/backend"

type InjectedDependencies = {
  logger: Logger
}

export type ClerkAuthProviderOptions = {
  secretKey: string
  jwtKey?: string
  authorizedParties?: string[]
}

export class ClerkAuthProviderService extends AbstractAuthModuleProvider {
  static identifier = "clerk"
  static DISPLAY_NAME = "Clerk"

  protected options_: ClerkAuthProviderOptions
  protected logger_: Logger
  protected clerkClient_: ReturnType<typeof createClerkClient>

  constructor(
    { logger }: InjectedDependencies,
    options: ClerkAuthProviderOptions
  ) {
    // @ts-ignore
    super(...arguments)
    this.logger_ = logger
    this.options_ = options

    if (!options?.secretKey) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "ClerkAuthProvider requires a secretKey option."
      )
    }

    this.clerkClient_ = createClerkClient({
      secretKey: options.secretKey,
    })
  }

  static validateOptions(options: ClerkAuthProviderOptions) {
    if (!options?.secretKey) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Clerk secretKey is required in clerk-auth provider options."
      )
    }
  }

  async authenticate(
    data: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    const authHeader = data.headers?.authorization
    const bearerToken =
      typeof authHeader === "string" && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : undefined

    const token =
      bearerToken ||
      (typeof data.body?.token === "string" ? data.body.token : undefined)

    if (!token) {
      return {
        success: false,
        error: "Missing Clerk session token.",
      }
    }

    try {
      const payload = await verifyToken(token, {
        secretKey: this.options_.secretKey,
        jwtKey: this.options_.jwtKey,
        authorizedParties: this.options_.authorizedParties,
      })

      const clerkUserId = payload.sub
      if (!clerkUserId) {
        return {
          success: false,
          error: "Invalid Clerk token: missing subject (user ID).",
        }
      }

      try {
        const authIdentity = await authIdentityService.retrieve({
          entity_id: clerkUserId,
        })

        return {
          success: true,
          authIdentity,
        }
      } catch (err: any) {
        if (err?.type !== MedusaError.Types.NOT_FOUND) {
          throw err
        }

        const clerkUser = await this.clerkClient_.users.getUser(clerkUserId)
        const primaryEmail =
          clerkUser.emailAddresses.find(
            (e) => e.id === clerkUser.primaryEmailAddressId
          )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress

        const authIdentity = await authIdentityService.create({
          entity_id: clerkUserId,
          user_metadata: {
            email: primaryEmail,
            first_name: clerkUser.firstName ?? undefined,
            last_name: clerkUser.lastName ?? undefined,
          },
        })

        return {
          success: true,
          authIdentity,
        }
      }
    } catch (err: any) {
      this.logger_.error(`[clerk-auth] Token verification failed: ${err?.message}`)
      return {
        success: false,
        error: err?.message || "Failed to verify Clerk token.",
      }
    }
  }

  async register(
    data: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    return this.authenticate(data, authIdentityService)
  }

  async validateCallback(
    _data: AuthenticationInput,
    _authIdentityService: AuthIdentityProviderService
  ): Promise<AuthenticationResponse> {
    return {
      success: false,
      error: "OAuth callbacks are handled directly by Clerk.",
    }
  }
}

export default ClerkAuthProviderService