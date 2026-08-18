import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { DashboardService } from "./dashboard.service";

function parseIntWithDefault(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback;
}

@ApiTags("dashboard")
@Controller("api/dashboard")
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get("summary")
  getSummary(@CurrentUser() user: AuthUser) {
    return this.dashboardService.getSummary(user!.id);
  }

  @Get("spend-over-time")
  getSpendOverTime(@CurrentUser() user: AuthUser, @Query("months") months?: string) {
    return this.dashboardService.getSpendOverTime(user!.id, parseIntWithDefault(months, 12));
  }

  @Get("spend-by-category")
  getSpendByCategory(@CurrentUser() user: AuthUser, @Query("months") months?: string) {
    return this.dashboardService.getSpendByCategory(user!.id, parseIntWithDefault(months, 12));
  }

  @Get("spend-by-billing-cycle")
  getSpendByBillingCycle(@CurrentUser() user: AuthUser, @Query("months") months?: string) {
    return this.dashboardService.getSpendByBillingCycle(user!.id, parseIntWithDefault(months, 12));
  }

  @Get("upcoming-renewals")
  getUpcomingRenewals(@CurrentUser() user: AuthUser, @Query("days") days?: string) {
    return this.dashboardService.getUpcomingRenewals(user!.id, parseIntWithDefault(days, 30));
  }
}
