# Production multi-stage build for apps/api.
#
# Builder installs the full workspace (needed so the `@paytrack/shared-schemas`
# workspace dependency resolves and can be built), compiles shared-schemas and
# the api, then uses `pnpm deploy --prod` to produce a self-contained,
# production-only copy of the api package (its own package.json + a
# node_modules with only prod deps, workspace deps included as real files).
FROM node:20-alpine AS builder

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc ./
COPY packages ./packages
COPY apps/api ./apps/api

RUN pnpm install --frozen-lockfile

RUN pnpm --filter @paytrack/shared-schemas build
RUN pnpm --filter api build
RUN pnpm --filter api deploy --prod /prod/api

# ---- Runtime ----
FROM node:20-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=builder /prod/api/package.json ./package.json
COPY --from=builder /prod/api/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./dist
# migrate.ts loads raw .sql files by relative path at runtime (not bundled
# into dist by nest build), so the source migrations folder has to ship too.
COPY --from=builder /app/apps/api/src/db/migrations ./src/db/migrations

EXPOSE 3000

# Run pending Drizzle migrations, then start the compiled Nest app. Safe to
# run repeatedly — migrate.ts is a no-op when nothing is pending.
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/main.js"]
