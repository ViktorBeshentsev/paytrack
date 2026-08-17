import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ListNotificationsQuery } from "@paytrack/shared-schemas";
import { and, desc, eq, isNull } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { notifications } from "../db/schema";

@Injectable()
export class NotificationsService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async findAll(userId: string, filters: ListNotificationsQuery = { unreadOnly: false }) {
    const conditions = [eq(notifications.userId, userId)];
    if (filters.unreadOnly) {
      conditions.push(isNull(notifications.readAt));
    }

    return this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt));
  }

  async markAsRead(userId: string, id: string) {
    const [updated] = await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning();

    if (!updated) {
      throw new NotFoundException("Notification not found");
    }

    return updated;
  }

  async markAllAsRead(userId: string) {
    return this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
      .returning();
  }
}
