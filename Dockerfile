# syntax=docker/dockerfile:1
FROM node:24.21.0-bookworm-slim AS toolchain
WORKDIR /workspace
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10.34.5

FROM toolchain AS build
COPY . .
RUN --mount=type=cache,id=esapiens-pnpm,target=/pnpm/store \
    pnpm install --store-dir /pnpm/store --frozen-lockfile

FROM build AS build-api
RUN pnpm --filter esapiens-api build

FROM toolchain AS api-dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/contracts ./packages/contracts
RUN --mount=type=cache,id=esapiens-pnpm,target=/pnpm/store \
    pnpm --filter esapiens-api... install --store-dir /pnpm/store --prod --frozen-lockfile

FROM build AS build-web
ENV ESAPIENS_DOCKER_BUILD=1
RUN pnpm --filter esapiens-web build

FROM node:24.21.0-bookworm-slim AS api
WORKDIR /app/apps/api
ENV NODE_ENV=production
COPY --from=api-dependencies /workspace/node_modules /app/node_modules
COPY --from=api-dependencies /workspace/apps/api/node_modules ./node_modules
COPY --from=api-dependencies /workspace/packages/contracts /app/packages/contracts
COPY --from=build-api /workspace/apps/api/dist ./dist
USER node
CMD ["node", "dist/main.js"]

FROM api AS db-tools
USER root
WORKDIR /app
COPY --from=build-api /workspace/database ./database
COPY --from=build-api /workspace/scripts/database.mjs /workspace/scripts/migrate.mjs /workspace/scripts/demo-local.mjs /workspace/scripts/demo-content.mjs /workspace/scripts/compose-demo-target.mjs ./scripts/
RUN install -d -m 0700 -o node -g node /demo
USER node
CMD ["node", "scripts/database.mjs", "prepare"]

FROM node:24.21.0-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build-web --chown=node:node /workspace/apps/web/.next/standalone ./
COPY --from=build-web --chown=node:node /workspace/apps/web/.next/static ./apps/web/.next/static
COPY --from=build-web --chown=node:node /workspace/apps/web/public ./apps/web/public
USER node
CMD ["node", "apps/web/server.js"]
