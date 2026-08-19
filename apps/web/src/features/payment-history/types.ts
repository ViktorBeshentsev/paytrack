import type { Currency, PaymentStatus } from "@paytrack/shared-schemas";

/**
 * Shape returned by the API for a payment-history row. Mirrors the
 * `payment_history` table — kept here rather than imported from the API
 * since `apps/web` never imports from `apps/api` directly (only the shared
 * Zod schemas are shared). Records are immutable once created (see
 * `.claude/rules/domain.md`), hence no `updatedAt`.
 */
export interface PaymentRecord {
  id: string;
  subscriptionId: string;
  userId: string;
  amount: string;
  currency: Currency;
  paidOn: string;
  paymentStatus: PaymentStatus;
  notes: string | null;
  createdAt: string;
}
