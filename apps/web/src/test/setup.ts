import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
// Initializes the global i18next instance (see `src/lib/i18n.ts`) so
// `useTranslation()`/`t()` resolve real strings during tests instead of
// warning about a missing instance. `en` is i18next's `fallbackLng`, and
// jsdom's default `navigator.language` is also `en-US`, so no test language
// override is needed here.
import "@/lib/i18n";

// @testing-library/react's auto-cleanup only self-registers when it detects
// global test hooks (e.g. `globals: true`); this project's vitest config
// keeps explicit imports instead, so register cleanup here to unmount each
// test's render between tests (otherwise queries like `getByRole` can match
// elements left over from a previous test in the same file).
afterEach(() => {
  cleanup();
});

// jsdom has no built-in ResizeObserver, but Recharts' `ResponsiveContainer`
// calls `new ResizeObserver()` unconditionally on mount — any chart test
// that renders real data would throw without this minimal no-op stub.
class ResizeObserverStub {
  observe() {
    // no-op
  }

  unobserve() {
    // no-op
  }

  disconnect() {
    // no-op
  }
}

global.ResizeObserver = ResizeObserverStub;

// jsdom also has no `window.matchMedia` implementation, but `useTheme()`
// (used by `AppShell` and every chart) calls it unconditionally as the
// fallback for when no theme is stored yet. Default to "no system dark-mode
// preference"; tests asserting theme-driven behavior can still override this
// per-test with their own `vi.stubGlobal("matchMedia", ...)`.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
}
