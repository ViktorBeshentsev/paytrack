# Subscription Domain Rules

## Money

- Never represent money using floating point values.
- Store amounts as fixed-precision `numeric` (e.g. `numeric(12,2)`) — this is what `apps/api/src/db/schema/subscriptions.schema.ts` already does; don't switch to integer minor units without an explicit decision to migrate.
- Always store currency together with the amount.
- Never silently convert currencies — conversion must go through `FxRatesService.convert()`, and the source/target currencies must be explicit at the call site.

## Dates

- Store timestamps in UTC.
- User-facing dates must be presented in the user's timezone where that distinction matters.
- Billing calculations must explicitly account for timezone — don't assume server timezone equals user timezone.
- Calendar-based recurrence must use calendar arithmetic (see `apps/api/src/notifications/renewal-date.util.ts`'s `advanceByBillingCycle`), never a fixed-milliseconds approximation for monthly/quarterly/yearly cycles.
- Month-end dates require explicit, verified handling (e.g. Jan 31 → Feb) — don't assume JS `Date` arithmetic does the right thing without checking.

## Billing

- Billing periods must be represented explicitly as a domain type (see the `billingCycle` enum in `packages/shared-schemas`), not inferred from a number of days.
- Do not calculate monthly billing using a fixed number of milliseconds.
- The `status` enum is `active`/`trial`/`paused`/`cancelled`/`archived`. `trial` is its own state (not overloaded onto `active`/`paused`); a trial subscription cannot be paused (`assertValidStatusTransition` in `apps/api/src/subscriptions/subscriptions.service.ts`).
- Archiving is only allowed from `paused`/`cancelled` — `active`/`trial` subscriptions must be paused or cancelled first, so the intent to stop billing is explicit rather than masked by the Archive action. This is enforced in the same `assertValidStatusTransition` function.
- **Not yet built, forward-looking**: there is no separate payment-history table today — if one is added, cancellation/pause must never delete or mutate historical payment records; historical rows must remain immutable.
- Recurring calculations must be deterministic and testable — see `renewal-date.util.spec.ts` as the pattern to extend.

## Data integrity

- Subscription (and notification) ownership must always be verified against `@CurrentUser()` — a user must never be able to access another user's data. Cross-tenant access returns 404, not 403 (see `rules/security.md`).
- Historical financial records, once they exist, must remain immutable — no in-place mutation of a past charge/payment.
- Derived financial values (dashboard totals, monthly-equivalent spend) are calculated from source data (`subscriptions`, `fx_rates`) on read, not cached as a separate mutable copy that can drift.
