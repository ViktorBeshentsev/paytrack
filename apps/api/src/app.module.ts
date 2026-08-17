import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { validateEnv } from "./config/env.validation";
import { DrizzleModule } from "./db/drizzle.module";
import { AuthModule } from "./auth/auth.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { FxRatesModule } from "./fx-rates/fx-rates.module";
import { HealthController } from "./health/health.controller";
import { NotificationsModule } from "./notifications/notifications.module";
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
    UsersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
