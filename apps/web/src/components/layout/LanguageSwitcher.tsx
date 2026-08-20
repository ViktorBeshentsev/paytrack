import type { ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { LOCALES, type Locale } from "@paytrack/shared-schemas";
import { Select } from "@/components/ui/select";
import { useUpdateLanguage } from "@/features/settings/hooks/useUpdateLanguage";

// Each language is labeled in itself (not in the currently active UI
// language) — the standard convention for language pickers, so a user can
// find their language even if the current UI language isn't theirs.
const LANGUAGE_LABELS: Record<Locale, string> = {
  en: "English",
  ru: "Русский",
  uk: "Українська",
};

/**
 * Small language picker in the header, next to the theme toggle. Persists
 * the choice server-side via `useUpdateLanguage` (which also flips the
 * active i18next language immediately for instant feedback) rather than
 * only storing it client-side, so it round-trips across devices/sessions
 * the same way `baseCurrency` does.
 */
export function LanguageSwitcher() {
  // Sourced from the active i18next language, not the session — the
  // mutation below flips the language instantly via `i18n.changeLanguage()`
  // for responsiveness, but only invalidates the `["profile"]` query, not
  // the separate better-auth session cache `useSession()` reads from. Since
  // `useTranslation()` re-renders on every `changeLanguage()` call, this
  // stays in sync with what's actually displayed instead of lagging behind
  // a stale session until its next natural refetch.
  const { i18n } = useTranslation();
  const mutation = useUpdateLanguage();

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    mutation.mutate(event.target.value as Locale);
  }

  return (
    <Select
      value={i18n.language}
      onChange={handleChange}
      className="w-auto"
      aria-label="Language"
    >
      {LOCALES.map((locale) => (
        <option key={locale} value={locale}>
          {LANGUAGE_LABELS[locale]}
        </option>
      ))}
    </Select>
  );
}
