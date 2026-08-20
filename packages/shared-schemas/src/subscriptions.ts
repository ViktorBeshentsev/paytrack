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

export const SUBSCRIPTION_STATUSES = [
  "active",
  "cancelled",
  "paused",
  "trial",
  "archived",
] as const;
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

/**
 * Statuses a user can pick manually from the edit form's status field.
 * `archived` is deliberately excluded — it's only ever reached via the
 * dedicated Archive action (subscriptions list/detail pages), never a
 * manual dropdown choice, so it doesn't belong alongside active/trial/
 * paused/cancelled there.
 */
export const EDITABLE_SUBSCRIPTION_STATUSES = SUBSCRIPTION_STATUSES.filter(
  (status) => status !== "archived",
);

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
  customIntervalDays: z.coerce
    .number()
    .int()
    .positive("customIntervalDays must be greater than 0")
    .optional(),
  category: subscriptionCategorySchema,
  // Plain ISO "YYYY-MM-DD" string — matches the HTML date input's value and
  // the Drizzle `date` column's string mode, so no Date <-> string
  // conversion (and no OpenAPI JSON-schema-for-Date issues) is needed
  // anywhere along the stack. Nullable: only active/trial subscriptions have
  // one — see the refinement below.
  nextRenewalDate: z.iso.date().nullable(),
  // No `.default("active")` here: Zod's `.partial()` (used below for
  // `updateSubscriptionSchema`) wraps a field in `.optional()` but does NOT
  // suppress an inner `.default()` — an update payload that simply omits
  // `status` would otherwise get `status: "active"` silently injected by
  // Zod, clobbering a trial/paused/cancelled subscription on any unrelated
  // partial edit (e.g. a plain rename). The default is applied only for
  // `createSubscriptionSchema` below, where every request is a full object
  // and "status omitted" should in fact mean "active".
  status: subscriptionStatusSchema,
  // Plain ISO "YYYY-MM-DD" string, same shape/rationale as `nextRenewalDate`
  // above. Nullable (not just optional) so an update payload can explicitly
  // clear it when transitioning a subscription out of "trial" — see the
  // trial-related rule below.
  trialEndDate: z.iso.date().nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
};

/** "YYYY-MM-DD" for the current instant, in UTC. ISO date strings of this
 * shape sort lexicographically the same as chronologically, so plain string
 * comparison is enough — no need to parse into a `Date`.
 */
function todayUtcIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function withSubscriptionRefinements<
  T extends z.ZodObject<z.ZodRawShape>,
>(schema: T) {
  return schema.superRefine((data, ctx) => {
    const record = data as {
      billingCycle?: unknown;
      customIntervalDays?: unknown;
      status?: unknown;
      trialEndDate?: unknown;
      nextRenewalDate?: unknown;
    };

    if (record.billingCycle === "custom" && !record.customIntervalDays) {
      ctx.addIssue({
        code: "custom",
        path: ["customIntervalDays"],
        message: "customIntervalDays is required when billingCycle is 'custom'",
      });
    }

    const trialEndDate = record.trialEndDate;
    const hasTrialEndDate = trialEndDate !== undefined && trialEndDate !== null;

    if (record.status === "trial" && !hasTrialEndDate) {
      ctx.addIssue({
        code: "custom",
        path: ["trialEndDate"],
        message: "trialEndDate is required when status is 'trial'",
      });
    }

    // Only enforced when `status` is actually present in the payload — on a
    // partial update that doesn't touch `status`, we can't tell from the
    // payload alone whether the persisted status is "trial" or not; that
    // case is re-checked against the DB row in SubscriptionsService.update().
    if (record.status !== undefined && record.status !== "trial" && hasTrialEndDate) {
      ctx.addIssue({
        code: "custom",
        path: ["trialEndDate"],
        message: "trialEndDate must not be set unless status is 'trial'",
      });
    }

    if (hasTrialEndDate && typeof trialEndDate === "string" && trialEndDate < todayUtcIsoDate()) {
      ctx.addIssue({
        code: "custom",
        path: ["trialEndDate"],
        message: "trialEndDate must not be before today",
      });
    }

    // A trial's `nextRenewalDate` represents the first real charge once the
    // trial converts, so it can never fall before the trial actually ends.
    // NOTE: this only enforces that ordering, not exact equality — despite
    // "nextRenewalDate === trialEndDate while trial" being a tempting
    // invariant to assume, neither `SubscriptionForm.tsx` (both fields are
    // independently editable inputs) nor `SubscriptionsService` actually
    // keep the two fields in sync today; the reminder-generation job also
    // reads `trialEndDate` (not `nextRenewalDate`) while status is "trial"
    // and only computes a fresh `nextRenewalDate` once it converts the trial
    // to "active". So equality isn't a real invariant anywhere in the
    // codebase — only "not before" is checked here, matching actual
    // behavior rather than an assumed-but-unenforced stronger rule.
    if (
      record.status === "trial" &&
      hasTrialEndDate &&
      typeof trialEndDate === "string" &&
      typeof record.nextRenewalDate === "string" &&
      record.nextRenewalDate < trialEndDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["nextRenewalDate"],
        message: "nextRenewalDate must not be before trialEndDate while status is 'trial'",
      });
    }

    // Only active/trial subscriptions are ever actually renewing — a
    // paused/cancelled/archived subscription has no next renewal date.
    // Only enforced when `status` is actually present in the payload (same
    // reasoning as the trialEndDate checks above): a partial update that
    // doesn't touch `status` can't be judged from the payload alone, so
    // that case is re-checked against the DB row in
    // `SubscriptionsService.update()` instead.
    const nextRenewalDate = record.nextRenewalDate;
    const hasNextRenewalDate = nextRenewalDate !== undefined && nextRenewalDate !== null;
    const isRenewingStatus = record.status === "active" || record.status === "trial";

    if (record.status !== undefined && isRenewingStatus && !hasNextRenewalDate) {
      ctx.addIssue({
        code: "custom",
        path: ["nextRenewalDate"],
        message: "nextRenewalDate is required when status is 'active' or 'trial'",
      });
    }

    if (record.status !== undefined && !isRenewingStatus && hasNextRenewalDate) {
      ctx.addIssue({
        code: "custom",
        path: ["nextRenewalDate"],
        message: "nextRenewalDate must not be set unless status is 'active' or 'trial'",
      });
    }
  });
}

export const createSubscriptionSchema = withSubscriptionRefinements(
  z.object(subscriptionBaseShape).extend({
    status: subscriptionStatusSchema.default("active"),
  }),
);
export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;

export const updateSubscriptionSchema = withSubscriptionRefinements(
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
