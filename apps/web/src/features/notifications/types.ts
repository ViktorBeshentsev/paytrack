import type { NotificationType } from "@paytrack/shared-schemas";

/**
 * Shape returned by the API for a notification row. Mirrors
 * `apps/api/src/db/schema/notifications.schema.ts` — kept here rather than
 * imported from the API since `apps/web` never imports from `apps/api`
 * directly (only the shared Zod schemas are shared).
 */
export interface Notification {
  id: string;
  userId: string;
  subscriptionId: string;
  type: NotificationType;
  message: string;
  readAt: string | null;
  createdAt: string;
}
