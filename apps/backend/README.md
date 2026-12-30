## Compatibility

This starter is compatible with versions >= 2 of `@medusajs/medusa` (tested on `@dtc/backend` with Medusa `2.25.0`).

## Getting Started

Visit the [Quickstart Guide](https://docs.medusajs.com/learn/installation) to set up a server.

Visit the [Docs](https://docs.medusajs.com/learn/installation#get-started) to learn more about our system requirements.

## What is Medusa

Medusa is a set of commerce modules and tools that allow you to build rich, reliable, and performant commerce applications without reinventing core commerce logic. The modules can be customized and used to build advanced ecommerce stores, marketplaces, or any product that needs foundational commerce primitives. All modules are open-source and freely available on npm.

Learn more about [Medusa’s architecture](https://docs.medusajs.com/learn/introduction/architecture) and [commerce modules](https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules) in the Docs.

## Community & Contributions

The community and core team are available in [GitHub Discussions](https://github.com/medusajs/medusa/discussions), where you can ask for support, discuss roadmap, and share ideas.

Join our [Discord server](https://discord.com/invite/medusajs) to meet other community members.

## Other channels

- [GitHub Issues](https://github.com/medusajs/medusa/issues)
- [Twitter](https://twitter.com/medusajs)
- [LinkedIn](https://www.linkedin.com/company/medusajs)
- [Medusa Blog](https://medusajs.com/blog/)

---

# Storefront API Documentation (Custom Brand & Catalog)

The custom Storefront API implemented for `@dtc/backend` exposes read-only `GET` endpoints for browsing brands and filtering published products across the `brand` ↔ `product` module link (`src/links/product-brand.ts`) without modifying core `/store/products` query validation.

## 1. Brands

- **Name:** `brand`

### 1.1. List Brands

- **Endpoint:** `/store/brands`
- **HTTP Method:** `GET`

#### Request Data Format

**Headers:**

```http
x-publishable-api-key: <publishable_api_key>
```

**Query Parameters:**

| Field | Type | Description |
| --- | --- | --- |
| `limit` | Integer | Optional pagination limit (default `20` per query config). |
| `offset` | Integer | Optional pagination offset (default `0`). |
| `fields` | String | Optional field selection; defaults to `id,name`. |

**Request Body:**

No request body is required.

#### Response

On successful retrieval, the backend returns the list of brands and pagination metadata.

```json
{
    "brands": [
        {
            "id": "01MA7CKWQTSRW1RFSVDP675MWF",
            "name": "Acme"
        },
        {
            "id": "01MA7QPXDRC4YJWZPEKS9EX8R6",
            "name": "Nike"
        }
    ],
    "count": 2,
    "limit": 20,
    "offset": 0
}
```

#### Response Fields

| Field | Type | Description |
| --- | --- | --- |
| `brands` | Array<Object> | Array of brand records. |
| `brands[].id` | String | Unique brand identifier. |
| `brands[].name` | String | Display name of the brand. |
| `count` | Integer | Total number of matching brands. |
| `limit` | Integer | Applied page size limit. |
| `offset` | Integer | Applied pagination offset. |

#### Testing Instructions

```powershell
$headers = @{
    "x-publishable-api-key" = "<publishable_api_key>"
}
Invoke-RestMethod -Uri "http://localhost:9000/store/brands" -Method Get -Headers $headers | ConvertTo-Json -Depth 5
```

---

## 2. Catalog

- **Name:** `catalog`

### 2.1. List & Filter Store Catalog Products

- **Endpoint:** `/store/catalog`
- **Source:** `src/api/store/catalog/route.ts`
- **HTTP Method:** `GET`

#### Request Data Format

**Headers:**

```http
x-publishable-api-key: <publishable_api_key>
```

**Query Parameters:**

| Field | Type | Description |
| --- | --- | --- |
| `brand_id` | String or Array<String> | Filter published products linked to one or more brand IDs via `query.graph`. |
| `category_id` | String or Array<String> | Filter products matching any specified category ID. |
| `collection_id` | String or Array<String> | Filter products matching one or more collection IDs. |
| `q` | String | Case-insensitive substring filter against `title` and `handle`. |
| `fields` | String | Comma-separated allowlisted projection (`id`, `title`, `name`, `subtitle`, `handle`, `thumbnail`, `status`, `collection_id`, `*brand`, `*categories`, `*collection`, `*variants`, `*images`). |
| `limit` | Integer | Page size (`1`–`100`, default `12`). |
| `offset` | Integer | Zero-based pagination offset (default `0`). |

**Request Body:**

No request body is required.

#### Response

On successful retrieval, the backend returns published products (with linked `brand` when present) and pagination metadata.

```json
{
    "products": [
        {
            "id": "prod_01MA6B2M0WYXD43JBBWHZMGETY",
            "title": "Medusa Shorts",
            "subtitle": null,
            "handle": "shorts",
            "thumbnail": "[https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png](https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png)",
            "status": "published",
            "collection_id": null,
            "collection": null,
            "categories": [
                {
                    "id": "pcat_01MA6B2KWYCBEQ0A4XDXF6JAPC",
                    "name": "Merch",
                    "handle": "merch"
                }
            ],
            "variants": [
                {
                    "id": "variant_01MA6B2MAAJEM36BN0ZF3M2V68",
                    "title": "S",
                    "sku": "SHORTS-S"
                }
            ],
            "images": [
                {
                    "id": "img_01MA6B2M1AMR9ETG2F833HPFJ3",
                    "url": "[https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png](https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png)"
                }
            ],
            "brand": {
                "id": "01MA7QPXDRC4YJWZPEKS9EX8R6",
                "name": "Nike"
            }
        }
    ],
    "count": 1,
    "limit": 12,
    "offset": 0
}
```

#### Response Fields

| Field | Type | Description |
| --- | --- | --- |
| `products` | Array<Object> | Paginated published product records (pruned to requested keys when `fields` is provided). |
| `products[].id` | String | Unique product identifier. |
| `products[].title` | String | Product title. |
| `products[].subtitle` | String or null | Product subtitle. |
| `products[].handle` | String | URL-safe product handle. |
| `products[].thumbnail` | String or null | Primary product image URL. |
| `products[].status` | String | Product publication status (`published`). |
| `products[].collection_id` | String or null | Associated collection ID. |
| `products[].collection` | Object or null | Collection summary (`id`, `title`, `handle`). |
| `products[].categories` | Array<Object> | Linked product categories (`id`, `name`, `handle`). |
| `products[].variants` | Array<Object> | Product variants (`id`, `title`, `sku`). |
| `products[].images` | Array<Object> | Product images (`id`, `url`). |
| `products[].brand` | Object or null | Linked brand (`id`, `name`) from `src/links/product-brand.ts`. |
| `count` | Integer | Total matching products before `limit`/`offset` slicing. |
| `limit` | Integer | Applied page size limit. |
| `offset` | Integer | Applied pagination offset. |

#### Testing Instructions

```powershell
$headers = @{
    "x-publishable-api-key" = "<publishable_api_key>"
}

# Filter by brand
Invoke-RestMethod -Uri "http://localhost:9000/store/catalog?brand_id=01MA7QPXDRC4YJWZPEKS9EX8R6" -Method Get -Headers $headers | ConvertTo-Json -Depth 5

# Filter by category with projected fields
Invoke-RestMethod -Uri "http://localhost:9000/store/catalog?category_id=pcat_01MA6B2KWV4KB59KYQE6TEXGTF&fields=id,title" -Method Get -Headers $headers | ConvertTo-Json -Depth 5

# Unknown brand_id returns empty list
Invoke-RestMethod -Uri "http://localhost:9000/store/catalog?brand_id=nonexistent" -Method Get -Headers $headers | ConvertTo-Json -Depth 5
```

---

## 3. Authentication Provider (Clerk — Customer Only)

- **Module:** `src/modules/clerk-auth`
- **Base Class:** `AbstractAuthModuleProvider`
- **Scope:** Customer storefront authentication only (Admin continues using standard email/password auth).

### 3.1. Environment Variables

| Variable | Description |
| --- | --- |
| `CLERK_SECRET_KEY` | Clerk secret key used by `@clerk/backend` to verify short-lived session JWTs. Rotate test keys before production. |

### 3.2. Exchange Clerk JWT for Medusa Session

- **Endpoint:** `POST /store/auth/clerk`
- **Headers:** `Authorization: Bearer <clerk_session_jwt>` (or JSON payload per route handler)

Verifies the short-lived Clerk JWT using `@clerk/backend`, automatically creates or links the Medusa customer via `createCustomerAccountWorkflow`, and returns the customer auth session.

---

## 4. Payment Provider (SSLCommerz — BDT Region)

- **Module:** `src/modules/sslcommerz`
- **Provider ID:** `pp_sslcommerz_sslcommerz`
- **Base Class:** `AbstractPaymentProvider`
- **Region / Currency:** Bangladesh (`BDT`)

### 4.1. Environment Variables

| Variable | Description |
| --- | --- |
| `SSLCOMMERZ_STORE_ID` | SSLCommerz merchant store ID. |
| `SSLCOMMERZ_STORE_PASSWORD` | SSLCommerz merchant store password. Rotate sandbox password before production. |
| `SSLCOMMERZ_IS_LIVE` | Optional boolean (`false` for sandbox, `true` for live). |
| `BACKEND_URL` | Backend base URL used for callback/IPN URLs (default: `http://localhost:9000`). |
| `STOREFRONT_URL` | Storefront base URL for post-payment redirects (default: `http://localhost:3000`). |

### 4.2. Gateway & API Endpoints Used

| Operation | SSLCommerz Endpoint |
| --- | --- |
| Initiate Payment Session | `POST /gwprocess/v4/api.php` |
| Server-to-Server Validation | `GET /validator/api/validationserverAPI.php` |
| Refund Transaction | `GET /validator/api/merchantTransIDvalidationAPI.php` |

### 4.3. Callback & IPN Hooks

All SSLCommerz callback and webhook routes are mounted under `src/api/hooks/payments/sslcommerz/`:

| Route | Purpose |
| --- | --- |
| `GET/POST /hooks/payments/sslcommerz/success` | Validates `val_id` server-side, updates the payment session (`currency_code`, `amount`, `val_id`, `bank_tran_id`, `validation`), authorizes the session, and redirects to `<STOREFRONT_URL>/checkout?payment=success&tran_id=...&val_id=...`. |
| `GET/POST /hooks/payments/sslcommerz/fail` | Handles failed payment redirects back to `<STOREFRONT_URL>/checkout`. |
| `GET/POST /hooks/payments/sslcommerz/cancel` | Handles canceled payment redirects back to `<STOREFRONT_URL>/checkout`. |
| `POST /hooks/payments/sslcommerz/ipn` | Idempotent Instant Payment Notification handler. Rejects tampered/invalid `val_id` with HTTP `400` and returns HTTP `200` (`VALIDATED`) on valid replays. |

### 4.4. Refunds & Returns

`refundPayment` in `src/modules/sslcommerz/service.ts` calls SSLCommerz's Refund API (`/validator/api/merchantTransIDvalidationAPI.php`) using the `bank_tran_id` stored during transaction validation (persisted on session sync), `refund_amount`, `refund_remarks`, `store_id`, `store_passwd`, `v=1`, and `format=json`.

In Medusa Admin, payment refunds (returning funds via SSLCommerz) and order returns (restocking inventory) are managed independently on the Order page.

### 4.5. Testing Instructions

#### Initiate Payment Session

```powershell
$PK = "<publishable_api_key>"
$headers = @{ "x-publishable-api-key" = $PK }$regionId = "reg_01MAEJRPYA8TJEGNTTFNHFQWMM"
$variantId = "variant_01MA6B2MA2G3RWXQDR6YW13T32"

$cart = (Invoke-RestMethod -Method Post -Uri "http://localhost:9000/store/carts" -Headers $headers -ContentType "application/json" -Body (@{
    region_id = $regionId
    items     = @(@{ variant_id = $variantId; quantity = 1 })
} | ConvertTo-Json)).cart

$paymentCollection = (Invoke-RestMethod -Method Post -Uri "http://localhost:9000/store/payment-collections" -Headers $headers -ContentType "application/json" -Body (@{
    cart_id = $cart.id
} | ConvertTo-Json)).payment_collection

$sessionRes = Invoke-RestMethod -Method Post `
    -Uri "http://localhost:9000/store/payment-collections/$($paymentCollection.id)/payment-sessions" `
    -Headers $headers `
    -ContentType "application/json" `
    -Body (@{ provider_id = "pp_sslcommerz_sslcommerz" } | ConvertTo-Json)

$session =$sessionRes.payment_collection.payment_sessions |
    Where-Object { $_.provider_id -eq "pp_sslcommerz_sslcommerz" } |
    Select-Object -First 1

$session.data.tran_id$session.data.gateway_url
```

#### Verify Invalid Callback Rejection & Idempotent IPN Replay

```powershell
$tranId = "<tran_id_from_redirect>"
$valId  = "<val_id_from_redirect>"

# 1. Negative test (expect 400)
try {
    Invoke-RestMethod -Method Post `
        -Uri "http://localhost:9000/hooks/payments/sslcommerz/ipn" `
        -ContentType "application/json" `
        -Body (@{
            tran_id = $tranId
            val_id  = "FAKE_VAL_ID_123"
            amount  = "1500"
        } | ConvertTo-Json)
} catch {
    $_.Exception.Response.StatusCode.value__
    $_.ErrorDetails.Message
}

# 2. Idempotent IPN replay (expect 200, VALIDATED)
Invoke-RestMethod -Method Post `
    -Uri "http://localhost:9000/hooks/payments/sslcommerz/ipn" `
    -ContentType "application/json" `
    -Body (@{
        tran_id = $tranId
        val_id  = $valId
        amount  = "1500"
    } | ConvertTo-Json)
```

You're right—sections 3 and 4 don't have a checklist. Here is Section 5 matching that exact layout with no checkboxes:

## 5. Notification Provider (Resend — Transactional Email)

* **Module:** `src/modules/resend`
* **Provider Service:** `ResendNotificationProviderService`
* **Base Class:** `AbstractNotificationProviderService`
* **Channel:** `email` (registered under `@medusajs/medusa/notification` in `medusa-config.ts`)

### 5.1. Environment Variables

| Variable | Description |
| --- | --- |
| `RESEND_API_KEY` | Resend API key used to send transactional emails. Rotate test keys before production. |
| `RESEND_FROM_EMAIL` | Sender address (e.g., `onboarding@resend.dev` for sandbox testing to your account email, or a verified custom domain). |
| `ADMIN_URL` | Admin dashboard base URL used for password reset links (default: `http://localhost:9000/app`). |

### 5.2. Store Branding Metadata

Optional metadata keys read from `store.metadata` (falling back to `store.name` when unset):

| Key | Description |
| --- | --- |
| `logo_url` | Public `https://` URL for the email header logo (avoid `localhost` or `ngrok-free.dev` URLs in production; keep image size compact for email proxies). |
| `site_name` | Store/brand display name used in email headers and password-reset copy/subject. |

### 5.3. Event Subscribers

All Resend subscribers are mounted under `src/subscribers/`:

| Event | Source | Purpose |
| --- | --- | --- |
| `order.placed` | `src/subscribers/order-placed.ts` | Queries order and items via `query.graph`, formats currency totals (`Number(...).toLocaleString(...)`), includes item thumbnails and store branding, and sends the order confirmation email. |
| `payment.refunded` | `src/subscribers/payment-refunded.ts` | Queries payment, latest refund, and linked order via `query.graph`, formats the refund amount, and sends the refund notice. |
| `auth.password_reset` | `src/subscribers/admin-password-reset.ts` | Filters `actor_type === "user"` (Admin only) and emails a reset link to `<ADMIN_URL>/reset-password?token=...&email=...`. |

### 5.4. Notification Flow

```text
Medusa Event / Workflow (order.placed, payment.refunded, auth.password_reset)
   │
   ▼  Subscriber
Notification Module (@medusajs/medusa/notification)
   │
   ▼  channels: ["email"]
Custom Resend Provider (src/modules/resend)
   │
   ▼  Resend API
Recipient Inbox (Order Confirmation / Refund Notice / Admin Reset)

```

### 5.5. Testing Instructions

#### Smoke Test

```powershell
$key = (Get-Content .env | Where-Object { $_ -match "^RESEND_API_KEY=" }) -replace "^RESEND_API_KEY=", "" -replace '"', ''
$toEmail = "nahid32277@gmail.com"

Invoke-RestMethod -Method Post `
  -Uri "https://api.resend.com/emails" `
  -Headers @{ Authorization = "Bearer $($key.Trim())" } `
  -ContentType "application/json" `
  -Body (@{
    from    = "Medusa Store <onboarding@resend.dev>"
    to      = @($toEmail)
    subject = "Resend Smoke Test"
    html    = "<p>Resend is wired up and delivering.</p>"
  } | ConvertTo-Json)

```

#### Trigger Admin Password Reset Email

```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:9000/auth/user/emailpass/reset-password" `
  -ContentType "application/json" `
  -Body (@{ identifier = "nahid32277@gmail.com" } | ConvertTo-Json)
```

## 6. Search & Catalog Indexing (Meilisearch)

* **Modules & Helpers:** `src/modules/search/meilisearch-client.ts`, `src/modules/search/meilisearch-indexer.ts`, `src/modules/search/catalog-search.ts`
* **Route:** `GET /store/catalog` (`src/api/store/catalog/route.ts`)
* **Backfill Script:** `src/scripts/reindex-meilisearch.ts`
* **Scope:** Typo-tolerant product search, facet filtering, price/promotion filtering, custom sorting, and field projection backed by Meilisearch with a `query.graph` fallback.

### 6.1. Environment Variables

| Variable | Description |
| --- | --- |
| `MEILISEARCH_HOST` | Meilisearch base URL (e.g., `http://localhost:7700`). |
| `MEILISEARCH_API_KEY` / `MEILISEARCH_MASTER_KEY` | API key used by the direct HTTP fetch client in `meilisearch-client.ts`. |
| `MEILISEARCH_INDEX_NAME` | Target catalog index name. |
| `MEILISEARCH_DEFAULT_CURRENCY` | Currency used when computing indexed `min_price` documents (e.g., `bdt`). |

### 6.2. Query Parameters & How Each Works

| Field | Type | Description |
| --- | --- | --- |
| `q` | String | Search term. Triggers Meilisearch typo-tolerant search + facets; falls back to case-insensitive `query.graph` substring checks on `title`, `subtitle`, `description`, `handle`, `brand.name`, variant SKU/title, and tags. |
| `sort` | String | `relevant` (default when `q` is set; keeps Meilisearch rank order, or weighted `computeRelevanceScore()` in fallback), `trending` (`metadata.trending_score` → `metadata.sold_count` → `metadata.views`, tie-broken by `updated_at`), `newest` (default without `q`; `created_at` desc), `price_asc` / `price_desc` (numeric min price with `null` prices pushed to the bottom). |
| `limit` | Integer | Page size (`1`–`100`, default `12`). Passed to Meilisearch for `sort=relevant`, or applied after JS sort/slice. |
| `offset` | Integer | Zero-based pagination offset (default `0`). |
| `brand_id` | String or Array | Resolves linked product IDs via the `brand` ↔ `product` link before querying/filtering. |
| `category_id` | String or Array | Filters products matching any given category ID (passed to Meilisearch filters or checked on hydrated `categories`). |
| `collection_id` | String or Array | Filters products matching one or more collection IDs. |
| `tag_id` | String or Array | Filters products matching any given tag ID. |
| `type_id` | String or Array | Filters products matching one or more product type IDs. |
| `promotion_id` | String or Array | Resolves promotion `target_rules` via `query.graph` into product/collection/category/tag scope (or `appliesToAll`) and applies it in Meilisearch / fallback filtering. |
| `min_price` | Number | Minimum variant price bound (compiled into Meilisearch filter expressions when `q` is used; compared against `getProductMinPrice()` in fallback). |
| `max_price` | Number | Maximum variant price bound (same unit scale as `variants.prices.amount`). |
| `currency_code` | String | Lowercase currency code (e.g., `bdt`) used when resolving variant prices for price filters and `price_asc`/`price_desc`. |
| `region_id` | String | Fallback currency resolver via `Modules.REGION` when `currency_code` is omitted. |
| `fields` | String | Comma-separated projection applied last via `pickProductKeys()` (top-level keys derived from dotted paths, e.g., `variants.prices.amount` → `variants`). |

### 6.3. Event Subscribers & Backfill

| Event / Script | Source | Purpose |
| --- | --- | --- |
| `product.created` | `src/subscribers/*` | Indexes newly created published products into Meilisearch. |
| `product.updated` | `src/subscribers/*` | Re-indexes updated products, or removes non-published/draft items. |
| `product.deleted` | `src/subscribers/*` | Deletes removed product documents from the Meilisearch index. |
| Reindex Backfill | `src/scripts/reindex-meilisearch.ts` | Idempotent sync for existing published products and recovery after missed events. |

### 6.4. Search & Hydration Flow

```text
GET /store/catalog
   │
   ├── Resolve brand_id link & promotion_id target scope (query.graph)
   │
   ├── q present?
   │     ├── Yes → Meilisearch (filters + min/max price + promo scope + facets)
   │     │         └── Hydrate hit IDs via query.graph (preserve order for sort=relevant)
   │     └── No  → query.graph fallback + in-memory filter/scope checks
   │
   ├── Sort (when not Meilisearch sort=relevant) → Paginate (offset/limit) → pickProductKeys(fields)
   └── Return { products, count, limit, offset, facets }

```

### 6.5. Testing Instructions

```powershell
$headers = @{
    "x-publishable-api-key" = "<publishable_api_key>"
}

# Typo tolerance + relevance ranking + facets
Invoke-RestMethod -Uri "http://localhost:9000/store/catalog?q=shrit&sort=relevant&limit=5" -Method Get -Headers $headers | ConvertTo-Json -Depth 5

# Price range + currency + descending sort (unpriced items last)
Invoke-RestMethod -Uri "http://localhost:9000/store/catalog?min_price=100&max_price=5000&currency_code=bdt&sort=price_desc&limit=5" -Method Get -Headers $headers | ConvertTo-Json -Depth 5

# Combined query + top-level field projection
Invoke-RestMethod -Uri "http://localhost:9000/store/catalog?q=shirt&limit=3&fields=id,title,handle,variants.prices.amount" -Method Get -Headers $headers | ConvertTo-Json -Depth 5

``` 