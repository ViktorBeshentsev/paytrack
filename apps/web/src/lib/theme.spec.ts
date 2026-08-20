import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function mockMatchMedia(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

// theme.ts reads localStorage/matchMedia once into module-level singleton
// state at import time (so every useTheme() caller observes the same value
// and re-renders together — see that file's own comment on why). Each test
// here needs a genuinely fresh module instance to exercise a different
// starting localStorage/matchMedia state, which mirrors how a real page
// load also evaluates the module exactly once.
async function importFreshTheme() {
  vi.resetModules();
  return import("./theme");
}

describe("useTheme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to the stored theme when present, ignoring system preference", async () => {
    localStorage.setItem("paytrack-theme", "dark");
    mockMatchMedia(false);
    const { useTheme } = await importFreshTheme();

    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe("dark");
  });

  it("falls back to the system preference when nothing is stored", async () => {
    mockMatchMedia(true);
    const { useTheme: useThemeDarkPreferred } = await importFreshTheme();
    const { result: darkPreferred } = renderHook(() => useThemeDarkPreferred());
    expect(darkPreferred.current.theme).toBe("dark");

    localStorage.clear();
    mockMatchMedia(false);
    const { useTheme: useThemeLightPreferred } = await importFreshTheme();
    const { result: lightPreferred } = renderHook(() => useThemeLightPreferred());
    expect(lightPreferred.current.theme).toBe("light");
  });

  it("toggleTheme flips the value and persists it to localStorage", async () => {
    mockMatchMedia(false);
    const { useTheme } = await importFreshTheme();
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe("light");

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("dark");
    expect(localStorage.getItem("paytrack-theme")).toBe("dark");

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("light");
    expect(localStorage.getItem("paytrack-theme")).toBe("light");
  });

  it("adds the .dark class to <html> for a dark theme and removes it for light", async () => {
    localStorage.setItem("paytrack-theme", "dark");
    mockMatchMedia(false);
    const { useTheme } = await importFreshTheme();

    const { result } = renderHook(() => useTheme());
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("propagates a toggle from one component to every other mounted useTheme() caller", async () => {
    // Regression test: before this hook was backed by useSyncExternalStore,
    // each call site held its own private useState snapshot frozen at mount
    // time — toggling from one component (e.g. the header) never reached an
    // already-mounted sibling (e.g. a dashboard chart), which stayed stale
    // until a full page reload.
    mockMatchMedia(false);
    const { useTheme } = await importFreshTheme();

    const first = renderHook(() => useTheme());
    const second = renderHook(() => useTheme());

    expect(first.result.current.theme).toBe("light");
    expect(second.result.current.theme).toBe("light");

    act(() => first.result.current.toggleTheme());

    expect(first.result.current.theme).toBe("dark");
    expect(second.result.current.theme).toBe("dark");
  });
});
