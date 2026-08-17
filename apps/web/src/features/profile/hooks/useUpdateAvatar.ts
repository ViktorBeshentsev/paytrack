import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import type { UserProfile } from "../types";

/** `image` is a base64 data URI, or `null` to remove the avatar. */
export function useUpdateAvatar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (image: string | null) =>
      apiClient.patch<UserProfile>("/api/users/me", { image }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      // The header's round avatar reads from `useSession()`, which is backed
      // by better-auth's own reactive session atom — separate from TanStack
      // Query's cache. `authClient.getSession()` alone does NOT write into
      // that atom (confirmed by reading better-auth's session-atom.mjs), so
      // it silently fails to update the UI without a reload. Flipping
      // `$sessionSignal` via the client's `$store` is the actual documented
      // mechanism for triggering a live re-fetch of the shared session atom.
      authClient.$store.notify("$sessionSignal");
    },
  });
}
