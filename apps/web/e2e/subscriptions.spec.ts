import { expect, test } from "@playwright/test";
import { isoDateInDays, makeTestUser, openBurgerMenu, registerViaUi } from "./helpers";

test.describe("subscriptions CRUD", () => {
  test("create, edit, pause, archive, and restore a subscription via the UI", async ({ page }) => {
    const user = makeTestUser("subs");
    const subName = `Netflix E2E ${Date.now()}`;

    await registerViaUi(page, user);

    await openBurgerMenu(page);
    await page.getByRole("link", { name: "Subscriptions", exact: true }).click();
    await expect(page).toHaveURL("/subscriptions");

    // Create
    await page.getByRole("link", { name: "New subscription" }).click();
    await expect(page).toHaveURL("/subscriptions/new");

    await page.locator("#name").fill(subName);
    await page.locator("#price").fill("15.99");
    await page.locator("#category").selectOption("entertainment");
    await page.locator("#nextRenewalDate").fill(isoDateInDays(10));
    await page.getByRole("button", { name: "Create" }).click();

    await expect(page).toHaveURL("/subscriptions");
    const row = page.locator("tr", { hasText: subName });
    await expect(row).toBeVisible();
    await expect(row).toContainText("$15.99");

    // Edit — change price
    await row.getByRole("link", { name: "Edit" }).click();
    await expect(page).toHaveURL(/\/subscriptions\/.+/);
    await page.locator("#price").fill("21.50");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page).toHaveURL("/subscriptions");
    const updatedRow = page.locator("tr", { hasText: subName });
    await expect(updatedRow).toContainText("$21.50");

    // Archiving is only allowed once a subscription is paused/cancelled, so
    // pause it first via Edit — the nextRenewalDate field disappears once a
    // non-renewing status is selected, matching the form's own rules.
    await updatedRow.getByRole("link", { name: "Edit" }).click();
    await page.locator("#status").selectOption("paused");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page).toHaveURL("/subscriptions");
    const pausedRow = page.locator("tr", { hasText: subName });
    await expect(pausedRow).toContainText("Paused");

    // Archive — immediate, no confirm dialog (reversible via Restore). The
    // row isn't removed, just relocated into the "Archived subscriptions"
    // table below, so there's still exactly one match, not zero.
    await pausedRow.getByRole("button", { name: "Archive" }).click();

    const archivedSection = page.getByRole("heading", { name: "Archived subscriptions" });
    await expect(archivedSection).toBeVisible();
    const archivedRow = page.locator("tr", { hasText: subName });
    await expect(archivedRow).toHaveCount(1);
    await expect(archivedRow).toContainText("Archived");

    // Restore — comes back paused, no next renewal date.
    await archivedRow.getByRole("button", { name: "Restore" }).click();
    const restoredRow = page.locator("tr", { hasText: subName });
    await expect(restoredRow).toContainText("Paused");
    await expect(restoredRow).toContainText("—");
  });
});
