import { useQuery } from "@tanstack/react-query";
import type { KnownService } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";

export function knownServicesSearchQueryKey(q: string) {
  return ["known-services", "search", q] as const;
}

export function useSearchKnownServices(q: string) {
  return useQuery({
    queryKey: knownServicesSearchQueryKey(q),
    queryFn: () => apiClient.get<KnownService[]>("/api/known-services", { q }),
    enabled: q.length > 0,
  });
}
