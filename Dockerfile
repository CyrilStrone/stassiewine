FROM node:24.22.2-bookworm-slim AS builder

ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable && corepack prepare pnpm@10.34.9 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY workspaces/lib-contracts/package.json workspaces/lib-contracts/
COPY workspaces/app-backend/package.json workspaces/app-backend/
COPY workspaces/app-frontend/package.json workspaces/app-frontend/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM node:24.22.2-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/data
ENV FRONTEND_DIST=/app/frontend
ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ curl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable && corepack prepare pnpm@10.34.9 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY workspaces/lib-contracts/package.json workspaces/lib-contracts/
COPY workspaces/app-backend/package.json workspaces/app-backend/
COPY workspaces/app-frontend/package.json workspaces/app-frontend/
RUN pnpm install --frozen-lockfile --prod --filter @stassiewine/backend... \
  && apt-get purge -y --auto-remove python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/workspaces/app-backend/dist ./workspaces/app-backend/dist
COPY --from=builder /app/workspaces/app-frontend/dist ./frontend

RUN mkdir -p /data && chown -R node:node /data /app
USER node
EXPOSE 3000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "workspaces/app-backend/dist/main.js"]
