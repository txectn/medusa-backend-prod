# Medusa v2 Implementation Checklist

## Part 1: Brand Management

### 1. Custom Brand Module (`src/modules/brand`)

* [x] Define the `brand` data model and module service to store and manage brand records independently (decoupled from Medusa's core modules)
* [x] Register the module in `medusa-config.ts`

### 2. Product ↔ Brand Link (`src/links/product-brand.ts`)

* [x] Connect the custom `brand` module to Medusa’s built-in `product` module using `defineLink`
* [x] Maintain a link table in the database to associate products with brands without modifying Medusa’s core product schema

### 3. API Routes (CRUD & Linking/Unlinking)

* [x] Build endpoints to create, read, update, and delete brands
* [x] Add endpoints to link and unlink products to/from a brand (managing the link table cleanly)
* [x] Expose brand data so it can be queried alongside products (for both Admin and Storefront)

### 4. Admin UI (`BrandDetailPage` & Catalog Integration)

* [x] Build the custom Admin view (`BrandDetailPage`) to manage a brand and its linked products
* [x] Add thumbnail display for products inside the brand view
* [x] Add a product drawer picker to browse and attach existing products to a brand directly from the UI
* [x] Verify unlinking workflows so removing a product from a brand deletes only the link, not the product

### End-to-End Data Flow

```text
Admin UI (BrandDetailPage / Product Drawer Picker)
   │
   ▼  (CRUD / Link / Unlink requests)
API Routes
   │
   ▼
Custom Brand Module (src/modules/brand)  ◄── defineLink ──►  Medusa Product Module
   │                                (src/links/product-brand.ts)
   ▼
Brand & Product-Brand Link Tables (DB)

```

---

## Part 2: Clerk Authentication (Customers Only)

### 1. Environment & Dependencies

* [x] Install `@clerk/backend`
* [x] Add `CLERK_SECRET_KEY` to `.env`
* [ ] *(Optional)* Add `CLERK_JWT_KEY` and `CLERK_AUTHORIZED_PARTIES` to `.env`

### 2. Custom Clerk Auth Provider (`src/modules/clerk-auth/`)

* [x] Create `service.ts` extending `AbstractAuthModuleProvider`:
* [x] Set `static identifier = "clerk"`
* [x] Implement `authenticate(req, authIdentityService)` (extract Bearer token, verify with `@clerk/backend`, match or create `auth_identity` by `clerkUserId`)
* [x] Implement `register(req, authIdentityService)` (delegate/reuse `authenticate` flow)
* [x] Implement `validateCallback(...)` (return error / no-op for JWT flow)


* [x] Create `index.ts` exporting `ModuleProvider(Modules.AUTH, { services: [ClerkAuthProviderService] })`

### 3. Medusa Config (`medusa-config.ts`)

* [x] Register `@medusajs/medusa/auth` module with providers:
* [x] `@medusajs/medusa/auth-emailpass` (Admin `user`)
* [x] `./src/modules/clerk-auth` with `id: "clerk"` and Clerk options


* [x] Configure `projectConfig.http.authMethodsPerActor`:
* [x] `user: ["emailpass"]`
* [x] `customer: ["clerk"]`



### 4. Customer Sync / Exchange Route (`src/api/store/auth/clerk/route.ts`)

* [x] Implement `POST /store/auth/clerk` to verify the Clerk JWT, find or create the customer via `createCustomerAccountWorkflow`, link it to the `auth_identity`, and mint a Medusa customer JWT

### 5. End-to-End Verification

* [x] Confirm `npm run dev` boots cleanly
* [x] Test `POST /store/auth/clerk` with `x-publishable-api-key` and a valid Clerk session JWT (returns Medusa customer JWT)
* [x] Test `GET /store/customers/me` using the returned Medusa JWT
* [x] Confirm repeat `POST /store/auth/clerk` is idempotent (same customer, no duplicates)
* [x] Confirm Admin login (`POST /auth/user/emailpass`) still works normally

### End-to-End Auth Flow

```text
Storefront (Clerk Session JWT + x-publishable-api-key)
   │
   ▼  POST /store/auth/clerk
Custom Clerk Auth Provider (verifies JWT via @clerk/backend)
   │
   ▼
Find/Create Customer (createCustomerAccountWorkflow) & Link auth_identity
   │
   ▼
Returns Medusa Customer JWT ──► Used for /store/customers/me, Carts, Orders

```

---

## Part 3: SSLCommerz Payment Provider (Bangladesh / BDT)

### 1. Environment & Sandbox Credentials

* [x] Register sandbox store and verify `/gwprocess/v4/api.php` returns `SUCCESS` with `GatewayPageURL`
* [x] Add `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_LIVE=false`, `SSLCOMMERZ_BACKEND_URL`, and `SSLCOMMERZ_STOREFRONT_URL` to `.env`

### 2. Custom SSLCommerz Payment Module (`src/modules/sslcommerz/`)

* [x] Create `service.ts` extending `AbstractPaymentProvider`:
* [x] Set `static identifier = "sslcommerz"`
* [x] Implement `initiatePayment` (call `/gwprocess/v4/api.php`, return `sessionkey` + `gateway_url`)
* [x] Implement `validateTransaction` (verify `val_id` against `/validator/api/validationserverAPI.php` matching `status`, `tran_id`, and `amount`)
* [x] Implement `authorizePayment`, `capturePayment`, `cancelPayment`, `deletePayment`, `getPaymentStatus`, `refundPayment`, `retrievePayment`, `updatePayment`, and `getWebhookActionAndData`


* [x] Create `index.ts` exporting `ModuleProvider(Modules.PAYMENT, { services: [SSLCommerzProviderService] })`

### 3. Medusa Config & Region Setup

* [x] Register `@medusajs/medusa/payment` module with `./src/modules/sslcommerz` (`id: "sslcommerz"`) in `medusa-config.ts`
* [x] Confirm `npm run dev` boots cleanly
* [x] Enable `pp_sslcommerz_sslcommerz` for the **Bangladesh (BDT)** region in Medusa Admin → Settings → Regions

### 4. Callback & IPN Routes (`src/api/store/payments/sslcommerz/`)

* [x] Create `success/route.ts` (validate `val_id` server-side, authorize/complete payment idempotently, redirect to storefront)
* [x] Create `fail/route.ts` (handle failed payment and redirect to storefront)
* [x] Create `cancel/route.ts` (handle canceled payment and redirect to storefront)
* [x] Create `ipn/route.ts` (server-to-server idempotent validation & payment update)

### 5. End-to-End Verification
- [x] Initiate payment session on a cart in the BDT region and confirm `gateway_url` is returned
- [x] Complete a sandbox payment via `GatewayPageURL`
- [x] Verify server-side `val_id` validation marks the payment authorized/paid (and reject invalid/tampered callbacks)
- [x] Confirm `ipn` + `success` double-delivery is idempotent (no duplicate order/payment updates)
- [ ] Rotate sandbox `SSLCOMMERZ_STORE_PASSWORD` before deploying
### End-to-End Payment Flow

```text
Storefront Checkout (BDT Region)
   │
   ▼  Initiate Payment Session (pp_sslcommerz_sslcommerz)
Custom SSLCommerz Module (POST /gwprocess/v4/api.php)
   │
   ▼  Returns GatewayPageURL
Customer Pays on SSLCommerz Hosted Page (Card / bKash / Nagad / NetBanking)
   │
   ▼  POST success / fail / cancel / ipn
Callback Routes ──► Server-Side Validation (validationserverAPI.php via val_id)
   │
   ▼
Authorize / Complete Payment & Redirect Customer to Storefront

```

---

## Part 4: Resend Email Notifications

### 1. Resend Dashboard & Credentials

* [x] Add and verify a sending domain (or note `onboarding@resend.dev` for sandbox testing; Resend limits test sends to your account email until verified)
* [x] Create a Resend API key (scoped to Sending access when possible)
* [x] Add `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to `.env`

### 2. Dependencies & Custom Notification Provider (`src/modules/resend/`)

* [x] Install `resend` (and optionally `@react-email/components` if building JSX templates)
* [x] Create `service.ts` extending `AbstractNotificationProviderService` for the `email` channel
* [x] Create `index.ts` exporting `ModuleProvider(Modules.NOTIFICATION, { services: [ResendNotificationProviderService] })`

### 3. Medusa Config (`medusa-config.ts`)

* [x] Register `@medusajs/medusa/notification` module with `./src/modules/resend` (`channels: ["email"]`)
* [x] Confirm `npm run dev` boots cleanly

### 4. Event Subscribers

* [x] Create an order confirmation subscriber listening to `order.placed` and dispatching via the Notification Module
* [ ] Wire additional transactional events as needed (e.g., fulfillment/shipment updates)
* [x] Wire additional transactional events as needed (e.g., refund notices, password reset)

### 5. End-to-End Verification

* [x] Trigger a test email / complete a checkout to verify delivery
* [x] Confirm message status and payload logs in the Resend dashboard

### End-to-End Notification Flow

```text
Medusa Event / Workflow (e.g., order.placed)
   │
   ▼  Subscriber
Notification Module (@medusajs/medusa/notification)
   │
   ▼  channels: ["email"]
Custom Resend Provider (src/modules/resend)
   │
   ▼  Resend API
Customer Inbox (Order Confirmation / Receipts)

```

## Part 5: Medusa Self-Hosting Deployment Checklist (`medusa-shop/apps/backend`)

### Infrastructure & Env
- [x] Provision PostgreSQL and Redis instances (`DATABASE_URL`, `REDIS_URL`)
- [ ] Provision host with at least 2 GB RAM (for Admin and TypeScript builds)
- [x] Set core production env vars (`NODE_ENV=production`, `JWT_SECRET`, `COOKIE_SECRET`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, `MEDUSA_WORKER_MODE`)
- [x] Set public URLs and rotate keys (`BACKEND_URL`, `STOREFRONT_URL`, `ADMIN_URL`, `CLERK_SECRET_KEY`, `SSLCOMMERZ_*`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`)

### Backend Config & Build
- [x] Update `medusa-config.ts` for Redis (`projectConfig.redisUrl`) and worker mode
- [x] Run local production build from `medusa-shop/apps/backend` (`npm run build`) and verify `.medusa/server` is generated

### Database & Startup
- [x] Configure predeploy migrations (`npx medusa db:migrate`)
- [x] Start server (`MEDUSA_WORKER_MODE=server npm run start`) and worker (`MEDUSA_WORKER_MODE=worker npm run start`) processes
- [x] Create initial production Admin user (`npx medusa user -e <email> -p <password>`)

### Integrations & Verification
- [x] Host store logo and media on public HTTPS storage (S3, R2, or Cloudinary) and update `store.metadata.logo_url`
- [x] Verify Resend sending domain and confirm SSLCommerz callback/IPN URLs use `BACKEND_URL`
- [x] Verify `/health` returns `200`, `/app` loads Admin, `/store/brands` responds, and a test order delivers the Resend email

---

## Part 6: Cloudinary File Provider Checklist (`apps/backend`)

### Account & Env
- [x] Grab `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` from Cloudinary Dashboard
- [x] Add `CLOUDINARY_*` keys to `apps/backend/.env.template` and your local `.env` (keep real secrets out of git)

### Backend Code & Config
- [x] Install a Medusa v2 Cloudinary file provider (or implement a small `AbstractFileProviderService` under `src/modules/`)
- [x] Register `@medusajs/medusa/file` in `apps/backend/medusa-config.ts` with `secure: true`

### Build, Push & Render
- [x] Confirm `package.json` / lockfile updates are committed so GitHub Actions `npm ci` + `npm run build` succeed
- [x] Push to `main` (auto-triggering GHCR + Render deploy hook) and add the `CLOUDINARY_*` env vars in Render

### Verification
- [x] Upload a test asset in `/app`, confirm an HTTPS Cloudinary URL is saved in `store.metadata.logo_url`, and verify no mixed-content errors

---

## Part 7: Render Free Docker Deployment Checklist (`medusa-shop/apps/backend`)

### Docker Setup
- [x] Create a multi-stage `Dockerfile` in `apps/backend` (use `--platform=linux/amd64`; build in stage 1, copy only `.medusa/server` and prod dependencies into the final runtime image)
- [x] Add a `.dockerignore` file (exclude `node_modules`, `.env`, `.git`, and `.medusa` so secrets never enter the image)

### GitHub Actions & GHCR
- [x] Add GitHub Actions workflow (`.github/workflows/deploy-render.yml`) to build the Docker image on push to `main` and push it to `ghcr.io/<username>/<repo>:latest`
- [x] Configure GHCR access credentials (keep the package public, or create a GitHub PAT with `read:packages` for Render)

### Render Service & Env
- [x] Create a Render Web Service using **Existing Image** (select **Free** plan, enter the `ghcr.io` image URL, and connect registry credentials if private)
- [x] Inject production environment variables on Render (`NODE_ENV=production`, `MEDUSA_WORKER_MODE=shared`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `COOKIE_SECRET`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, `CLERK_SECRET_KEY`, `RESEND_*`, `SSLCOMMERZ_*`)
- [x] *(Optional)* Add Render Deploy Hook to GitHub Actions to trigger a redeploy automatically after the image finishes pushing to GHCR

### Verify & Go Live
- [x] Test live endpoints and HTTPS Admin login (confirm `200` on `/health`, login at `/app` over HTTPS, `/store/brands` responds, and a test order sends the Resend email)
- [x] Update public URLs and logo storage (point SSLCommerz callback/IPN and CORS to the `onrender.com` URL; host `store.metadata.logo_url` on S3, R2, or Cloudinary)

## Part 8: Search & Catalog Indexing (Meilisearch + `/store/catalog`)

### 1. Search Client, Indexer & Adapter

* [x] Write direct HTTP fetch client wrapper in `src/modules/search/meilisearch-client.ts`
* [x] Index `min_price`, searchable/filterable attributes, and facets in `src/modules/search/meilisearch-indexer.ts`
* [x] Implement `CatalogSearchAdapter` (`catalog-search.ts`) compiling price bounds and promotion scopes into Meilisearch filter expressions

### 2. Route Wiring & Backfill

* [x] Wire search-then-hydrate into `GET /store/catalog` (`src/api/store/catalog/route.ts`), preserving `sort=relevant` rank order, `price_desc` null-price handling, `query.graph` fallback, and `fields` projection
* [x] Add event subscribers (`product.created`, `product.updated`, `product.deleted`)
* [x] Run idempotent backfill script (`src/scripts/reindex-meilisearch.ts`)

### 3. Storefront & Verification

* [x] Update Next.js `getProducts` to query `/store/catalog`
* [x] Run full-parameter verification in PowerShell / Thunder Client (typos, SKUs, price range, currency, `fields`, pagination)

---
