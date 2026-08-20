import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "paytrack-theme";

function getInitialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

// Module-level singleton, not per-component state: every `useTheme()` call
// site (AppShell's toggle button, each dashboard chart, ...) must observe
// the same value and re-render together when it changes. Plain useState
// here previously gave each call site its own private snapshot frozen at
// mount time — toggling from the header updated AppShell's own state (and
// its Sun/Moon icon) but never reached already-mounted charts elsewhere in
// the tree, which only picked up the change after a full reload re-mounted
// everything. useSyncExternalStore is what actually keeps every instance in
// sync without introducing a Context provider.
let currentTheme: Theme = getInitialTheme();
const listeners = new Set<() => void>();

// Applied once at module load (before first paint) rather than in a
// per-instance useEffect — also incidentally avoids a flash of the wrong
// theme while the first component mounts.
applyTheme(currentTheme);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Theme {
  return currentTheme;
}

export function toggleTheme() {
  currentTheme = currentTheme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_KEY, currentTheme);
  applyTheme(currentTheme);
  for (const listener of listeners) listener();
}

/**
 * Reads the current theme (persisted in `localStorage`, falling back to the
 * OS preference when nothing has been chosen yet) and keeps the `.dark`
 * class on `<html>` in sync so Tailwind's `dark:`/token-based styles apply.
 * Reactive across every call site — see the module-level store above.
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot);
  return { theme, toggleTheme };
}
