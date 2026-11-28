# Build context is the repo root (pnpm workspace).
FROM node:24-slim AS build
RUN npm install -g pnpm@12.23.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter ./apps/web
COPY apps/web apps/web
# Baked in at build time: the API as the browser reaches it.
ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter ./apps/web build

FROM node:24-slim
RUN npm install -g pnpm@12.23.0
WORKDIR /repo
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /repo /repo
EXPOSE 3000
CMD ["pnpm", "--filter", "./apps/web", "start", "--hostname", "0.0.0.0", "--port", "3000"]
