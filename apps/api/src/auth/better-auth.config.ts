import type { betterAuth } from "better-auth";
import type { drizzleAdapter } from "better-auth/adapters/drizzle";
import { importEsm } from "../common/dynamic-import";
import type { DrizzleDb } from "../db/drizzle.module";
import * as schema from "../db/schema";

export interface BetterAuthEnv {
  databaseUrl: string;
  secret: string;
  googleClientId: string;
  googleClientSecret: string;
  apiPublicUrl: string;
  webPublicUrl: string;
}

/**
 * Single Better Auth instance for the whole API. Constructed once from
 * validated env + the shared Drizzle db handle (see `auth.module.ts`),
 * per the plan's "single betterAuth() instance" requirement.
 *
 * `better-auth` ships ESM-only; this app compiles to CommonJS, so it's
 * loaded via a real dynamic `import()` (see `../common/dynamic-import.ts`)
 * rather than a plain top-level `import`, which TypeScript would downlevel
 * to a `require()` that throws `ERR_REQUIRE_ESM`.
 */
export async function createAuth(db: DrizzleDb, env: BetterAuthEnv) {
  const [{ betterAuth: betterAuthFn }, { drizzleAdapter: drizzleAdapterFn }] =
    await Promise.all([
      importEsm<{ betterAuth: typeof betterAuth }>("better-auth"),
      importEsm<{ drizzleAdapter: typeof drizzleAdapter }>(
        "better-auth/adapters/drizzle",
      ),
    ]);

  return betterAuthFn({
    database: drizzleAdapterFn(db, {
      provider: "pg",
      schema,
    }),
    secret: env.secret,
    baseURL: env.apiPublicUrl,
    basePath: "/api/auth",
    trustedOrigins: [env.webPublicUrl],
    emailAndPassword: {
      enabled: true,
    },
    socialProviders: {
      google: {
        clientId: env.googleClientId,
        clientSecret: env.googleClientSecret,
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        // This app has no email-verification flow, so email/password users
        // are permanently emailVerified: false — without this, Better
        // Auth's default `requireLocalEmailVerified: true` would block
        // linking a Google account to an existing email/password account
        // regardless of `trustedProviders`.
        requireLocalEmailVerified: false,
      },
    },
    user: {
      additionalFields: {
        baseCurrency: {
          type: "string",
          required: false,
          defaultValue: "USD",
          input: true,
        },
        monthlyBudget: {
          type: "number",
          required: false,
          input: true,
        },
        language: {
          type: "string",
          required: false,
          defaultValue: "en",
          input: true,
        },
      },
    },
    advanced: {
      defaultCookieAttributes: {
        // "None" is required for the session cookie to be sent on
        // cross-site fetch/XHR requests (e.g. a GitHub Pages frontend
        // calling a Render-hosted API) — "Lax" only allows top-level
        // navigations cross-site. "None" requires Secure, which is exactly
        // when this branch fires; local dev (http://) keeps "lax" as
        // before (unaffected — Chromium treats all localhost ports as
        // same-site regardless of port).
        sameSite: env.apiPublicUrl.startsWith("https://") ? "none" : "lax",
        secure: env.apiPublicUrl.startsWith("https://"),
      },
    },
  });
}

export type Auth = Awaited<ReturnType<typeof createAuth>>;
