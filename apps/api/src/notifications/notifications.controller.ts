import { Controller, Get, Param, Patch, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { BudgetCheckProcessor } from "./budget-check.processor";
import { ListNotificationsQueryDto } from "./notifications.dto";
import { NotificationsService } from "./notifications.service";
import { ReminderGenerationProcessor } from "./reminder-generation.processor";

@ApiTags("notifications")
@Controller("api/notifications")
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly reminderProcessor: ReminderGenerationProcessor,
    private readonly budgetCheckProcessor: BudgetCheckProcessor,
  ) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: ListNotificationsQueryDto) {
    return this.notificationsService.findAll(user!.id, query);
  }

  @Patch(":id/read")
  markAsRead(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.notificationsService.markAsRead(user!.id, id);
  }

  @Patch("read-all")
  markAllAsRead(@CurrentUser() user: AuthUser) {
    return this.notificationsService.markAllAsRead(user!.id);
  }

  /**
   * Debug/dev endpoint: manually kicks the hourly reminder-generation job
   * without waiting for the cron. Requires auth (no `@Public()`), same
   * pattern as `fx-rates.controller.ts`'s `/refresh-now`.
   */
  @Get("generate-now")
  async generateNow() {
    await this.reminderProcessor.triggerNow();
    return { triggered: true };
  }

  /**
   * Debug/dev endpoint: manually kicks the hourly budget-check job without
   * waiting for the cron. Requires auth (no `@Public()`), same pattern as
   * `generate-now` above.
   */
  @Get("check-budget-now")
  async checkBudgetNow() {
    await this.budgetCheckProcessor.triggerNow();
    return { triggered: true };
  }
}
