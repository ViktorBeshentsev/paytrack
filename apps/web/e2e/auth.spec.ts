import { expect, test } from "@playwright/test";
import { makeTestUser, openBurgerMenu, registerViaUi } from "./helpers";

test.describe("auth", () => {
  test("register, sign out, sign back in, session persists across reload", async ({ page }) => {
    const user = makeTestUser("auth");

    await registerViaUi(page, user);
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Paytrack" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /welcome/i })).toBeVisible();

    await openBurgerMenu(page);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await page.getByPlaceholder("Email").fill(user.email);
    await page.getByPlaceholder("Password").fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: /welcome/i })).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: /welcome/i })).toBeVisible();
  });

  test("unauthenticated visitor is redirected to login", async ({ page }) => {
    await page.goto("/subscriptions");
    await expect(page).toHaveURL("/login");
  });
});
