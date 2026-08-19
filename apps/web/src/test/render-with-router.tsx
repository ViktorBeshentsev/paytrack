import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createTestQueryClient } from "./query-client";

/**
 * Composes `MemoryRouter` + `QueryClientProvider` for page-level tests.
 * Any protected page renders inside `AppShell`, which itself renders
 * `<Link>`s (nav/profile/logo) and `BurgerMenu` — those throw without a
 * Router context, so every page test needs this rather than a bare
 * `withQueryClient()` render.
 *
 * `path` only matters when the page reads route params via `useParams()`
 * (e.g. `SubscriptionDetailPage`'s `:id`) — default `"/"` is fine for pages
 * that don't.
 */
export function renderWithRouter(
  ui: ReactNode,
  { initialEntries = ["/"], path = "/" }: { initialEntries?: string[]; path?: string } = {},
) {
  const queryClient = createTestQueryClient();
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <QueryClientProvider client={queryClient}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
