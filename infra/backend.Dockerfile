FROM node:24-bookworm-slim AS build
WORKDIR /app/backend
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build npm run prisma:generate && npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/backend
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=build --chown=node:node /app/backend/dist ./dist
COPY --from=build --chown=node:node /app/backend/prisma ./prisma
COPY --from=build --chown=node:node /app/backend/src/generated ./src/generated
COPY --from=build --chown=node:node /app/backend/src/application/config.ts ./src/application/config.ts
COPY --from=build --chown=node:node /app/backend/prisma7.config.ts ./prisma7.config.ts
COPY --from=build --chown=node:node /app/backend/package*.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
