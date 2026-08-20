import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Locale } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import i18n from "@/lib/i18n";

export function useUpdateLanguage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (language: Locale) =>
      apiClient.patch<{ id: string; language: string }>("/api/users/me", { language }),
    onSuccess: (_data, language) => {
      // Switch the active UI language immediately rather than waiting on a
      // session refetch — the user expects instant feedback when changing
      // this setting.
      void i18n.changeLanguage(language);
      // `language` lives on `UserProfile` (read by `useProfile`), not on any
      // dashboard total — unlike `baseCurrency`/`monthlyBudget`, it doesn't
      // affect dashboard calculations, so only the profile cache needs
      // invalidating.
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
