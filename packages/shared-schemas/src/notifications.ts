import { z } from "zod";

export const NOTIFICATION_TYPES = [
  "renewal_upcoming",
  "renewal_today",
  "trial_ending",
  "budget_exceeded",
] as const;
export const notificationTypeSchema = z.enum(NOTIFICATION_TYPES);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

/**
 * Optional query filters for `GET /api/notifications`. `unreadOnly` arrives
 * as a query string ("true"/"false"), hence the coercion.
 */
export const listNotificationsQuerySchema = z.object({
  unreadOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((value) => value === true || value === "true"),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
