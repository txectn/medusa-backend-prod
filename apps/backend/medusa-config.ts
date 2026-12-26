import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    redisOptions: {
      socket: {
        connectTimeout: 15000,
        reconnectStrategy: false,
      },
    },
    workerMode:
      (process.env.MEDUSA_WORKER_MODE as 'shared' | 'worker' | 'server') ||
      'shared',
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
      authMethodsPerActor: {
        user: ['emailpass'],
        customer: ['clerk'],
      },
    },
  },
  modules: [
    {
      resolve: './src/modules/brand',
    },
    {
      resolve: '@medusajs/medusa/auth',
      dependencies: [Modules.CACHE, 'logger'],
      options: {
        providers: [
          {
            resolve: '@medusajs/medusa/auth-emailpass',
            id: 'emailpass',
          },
          {
            resolve: './src/modules/clerk-auth',
            id: 'clerk',
            options: {
              secretKey: process.env.CLERK_SECRET_KEY,
              jwtKey: process.env.CLERK_JWT_KEY || undefined,
              authorizedParties: process.env.CLERK_AUTHORIZED_PARTIES
                ? process.env.CLERK_AUTHORIZED_PARTIES.split(',').map((s) =>
                  s.trim()
                )
                : undefined,
            },
          },
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/payment',
      options: {
        providers: [
          {
            resolve: './src/modules/sslcommerz',
            id: 'sslcommerz',
            options: {
              store_id: process.env.SSLCOMMERZ_STORE_ID,
              store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD,
              is_live: process.env.SSLCOMMERZ_IS_LIVE === 'true',
              backend_url: process.env.SSLCOMMERZ_BACKEND_URL,
              storefront_url: process.env.SSLCOMMERZ_STOREFRONT_URL,
            },
          },
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/notification',
      options: {
        providers: [
          {
            resolve: './src/modules/resend',
            id: 'resend',
            options: {
              channels: ['email'],
              api_key: process.env.RESEND_API_KEY,
              from: process.env.RESEND_FROM_EMAIL,
            },
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "./src/modules/cloudinary",
            id: "cloudinary",
            options: {
              cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
              api_key: process.env.CLOUDINARY_API_KEY,
              api_secret: process.env.CLOUDINARY_API_SECRET,
              folder: process.env.CLOUDINARY_FOLDER || "medusa",
            },
          },
        ],
      },
    },
  ],
})