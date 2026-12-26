# Stage 1: Build Medusa backend & Admin dashboard
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root manifests if monorepo, or backend package files
COPY package.json package-lock.json* ./
COPY apps/backend/package.json ./apps/backend/

# Install dependencies (monorepo root)
RUN npm ci

# Copy backend source
COPY apps/backend ./apps/backend

# Build Medusa production bundle into apps/backend/.medusa/server
WORKDIR /app/apps/backend
RUN npm run build

# Install production-only dependencies inside the compiled server output
WORKDIR /app/apps/backend/.medusa/server
RUN npm install --omit=dev

# Stage 2: Minimal runtime image for Render Free (512 MB RAM)
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV MEDUSA_WORKER_MODE=shared
ENV PORT=9000

COPY --from=builder /app/apps/backend/.medusa/server ./

EXPOSE 9000

CMD ["npm", "run", "start"]