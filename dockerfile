# Multi-stage build: frontend (Alpine) + backend (Debian, native C++ modules)

FROM node:22-alpine AS frontend_builder
WORKDIR /app
COPY ./Frontend/package.json ./Frontend/package-lock.json ./
RUN npm ci
COPY ./Frontend .
RUN npm run build

FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV npm_config_nodedir=/usr/local

WORKDIR /app

COPY ./Backend/package.json ./Backend/package-lock.json ./

RUN npm ci --omit=dev && \
  npm rebuild better-sqlite3 --build-from-source && \
  npm rebuild isolated-vm --build-from-source

COPY ./Backend .

COPY --from=frontend_builder /app/dist ./public

VOLUME /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]