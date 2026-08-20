import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { DashboardModule } from "../dashboard/dashboard.module";
import { BUDGET_CHECK_QUEUE, BudgetCheckProcessor } from "./budget-check.processor";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { REMINDER_GENERATION_QUEUE, ReminderGenerationProcessor } from "./reminder-generation.processor";

@Module({
  imports: [
    DashboardModule,
    BullModule.registerQueue({ name: REMINDER_GENERATION_QUEUE }, { name: BUDGET_CHECK_QUEUE }),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, ReminderGenerationProcessor, BudgetCheckProcessor],
  exports: [NotificationsService],
})
export class NotificationsModule {}
