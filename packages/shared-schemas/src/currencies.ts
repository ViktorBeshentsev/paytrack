import { z } from "zod";

/**
 * A pragmatic list of common ISO 4217 currency codes for an MVP.
 * Not exhaustive — extend as needed.
 */
export const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "JPY",
  "CHF",
  "CNY",
  "INR",
  "NZD",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "HUF",
  "BRL",
  "MXN",
  "ZAR",
  "SGD",
  "UAH",
] as const;

export type Currency = (typeof CURRENCIES)[number];

export const currencySchema = z
  .string()
  .length(3)
  .toUpperCase()
  .refine((val): val is Currency => (CURRENCIES as readonly string[]).includes(val), {
    message: "Unsupported or invalid ISO 4217 currency code",
  });
