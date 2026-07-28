# /* Multi-stage build */

# Stage 1: Build Frontend
FROM node:20-alpine AS frontend_builder

WORKDIR /app

COPY ./Frontend/package.json ./Frontend/package-lock.json ./
RUN npm ci

COPY ./Frontend .
RUN npm run build

# Stage 2: Production Backend
FROM node:20-alpine

RUN apk add --no-cache python3 make g++

ENV NODE_ENV=production

WORKDIR /app

COPY ./Backend/package.json ./Backend/package-lock.json ./

RUN npm ci --omit=dev && \
  npm rebuild better-sqlite3 --build-from-source && \
  npm rebuild isolated-vm --build-from-source

COPY ./Backend .

COPY --from=frontend_builder /app/dist ./public

VOLUME /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

CMD ["node", "server.js"]