import type { TFunction } from "i18next";
import type validationEn from "@/locales/en/validation.json";

type ValidationKey = keyof typeof validationEn;

/**
 * Maps the finite, known set of English error strings that can reach the UI
 * verbatim — custom Zod refinement messages from `@paytrack/shared-schemas`
 * (shared with the backend, so not locale-aware there by design) and common
 * better-auth client error messages — to a `validation`-namespace i18n key.
 *
 * Anything not in this map (an unrecognized better-auth error, a future
 * schema message that hasn't been added here yet) falls back to the raw
 * English message rather than throwing or showing nothing, so a missed
 * mapping degrades gracefully instead of breaking the form.
 */
const KNOWN_MESSAGES: Record<string, ValidationKey> = {
  "paidOn must not be in the future": "paidOnNotInFuture",
  "customIntervalDays is required when billingCycle is 'custom'": "customIntervalDaysRequired",
  "trialEndDate is required when status is 'trial'": "trialEndDateRequiredForTrial",
  "trialEndDate must not be set unless status is 'trial'": "trialEndDateOnlyForTrial",
  "trialEndDate must not be before today": "trialEndDateNotBeforeToday",
  "nextRenewalDate must not be before trialEndDate while status is 'trial'":
    "nextRenewalNotBeforeTrialEnd",
  "customIntervalDays must be greater than 0": "customIntervalDaysMustBePositive",
  "Name is required": "nameRequired",
  "Price must be greater than 0": "priceMustBePositive",
  "Amount must be greater than 0": "amountMustBePositive",
  "monthlyBudget must be greater than 0": "monthlyBudgetMustBePositive",
  "Unsupported or invalid ISO 4217 currency code": "unsupportedCurrency",
  "Unsupported or invalid locale code": "unsupportedLocale",
  "At least one of baseCurrency, image, monthlyBudget or language must be provided":
    "profileUpdateRequiresAField",
  "Invalid email or password": "invalidEmailOrPassword",
  "User already exists": "userAlreadyExists",
  "Invalid email": "invalidEmail",
  "Password too short": "passwordTooShort",
  "Failed to sign in": "genericSignInFailed",
  "Failed to register": "genericRegisterFailed",
  "A trial subscription cannot be paused": "trialCannotBePaused",
  "Only paused or cancelled subscriptions can be archived": "onlyPausedOrCancelledCanBeArchived",
};

/**
 * The one backend error message that isn't a fixed string — it interpolates
 * the conflicting subscription's name (`SubscriptionsService.
 * assertNoDuplicateActiveSubscription`). Matched by pattern (rather than
 * exact string, like everything else here) so the name can still be
 * extracted and re-interpolated into the translated message.
 */
const DUPLICATE_ACTIVE_SUBSCRIPTION_PATTERN =
  /^An active or trial subscription named "(.+)" already exists$/;

export function translateErrorMessage(
  message: string | undefined,
  t: TFunction<"validation">,
): string | undefined {
  if (!message) return message;

  const duplicateMatch = message.match(DUPLICATE_ACTIVE_SUBSCRIPTION_PATTERN);
  if (duplicateMatch) {
    return t("duplicateActiveSubscription", { name: duplicateMatch[1] });
  }

  const key = KNOWN_MESSAGES[message];
  return key ? t(key) : message;
}
