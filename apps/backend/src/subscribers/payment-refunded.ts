import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"

export default async function paymentRefundedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve("logger")
  const query = container.resolve("query")
  const notificationService = container.resolve(Modules.NOTIFICATION)
  const storeModuleService = container.resolve(Modules.STORE)

  const { data: payments } = await query.graph({
    entity: "payment",
    fields: [
      "id",
      "currency_code",
      "refunds.amount",
      "payment_collection.order.id",
      "payment_collection.order.display_id",
      "payment_collection.order.email",
    ],
    filters: { id: data.id },
  })

  const payment = payments[0]
  const order = payment?.payment_collection?.order

  if (!order?.email) {
    logger.warn(`payment.refunded: missing order email for payment ${data.id}`)
    return
  }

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
          src="${logoUrl}"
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

  const latestRefund = payment.refunds?.[payment.refunds.length - 1]
  const currency = (payment.currency_code ?? "BDT").toUpperCase()
  const amountText =
    latestRefund?.amount != null
      ? `${Number(latestRefund.amount).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} ${currency}`
      : "your payment amount"

  await notificationService.createNotifications({
    to: order.email,
    channel: "email",
    template: "payment-refunded",
    data: {
      subject: `Refund Processed for Order #${order.display_id}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 1200px; margin: 0 auto; color: #111;">
          ${logoHtml}
          <h2 style="margin: 0 0 8px;">Refund Processed</h2>
          <p style="margin: 0 0 16px; color: #444;">
            A refund of <strong>${amountText}</strong> has been issued for order <strong>#${order.display_id}</strong>.
          </p>

          <div style="border: 1px solid #eee; border-radius: 8px; padding: 16px; margin-bottom: 16px; background: #fafafa;">
            <p style="margin: 0 0 6px; font-size: 13px; color: #666;">Refund Amount</p>
            <p style="margin: 0; font-size: 18px; font-weight: 700; color: #111;">${amountText}</p>
          </div>

          <p style="font-size: 14px; color: #555; border-top: 1px solid #eee; padding-top: 12px; margin: 0;">
            Depending on your bank or payment provider, it may take a few business days to reflect on your statement.
          </p>
        </div>
      `,
    },
  })
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
}