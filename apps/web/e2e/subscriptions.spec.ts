import { expect, test } from "@playwright/test";
import { isoDateInDays, makeTestUser, openBurgerMenu, registerViaUi } from "./helpers";

test.describe("subscriptions CRUD", () => {
  test("create, edit, and delete a subscription via the UI", async ({ page }) => {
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

    // Delete — confirm via the custom Yes/No modal (not a native dialog)
    await updatedRow.getByRole("button", { name: "Delete" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete" })
      .click();

    await expect(page.locator("tr", { hasText: subName })).toHaveCount(0);
  });
});
