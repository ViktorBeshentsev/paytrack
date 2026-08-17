import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { UserProfile } from "../types";

export function useProfile() {
  return useQuery({
    queryKey: ["profile"] as const,
    queryFn: () => apiClient.get<UserProfile>("/api/users/me"),
  });
}
