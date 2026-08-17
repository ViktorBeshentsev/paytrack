import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * A fresh, retry-disabled QueryClient per test plus the provider wrapper
 * `renderHook`/`render` expect — retries default to 1 in the app's real
 * `queryClient` (see `src/lib/query-client.ts`), which would make
 * error-path tests slow/flaky by retrying before settling.
 */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function withQueryClient(queryClient: QueryClient = createTestQueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}
