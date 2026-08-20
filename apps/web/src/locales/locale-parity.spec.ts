import { describe, expect, it } from "vitest";
import en from "./en/common.json";
import ruCommon from "./ru/common.json";
import ukCommon from "./uk/common.json";
import enAuth from "./en/auth.json";
import ruAuth from "./ru/auth.json";
import ukAuth from "./uk/auth.json";
import enChangelog from "./en/changelog.json";
import ruChangelog from "./ru/changelog.json";
import ukChangelog from "./uk/changelog.json";
import enDashboard from "./en/dashboard.json";
import ruDashboard from "./ru/dashboard.json";
import ukDashboard from "./uk/dashboard.json";
import enNotifications from "./en/notifications.json";
import ruNotifications from "./ru/notifications.json";
import ukNotifications from "./uk/notifications.json";
import enPaymentHistory from "./en/paymentHistory.json";
import ruPaymentHistory from "./ru/paymentHistory.json";
import ukPaymentHistory from "./uk/paymentHistory.json";
import enProfile from "./en/profile.json";
import ruProfile from "./ru/profile.json";
import ukProfile from "./uk/profile.json";
import enSettings from "./en/settings.json";
import ruSettings from "./ru/settings.json";
import ukSettings from "./uk/settings.json";
import enSubscriptions from "./en/subscriptions.json";
import ruSubscriptions from "./ru/subscriptions.json";
import ukSubscriptions from "./uk/subscriptions.json";
import enValidation from "./en/validation.json";
import ruValidation from "./ru/validation.json";
import ukValidation from "./uk/validation.json";

type JsonValue = string | number | boolean | null | { [key: string]: JsonValue };

/**
 * Flattens a (possibly nested) translation object into a sorted list of
 * dot-joined leaf key paths, e.g. { status: { paid: "..." } } -> ["status.paid"].
 */
function leafKeyPaths(value: JsonValue, prefix = ""): string[] {
  if (value === null || typeof value !== "object") {
    return [prefix];
  }
  return Object.entries(value)
    .flatMap(([key, child]) => leafKeyPaths(child, prefix ? `${prefix}.${key}` : key))
    .sort();
}

const NAMESPACES: Record<string, { en: JsonValue; ru: JsonValue; uk: JsonValue }> = {
  common: { en, ru: ruCommon, uk: ukCommon },
  auth: { en: enAuth, ru: ruAuth, uk: ukAuth },
  changelog: { en: enChangelog, ru: ruChangelog, uk: ukChangelog },
  dashboard: { en: enDashboard, ru: ruDashboard, uk: ukDashboard },
  notifications: { en: enNotifications, ru: ruNotifications, uk: ukNotifications },
  paymentHistory: { en: enPaymentHistory, ru: ruPaymentHistory, uk: ukPaymentHistory },
  profile: { en: enProfile, ru: ruProfile, uk: ukProfile },
  settings: { en: enSettings, ru: ruSettings, uk: ukSettings },
  subscriptions: { en: enSubscriptions, ru: ruSubscriptions, uk: ukSubscriptions },
  validation: { en: enValidation, ru: ruValidation, uk: ukValidation },
};

/**
 * Prevents a silent English fallback: if a translator adds a key to `en`
 * without also adding it to `ru`/`uk` (or vice versa), i18next would just
 * render the English string in a Russian/Ukrainian UI with no warning
 * anywhere else in the test suite.
 */
describe("locale key parity", () => {
  for (const [namespace, locales] of Object.entries(NAMESPACES)) {
    it(`${namespace}: en/ru/uk have identical key sets`, () => {
      const enKeys = leafKeyPaths(locales.en);
      const ruKeys = leafKeyPaths(locales.ru);
      const ukKeys = leafKeyPaths(locales.uk);

      expect(ruKeys).toEqual(enKeys);
      expect(ukKeys).toEqual(enKeys);
    });
  }
});
