import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "paytrack-theme";

function getInitialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Reads/writes the explicit theme choice from `localStorage`, falling back to
 * the OS preference when nothing has been chosen yet, and keeps the `.dark`
 * class on `<html>` in sync so Tailwind's `dark:`/token-based styles apply.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }

  return { theme, toggleTheme };
}
