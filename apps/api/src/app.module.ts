import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { SentryGlobalFilter, SentryModule } from "@sentry/nestjs/setup";
import { validateEnv } from "./config/env.validation";
import { DrizzleModule } from "./db/drizzle.module";
import { AuthModule } from "./auth/auth.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { FxRatesModule } from "./fx-rates/fx-rates.module";
import { HealthController } from "./health/health.controller";
import { KnownServicesModule } from "./known-services/known-services.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { PaymentHistoryModule } from "./payment-history/payment-history.module";
import { QueueModule } from "./queue/queue.module";
import { SubscriptionsModule } from "./subscriptions/subscriptions.module";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    // Must come first — see @sentry/nestjs README (SentryModule.forRoot()
    // registers the tracing interceptor; it's a safe no-op when Sentry was
    // never initialized, i.e. when SENTRY_DSN isn't set).
    SentryModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ["../../.env", ".env"],
      validate: validateEnv,
    }),
    DrizzleModule,
    QueueModule,
    AuthModule,
    SubscriptionsModule,
    FxRatesModule,
    DashboardModule,
    NotificationsModule,
    PaymentHistoryModule,
    UsersModule,
    KnownServicesModule,
  ],
  controllers: [HealthController],
  providers: [
    // Must be registered before any other exception filters (there are none
    // today). Reports unhandled exceptions to Sentry; a safe no-op when
    // Sentry was never initialized (no SENTRY_DSN).
    { provide: APP_FILTER, useClass: SentryGlobalFilter },
  ],
})
export class AppModule {}
