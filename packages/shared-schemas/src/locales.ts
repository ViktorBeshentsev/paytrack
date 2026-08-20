import { z } from "zod";

/**
 * Supported UI locales for an MVP. Not exhaustive — extend as needed.
 */
export const LOCALES = ["en", "ru", "uk"] as const;

export type Locale = (typeof LOCALES)[number];

export const localeSchema = z
  .string()
  .refine((val): val is Locale => (LOCALES as readonly string[]).includes(val), {
    message: "Unsupported or invalid locale code",
  });
