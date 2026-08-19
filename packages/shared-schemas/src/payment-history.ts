import { z } from "zod";
import { currencySchema } from "./currencies";

export const PAYMENT_STATUSES = ["paid", "failed", "refunded"] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

/** "YYYY-MM-DD" for the current instant, in UTC — see `subscriptions.ts` for why
 * date-only columns are compared as plain ISO strings rather than parsed `Date`s.
 */
function todayUtcIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * A single historical charge for a subscription. Records are immutable once
 * created (see `.claude/rules/domain.md`) — there is no update schema here,
 * matching the `payment_history` table having no `updatedAt` column.
 */
export const createPaymentSchema = z
  .object({
    amount: z.coerce.number().positive("Amount must be greater than 0"),
    currency: currencySchema,
    // Plain ISO "YYYY-MM-DD" string — matches the Drizzle `date` column's
    // string mode, same pattern as `subscriptions.ts`'s `nextRenewalDate`.
    paidOn: z.iso.date(),
    paymentStatus: paymentStatusSchema.default("paid"),
    notes: z.string().trim().max(2000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paidOn > todayUtcIsoDate()) {
      ctx.addIssue({
        code: "custom",
        path: ["paidOn"],
        message: "paidOn must not be in the future",
      });
    }
  });
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
