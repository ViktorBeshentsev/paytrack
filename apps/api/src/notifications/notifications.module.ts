import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { REMINDER_GENERATION_QUEUE, ReminderGenerationProcessor } from "./reminder-generation.processor";

@Module({
  imports: [BullModule.registerQueue({ name: REMINDER_GENERATION_QUEUE })],
  controllers: [NotificationsController],
  providers: [NotificationsService, ReminderGenerationProcessor],
  exports: [NotificationsService],
})
export class NotificationsModule {}
