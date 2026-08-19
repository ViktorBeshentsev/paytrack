import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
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
})
export class AppModule {}
