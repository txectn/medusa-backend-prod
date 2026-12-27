import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"

export default async function orderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve("query")
  const notificationService = container.resolve(Modules.NOTIFICATION)
  const storeModuleService = container.resolve(Modules.STORE)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "total",
      "currency_code",
      "items.title",
      "items.quantity",
      "items.unit_price",
      "items.thumbnail",
    ],
    filters: { id: data.id },
  })

  const order = orders[0]
  if (!order?.email) return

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

  const totalFormatted = Number(order.total).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const currency = (order.currency_code ?? "BDT").toUpperCase()

  const itemsHtml = (order.items ?? [])
    .map((item: any) => {
      const thumb =
        item.thumbnail && item.thumbnail.startsWith("https://")
          ? `<img src="${item.thumbnail}" alt="${item.title}" width="48" height="48" style="border-radius: 6px; object-fit: cover; display: block;" />`
          : ""
      const price = Number(item.unit_price).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })

      return `
        <tr>
          <td style="padding: 8px 12px 8px 0; width: 56px;">${thumb}</td>
          <td style="padding: 8px 0;">
            <strong>${item.title}</strong><br />
            <span style="color: #666;">Qty: ${item.quantity} × ${price} ${currency}</span>
          </td>
        </tr>
      `
    })
    .join("")

  await notificationService.createNotifications({
    to: order.email,
    channel: "email",
    template: "order-placed",
    data: {
      subject: `Order #${order.display_id} Confirmed`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 1200px; margin: 0 auto; color: #111;">
          <!--${logoHtml}-->
          <h2 style="margin: 0 0 8px;">Thanks for your order!</h2>
          <p style="margin: 0 0 16px;">We received order <strong>#${order.display_id}</strong>.</p>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
            ${itemsHtml}
          </table>

          <p style="font-size: 16px; border-top: 1px solid #eee; padding-top: 12px;">
            <strong>Total: ${totalFormatted} ${currency}</strong>
          </p>
        </div>
      `,
    },
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}