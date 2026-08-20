import { afterEach, describe, expect, it } from "vitest";
import i18n from "@/lib/i18n";
import { formatCurrency, formatDate } from "./format";

describe("formatCurrency", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("formats a value in the given currency using the active i18next language", () => {
    expect(formatCurrency(12.5, "USD")).toBe("$12.50");
  });

  it("follows the active i18next language rather than a fixed locale", async () => {
    await i18n.changeLanguage("ru");

    // Russian grouping/decimal separators differ from English (space vs
    // comma, comma vs period), and the symbol is placed after the amount.
    expect(formatCurrency(1234.5, "USD")).toBe("1 234,50 $");
  });
});

describe("formatDate", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("formats an ISO date string", () => {
    expect(formatDate("2026-03-15")).toBe("Mar 15, 2026");
  });

  it("formats a Date instance the same way as an equivalent ISO string", () => {
    expect(formatDate(new Date("2026-03-15T00:00:00"))).toBe(formatDate("2026-03-15"));
  });

  it("follows the active i18next language rather than a fixed locale", async () => {
    await i18n.changeLanguage("uk");

    expect(formatDate("2026-03-15")).not.toBe("Mar 15, 2026");
  });
});
