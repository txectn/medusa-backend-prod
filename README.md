# Medusa Backend Starter

A reusable backend starter built with **Medusa v2**. This project provides a foundation for building and customizing ecommerce backends, with preconfigured authentication, payment, notification, and custom module integrations.

The goal is to maintain a reusable backend foundation that can be cloned and adapted for future ecommerce projects.

## Features

- Medusa commerce framework and its commerce modules
- PostgreSQL database
- Redis integration for session storage
- Email/password authentication
- Clerk authentication provider
- Custom Brand module
- SSLCommerz payment provider
- Resend email notification provider
- Medusa Admin dashboard
- Environment-based configuration
- Turborepo and npm workspaces

## Technology Stack

| Technology | Purpose |
|---|---|
| Medusa v2 | Ecommerce backend framework |
| Node.js | Runtime environment |
| TypeScript | Backend development |
| PostgreSQL | Primary database |
| Redis | Session storage and Redis integration |
| Clerk | Customer authentication |
| SSLCommerz | Payment integration |
| Resend | Email notifications |
| Turborepo | Monorepo build orchestration |
| npm workspaces | Package management |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/)
- [PostgreSQL](https://www.postgresql.org/)
- [Redis](https://redis.io/) or a compatible Redis provider
- npm

### 1. Clone the repository

```bash
git clone https://github.com/txectn/medusa-backend.git
cd medusa-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

```powershell
Copy-Item apps/backend/.env.example apps/backend/.env
```

Configure the required values in `apps/backend/.env`.

The configuration includes:

- PostgreSQL connection
- Redis connection
- JWT and cookie secrets
- CORS settings
- Clerk credentials
- SSLCommerz credentials
- Resend API key

See the environment variable examples in `apps/backend/.env.example`.

### 4. Configure the database

Create a PostgreSQL database and update `DATABASE_URL` in your environment file.

Example:

```env
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/medusa
```

### 5. Run database migrations

```bash
cd apps/backend
npx medusa db:migrate
```

### 6. Create an admin user

```bash
npx medusa user -e admin@example.com -p YOUR_PASSWORD
```

### 7. Start the backend

From the backend directory:

```bash
npm run dev
```

Alternatively, start the configured development workspace from the repository root:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:9000
```

The Admin dashboard is available at:

```text
http://localhost:9000/app
```

## Project Structure

```text
medusa-backend/
├── apps/
│   └── backend/
│       ├── src/
│       │   └── modules/
│       │       ├── brand/
│       │       ├── clerk-auth/
│       │       ├── sslcommerz/
│       │       └── resend/
│       ├── .env.example
│       ├── medusa-config.ts
│       └── package.json
├── package.json
├── turbo.json
└── README.md
```

## Custom Modules and Integrations

### Brand Module

A custom Medusa module for managing product brands.

### Authentication

Supports two authentication methods:

- Email/password authentication using Medusa's email-password provider.
- Clerk authentication through a custom Medusa authentication provider.

### Payment Provider

Integrates SSLCommerz for payment processing.

### Notification Provider

Uses Resend to send email notifications through Medusa's notification module.

## Configuration

The backend is configured through environment variables in:

```text
apps/backend/.env
```

The example configuration is available in:

```text
apps/backend/.env.example
```

Never commit actual credentials, API keys, or production secrets to the repository.

## Development

Run the backend directly:

```bash
cd apps/backend
npm run dev
```

Or run the configured development workspace from the repository root:

```bash
npm run dev
```

## Resources

- [Medusa Documentation](https://docs.medusajs.com)
- [Medusa GitHub](https://github.com/medusajs/medusa)
- [Medusa Commerce Modules](https://docs.medusajs.com/resources/commerce-modules)
- [Medusa Authentication](https://docs.medusajs.com/resources/commerce-modules/auth)
- [Medusa Modules](https://docs.medusajs.com/learn/fundamentals/modules)

## License

This project uses the licensing terms of its included dependencies. See the repository's license file for the project's license.