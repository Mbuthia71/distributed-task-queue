# Stage 1: build the TanStack Start app.
# Nitro is pinned to the `node-server` preset in vite.config.ts, so this emits
# .output/server/index.mjs (Node) rather than a Cloudflare Worker bundle.
FROM oven/bun:1-alpine AS builder
WORKDIR /app

COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile

COPY . .

# VITE_* vars are inlined at build time, so they must be present here and not
# only at runtime.
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ARG VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY

RUN bun run build

# Stage 2: runtime. Only .output is needed — no node_modules, no bun.
FROM node:22-alpine
WORKDIR /app

COPY --from=builder /app/.output ./.output

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
