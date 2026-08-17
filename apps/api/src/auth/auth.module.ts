import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { AUTH_INSTANCE } from "./auth.constants";
import { AuthController } from "./auth.controller";
import { AuthRateLimitGuard } from "./auth-rate-limit.guard";
import { createAuth } from "./better-auth.config";
import { SessionAuthGuard } from "./session-auth.guard";

@Module({
  imports: [
    // Applied only to sign-in/sign-up (see AuthRateLimitGuard) — 10
    // attempts per minute per IP is generous for a real user, tight enough
    // to slow down credential stuffing / brute force against this endpoint.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
  ],
  controllers: [AuthController],
  providers: [
    {
      provide: AUTH_INSTANCE,
      inject: [DRIZZLE, ConfigService],
      useFactory: async (db: DrizzleDb, config: ConfigService) =>
        createAuth(db, {
          databaseUrl: config.get<string>("DATABASE_URL")!,
          secret: config.get<string>("BETTER_AUTH_SECRET")!,
          googleClientId: config.get<string>("GOOGLE_CLIENT_ID")!,
          googleClientSecret: config.get<string>("GOOGLE_CLIENT_SECRET")!,
          apiPublicUrl: config.get<string>("API_PUBLIC_URL")!,
          webPublicUrl: config.get<string>("WEB_PUBLIC_URL")!,
        }),
    },
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AuthRateLimitGuard,
    },
  ],
  exports: [AUTH_INSTANCE],
})
export class AuthModule {}
