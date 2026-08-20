import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { user } from "../db/schema";
import { DashboardService } from "../dashboard/dashboard.service";
import type { UserProfile } from "@paytrack/shared-schemas";

export interface UpdateProfileInput {
  baseCurrency?: string;
  image?: string | null;
  monthlyBudget?: number | null;
  language?: string;
}

/** Inclusive months elapsed since `createdAt` (min 1) — "joined this month" counts as 1. */
function monthsSinceJoining(createdAt: Date, now: Date): number {
  const months = (now.getFullYear() - createdAt.getFullYear()) * 12 + (now.getMonth() - createdAt.getMonth()) + 1;
  return Math.max(1, months);
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly dashboardService: DashboardService,
  ) {}

  async updateBaseCurrency(userId: string, baseCurrency: string) {
    return this.updateProfile(userId, { baseCurrency });
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const values: Record<string, unknown> = { updatedAt: new Date() };
    if (input.baseCurrency !== undefined) values.baseCurrency = input.baseCurrency;
    if (input.image !== undefined) values.image = input.image;
    if (input.monthlyBudget !== undefined) {
      values.monthlyBudget = input.monthlyBudget === null ? null : input.monthlyBudget.toString();
    }
    if (input.language !== undefined) values.language = input.language;

    const [updated] = await this.db.update(user).set(values).where(eq(user.id, userId)).returning();

    return updated;
  }

  async getProfile(userId: string): Promise<UserProfile | undefined> {
    const [row] = await this.db.select().from(user).where(eq(user.id, userId)).limit(1);
    if (!row) return undefined;

    const summary = await this.dashboardService.getSummary(userId);
    const months = monthsSinceJoining(row.createdAt, new Date());

    return {
      name: row.name,
      email: row.email,
      image: row.image,
      createdAt: row.createdAt.toISOString(),
      baseCurrency: row.baseCurrency,
      monthlyBudget: row.monthlyBudget === null ? null : Number(row.monthlyBudget),
      language: row.language,
      estimatedTotalSpent: summary.totalMonthlySpend * months,
      activeSubscriptionCount: summary.activeSubscriptionCount,
    };
  }
}
