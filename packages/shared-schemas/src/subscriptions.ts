import { z } from "zod";
import { currencySchema } from "./currencies";

export const BILLING_CYCLES = [
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "custom",
] as const;
export const billingCycleSchema = z.enum(BILLING_CYCLES);
export type BillingCycle = z.infer<typeof billingCycleSchema>;

export const SUBSCRIPTION_STATUSES = ["active", "cancelled", "paused"] as const;
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

/**
 * Fixed category list — built from what's already in real use plus common
 * gaps, so a subscription's category is picked from a select, not typed
 * freehand. Values stay lowercase to match pre-existing data in the DB
 * (the `category` column itself is a plain `text` column, no migration
 * needed — only this input-validation schema is now an enum).
 */
export const SUBSCRIPTION_CATEGORIES = [
  "entertainment",
  "software",
  "utilities",
  "fitness",
  "finance",
  "food",
  "shopping",
  "education",
  "productivity",
  "other",
] as const;
export const subscriptionCategorySchema = z.enum(SUBSCRIPTION_CATEGORIES);
export type SubscriptionCategory = z.infer<typeof subscriptionCategorySchema>;

/**
 * Base fields shared by create/update. `customIntervalDays` is required
 * only when billingCycle === "custom" — enforced via superRefine below.
 */
const subscriptionBaseShape = {
  name: z.string().trim().min(1, "Name is required").max(200),
  price: z.coerce.number().positive("Price must be greater than 0"),
  currency: currencySchema,
  billingCycle: billingCycleSchema,
  customIntervalDays: z.coerce.number().int().positive().optional(),
  category: subscriptionCategorySchema,
  // Plain ISO "YYYY-MM-DD" string — matches the HTML date input's value and
  // the Drizzle `date` column's string mode, so no Date <-> string
  // conversion (and no OpenAPI JSON-schema-for-Date issues) is needed
  // anywhere along the stack.
  nextRenewalDate: z.iso.date(),
  status: subscriptionStatusSchema.default("active"),
  notes: z.string().trim().max(2000).optional(),
};

function withCustomIntervalRefinement<
  T extends z.ZodObject<z.ZodRawShape>,
>(schema: T) {
  return schema.superRefine((data, ctx) => {
    const record = data as { billingCycle?: unknown; customIntervalDays?: unknown };
    if (record.billingCycle === "custom" && !record.customIntervalDays) {
      ctx.addIssue({
        code: "custom",
        path: ["customIntervalDays"],
        message: "customIntervalDays is required when billingCycle is 'custom'",
      });
    }
  });
}

export const createSubscriptionSchema = withCustomIntervalRefinement(
  z.object(subscriptionBaseShape),
);
export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;

export const updateSubscriptionSchema = withCustomIntervalRefinement(
  z.object(subscriptionBaseShape).partial({
    name: true,
    price: true,
    currency: true,
    billingCycle: true,
    category: true,
    nextRenewalDate: true,
    status: true,
  }),
);
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

/**
 * Optional query filters for `GET /api/subscriptions`.
 */
export const listSubscriptionsQuerySchema = z.object({
  status: subscriptionStatusSchema.optional(),
  category: subscriptionCategorySchema.optional(),
});
export type ListSubscriptionsQuery = z.infer<typeof listSubscriptionsQuerySchema>;
