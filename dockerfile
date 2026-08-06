# Multi-stage build: frontend builder (Alpine) + native C++ addon builder (Debian) + slim runtime runner

# Stage 1: Build Frontend Assets
FROM node:22-alpine AS frontend_builder
WORKDIR /app
COPY ./Frontend/package.json ./Frontend/package-lock.json ./
RUN npm ci
COPY ./Frontend .
RUN npm run build

# Stage 2: Build & Compile Native C++ Addons (better-sqlite3, isolated-vm)
FROM node:22-bookworm-slim AS backend_builder
RUN apt-get update && apt-get install -y --no-install-recommends \
  python3 \
  make \
  g++ \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV npm_config_nodedir=/usr/local

WORKDIR /app
COPY ./Backend/package.json ./Backend/package-lock.json ./
RUN npm ci --omit=dev


# Stage 3: Clean Production Runtime (No Python, No g++, No make)
FROM node:22-bookworm-slim AS runner

ENV NODE_ENV=production
WORKDIR /app

# Copy compiled node_modules from Stage 2
COPY --from=backend_builder /app/node_modules ./node_modules
COPY ./Backend .

# Copy static frontend bundle from Stage 1
COPY --from=frontend_builder /app/dist ./public

VOLUME /app/data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]
