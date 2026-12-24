import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"

type PasswordResetEventData = {
  entity_id: string
  actor_type: string
  token: string
}

export default async function adminPasswordResetHandler({
  event: { data },
  container,
}: SubscriberArgs<PasswordResetEventData>) {
  // Only handle Medusa Admin users (skip storefront customers)
  if (data.actor_type !== "user") {
    return
  }

  const notificationService = container.resolve(Modules.NOTIFICATION)
  const storeModuleService = container.resolve(Modules.STORE)

  const [store] = await storeModuleService.listStores()
  const metadata = (store?.metadata ?? {}) as Record<string, unknown>
  const siteName =
    typeof metadata.site_name === "string" && metadata.site_name.trim()
      ? metadata.site_name.trim()
      : store?.name ?? "Store"
  const logoUrl =
    typeof metadata.logo_url === "string" ? metadata.logo_url.trim() : ""

  const logoHtml =
    logoUrl && logoUrl.startsWith("https://")
      ? `
      <div style="margin-bottom: 24px; display: flex; align-items: center;">
        <img
          src="https://res.cloudinary.com/dmohbg13p/image/upload/v1798038991/logo.png"
          alt="${siteName} Logo"
          width="35"
          height="35"
          style="border-radius: 10px; object-fit: cover; display: block;"
        />
        <span style="font-size: 21px; font-weight: 700; color: #111; margin-left: 12px;">
          ${siteName}
        </span>
      </div>
      `
      : `
      <div style="margin-bottom: 24px;">
        <span style="font-size: 21px; font-weight: 700; color: #111;">
          ${siteName}
        </span>
      </div>
      `

  const adminBaseUrl = process.env.ADMIN_URL || "http://localhost:9000/app"
  const resetUrl = `${adminBaseUrl}/reset-password?token=${encodeURIComponent(
    data.token
  )}&email=${encodeURIComponent(data.entity_id)}`

  await notificationService.createNotifications({
    to: data.entity_id,
    channel: "email",
    template: "admin-password-reset",
    data: {
      subject: `Reset your ${siteName} Admin password`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 1200px; margin: 0 auto; color: #111;">
          ${logoHtml}
          <h2 style="margin: 0 0 8px;">Reset your Admin password</h2>
          <p style="margin: 0 0 16px; color: #444;">
            We received a request to reset the password for your ${siteName} Admin account (<strong>${data.entity_id}</strong>).
          </p>

          <p style="margin: 24px 0;">
            <a
              href="${resetUrl}"
              style="background: #111; color: #fff; padding: 10px 15px; border-radius: 8px; text-decoration: none; display: inline-block; font-weight: 600;"
            >
              Reset Password
            </a>
          </p>

          <p style="font-size: 13px; color: #666; word-break: break-all; margin: 0 0 16px;">
            If the button doesn't work, copy and paste this link into your browser:<br />
            <a href="${resetUrl}" style="color: #111;">${resetUrl}</a>
          </p>

          <p style="font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 12px; margin: 0;">
            If you didn't request a password reset, you can safely ignore this email.
          </p>
        </div>
      `,
    },
  })
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}