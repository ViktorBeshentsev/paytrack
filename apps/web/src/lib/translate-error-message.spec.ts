import { afterEach, describe, expect, it } from "vitest";
import i18n from "@/lib/i18n";
import { translateErrorMessage } from "./translate-error-message";

describe("translateErrorMessage", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("returns undefined/falsy input unchanged", () => {
    expect(translateErrorMessage(undefined, i18n.getFixedT("en", "validation"))).toBeUndefined();
  });

  it("translates a known fixed-string backend message", () => {
    expect(
      translateErrorMessage(
        "A trial subscription cannot be paused",
        i18n.getFixedT("en", "validation"),
      ),
    ).toBe("A trial subscription cannot be paused.");
  });

  it("falls back to the raw message for an unrecognized string", () => {
    expect(
      translateErrorMessage("Some brand-new backend error", i18n.getFixedT("en", "validation")),
    ).toBe("Some brand-new backend error");
  });

  describe("the duplicate-active-subscription message (the one dynamic/interpolated case)", () => {
    it("extracts the subscription name and interpolates it into the translated message", () => {
      const result = translateErrorMessage(
        'An active or trial subscription named "GitHub Copilot" already exists',
        i18n.getFixedT("en", "validation"),
      );

      expect(result).toContain("GitHub Copilot");
      expect(result).not.toContain("An active or trial subscription named");
    });

    it("follows the active i18next language rather than always English", () => {
      const result = translateErrorMessage(
        'An active or trial subscription named "Netflix" already exists',
        i18n.getFixedT("ru", "validation"),
      );

      expect(result).toContain("Netflix");
      expect(result).not.toContain("already exists");
    });
  });
});
