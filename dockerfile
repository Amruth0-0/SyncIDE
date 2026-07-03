# /* Multi-stage build */

FROM node:20-alpine AS frontend_builder

COPY ./Frontend /app
WORKDIR /app

RUN npm install
RUN npm run build 

FROM node:20-alpine 

RUN apk add --no-cache python3 make g++

COPY ./Backend /app
WORKDIR /app

RUN npm install && npm rebuild better-sqlite3 --build-from-source

COPY --from=frontend_builder /app/dist /app/public

VOLUME /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

CMD ["npm", "start"]