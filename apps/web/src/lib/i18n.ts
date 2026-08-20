import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { LOCALES } from "@paytrack/shared-schemas";
import commonEn from "@/locales/en/common.json";
import commonRu from "@/locales/ru/common.json";
import commonUk from "@/locales/uk/common.json";
import validationEn from "@/locales/en/validation.json";
import validationRu from "@/locales/ru/validation.json";
import validationUk from "@/locales/uk/validation.json";
import authEn from "@/locales/en/auth.json";
import authRu from "@/locales/ru/auth.json";
import authUk from "@/locales/uk/auth.json";
import subscriptionsEn from "@/locales/en/subscriptions.json";
import subscriptionsRu from "@/locales/ru/subscriptions.json";
import subscriptionsUk from "@/locales/uk/subscriptions.json";
import dashboardEn from "@/locales/en/dashboard.json";
import dashboardRu from "@/locales/ru/dashboard.json";
import dashboardUk from "@/locales/uk/dashboard.json";
import settingsEn from "@/locales/en/settings.json";
import settingsRu from "@/locales/ru/settings.json";
import settingsUk from "@/locales/uk/settings.json";
import profileEn from "@/locales/en/profile.json";
import profileRu from "@/locales/ru/profile.json";
import profileUk from "@/locales/uk/profile.json";
import paymentHistoryEn from "@/locales/en/paymentHistory.json";
import paymentHistoryRu from "@/locales/ru/paymentHistory.json";
import paymentHistoryUk from "@/locales/uk/paymentHistory.json";
import notificationsEn from "@/locales/en/notifications.json";
import notificationsRu from "@/locales/ru/notifications.json";
import notificationsUk from "@/locales/uk/notifications.json";
import changelogEn from "@/locales/en/changelog.json";
import changelogRu from "@/locales/ru/changelog.json";
import changelogUk from "@/locales/uk/changelog.json";

/**
 * Namespaces are split one JSON file per feature per locale (starting with
 * just `common` here) rather than one flat translation file per locale —
 * keeps each feature's strings colocated and lets future namespaces
 * (`auth`, `subscriptions`, `dashboard`, ...) be added independently without
 * one giant file. Calling convention: `useTranslation("common")` then
 * `t("save")` — namespace passed to the hook, not prefixed onto the key.
 */
export const defaultNS = "common";

export const resources = {
  en: {
    common: commonEn,
    validation: validationEn,
    auth: authEn,
    subscriptions: subscriptionsEn,
    dashboard: dashboardEn,
    settings: settingsEn,
    profile: profileEn,
    paymentHistory: paymentHistoryEn,
    notifications: notificationsEn,
    changelog: changelogEn,
  },
  ru: {
    common: commonRu,
    validation: validationRu,
    auth: authRu,
    subscriptions: subscriptionsRu,
    dashboard: dashboardRu,
    settings: settingsRu,
    profile: profileRu,
    paymentHistory: paymentHistoryRu,
    notifications: notificationsRu,
    changelog: changelogRu,
  },
  uk: {
    common: commonUk,
    validation: validationUk,
    auth: authUk,
    subscriptions: subscriptionsUk,
    dashboard: dashboardUk,
    settings: settingsUk,
    profile: profileUk,
    paymentHistory: paymentHistoryUk,
    notifications: notificationsUk,
    changelog: changelogUk,
  },
} as const;

// Only `en` is exhaustive here — safe to use as the sole source for each
// namespace's key union since every locale must ship the same key set.
// Each namespace's JSON starts as `{}` and is populated in place as its
// feature area is localized — the type below reflects whatever keys
// currently exist in each file, so it self-updates as they're filled in.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: {
      common: typeof commonEn;
      validation: typeof validationEn;
      auth: typeof authEn;
      subscriptions: typeof subscriptionsEn;
      dashboard: typeof dashboardEn;
      settings: typeof settingsEn;
      profile: typeof profileEn;
      paymentHistory: typeof paymentHistoryEn;
      notifications: typeof notificationsEn;
      changelog: typeof changelogEn;
    };
  }
}

void i18next
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    // Browser-language auto-detection (via LanguageDetector) picks the
    // initial guess before any session is loaded; `App.tsx` overrides it
    // with the authenticated user's saved `language` once a session
    // becomes available.
    fallbackLng: "en",
    supportedLngs: LOCALES,
    defaultNS,
    ns: [
      "common",
      "validation",
      "auth",
      "subscriptions",
      "dashboard",
      "settings",
      "profile",
      "paymentHistory",
      "notifications",
      "changelog",
    ],
    interpolation: {
      // React already escapes values when rendering, so double-escaping
      // here would break intentional HTML-safe interpolation later.
      escapeValue: false,
    },
    react: {
      // react-i18next defaults this to true, which suspends any component
      // calling useTranslation() until init() resolves. init() is async even
      // with these fully synchronous, statically-imported JSON resources —
      // there's always at least one tick where isInitialized is false — and
      // this app has no <Suspense> boundary anywhere to catch that. Without
      // this flag, a component can suspend unguarded during that window
      // (worse on slower devices/CI) with nothing to show a fallback —
      // found while investigating a mobile E2E flake (which turned out to
      // have a different root cause, a header layout overflow, but this is
      // still a real, separately-worth-fixing gap in the original setup).
      // useTranslation() already re-renders once ready regardless of this
      // setting, so disabling Suspense only removes the unguarded-suspend
      // risk, not any steady-state behavior.
      useSuspense: false,
    },
  });

export default i18next;
