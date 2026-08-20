# Production multi-stage build for apps/web: Vite static build served by nginx.
#
# VITE_API_URL is baked in at build time (standard Vite behavior — env vars
# are inlined into the bundle, not read at container runtime). For a solo-dev
# / small-deployment MVP the pragmatic choice is: the browser talks to the api
# directly at a publicly reachable URL (default: http://localhost:3000, i.e.
# the api's published port), same as local dev — no nginx reverse-proxy layer
# for /api, which would need its own CORS/cookie-domain reasoning for little
# benefit here. Override the build arg if the api is reachable at a different
# public URL in your deployment.
FROM node:20-alpine AS builder

ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=${VITE_API_URL}

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc CHANGELOG.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN pnpm install --frozen-lockfile

RUN pnpm --filter @paytrack/shared-schemas build
RUN pnpm --filter web build

# ---- Runtime ----
FROM nginx:alpine AS runtime

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80
