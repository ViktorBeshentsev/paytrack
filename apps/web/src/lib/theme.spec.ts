import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "./theme";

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

describe("useTheme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to the stored theme when present, ignoring system preference", () => {
    localStorage.setItem("paytrack-theme", "dark");
    mockMatchMedia(false);

    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe("dark");
  });

  it("falls back to the system preference when nothing is stored", () => {
    mockMatchMedia(true);

    const { result: darkPreferred } = renderHook(() => useTheme());
    expect(darkPreferred.current.theme).toBe("dark");

    localStorage.clear();
    mockMatchMedia(false);

    const { result: lightPreferred } = renderHook(() => useTheme());
    expect(lightPreferred.current.theme).toBe("light");
  });

  it("toggleTheme flips the value and persists it to localStorage", () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe("light");

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("dark");
    expect(localStorage.getItem("paytrack-theme")).toBe("dark");

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("light");
    expect(localStorage.getItem("paytrack-theme")).toBe("light");
  });

  it("adds the .dark class to <html> for a dark theme and removes it for light", () => {
    localStorage.setItem("paytrack-theme", "dark");
    mockMatchMedia(false);

    const { result } = renderHook(() => useTheme());
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
