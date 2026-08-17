import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateKnownServiceInput, KnownService } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";

export function useCreateKnownService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateKnownServiceInput) =>
      apiClient.post<KnownService>("/api/known-services", input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["known-services", "search"] });
    },
  });
}
