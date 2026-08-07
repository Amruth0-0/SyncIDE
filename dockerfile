# ── Stage 1: Build frontend ──────────────────────────────────────────────────
FROM node:22-alpine AS frontend_builder
WORKDIR /app

COPY ./Frontend/package.json ./Frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY ./Frontend .
ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN npm run build

# ── Stage 2: Compile native addons (must match runner OS) ────────────────────
FROM node:22-alpine AS backend_builder
RUN apk add --no-cache python3 make g++

ENV NODE_ENV=production
WORKDIR /app
COPY ./Backend/package.json ./Backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ── Stage 3: Runtime ─────────────────────────────
FROM node:22-alpine AS runner
RUN apk add --no-cache libstdc++   # isolated-vm needs this on musl

ENV NODE_ENV=production
WORKDIR /app

COPY --from=backend_builder /app/node_modules ./node_modules
COPY ./Backend .

# Copy static frontend bundle from Stage 1
COPY --from=frontend_builder /app/dist ./public
VOLUME /app/data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "server.js"]
