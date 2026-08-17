import { expect, test } from "@playwright/test";
import { API_URL, isoDateInDays, makeTestUser, registerViaUi } from "./helpers";

test.describe("dashboard", () => {
  test("summary and upcoming renewals reflect seeded subscriptions", async ({ page }) => {
    const user = makeTestUser("dash");
    await registerViaUi(page, user);

    // Seed via direct API calls (page.request shares the browser context's
    // session cookie, so these are authenticated as `user`) — faster and
    // more deterministic than driving the create form twice.
    const withinWindow = await page.request.post(`${API_URL}/api/subscriptions`, {
      data: {
        name: `Spotify E2E ${Date.now()}`,
        price: 10,
        currency: "USD",
        billingCycle: "monthly",
        category: "entertainment",
        nextRenewalDate: isoDateInDays(5),
        status: "active",
      },
    });
    expect(withinWindow.ok()).toBeTruthy();
    const withinWindowBody = await withinWindow.json();

    const outsideWindowName = `Yearly Thing E2E ${Date.now()}`;
    const outsideWindow = await page.request.post(`${API_URL}/api/subscriptions`, {
      data: {
        name: outsideWindowName,
        price: 20,
        currency: "USD",
        billingCycle: "monthly",
        category: "utilities",
        nextRenewalDate: isoDateInDays(90),
        status: "active",
      },
    });
    expect(outsideWindow.ok()).toBeTruthy();

    await page.goto("/");

    // Summary: 2 active subscriptions, $30/month total (both USD, user's
    // default base currency is USD, so no FX conversion is involved).
    const activeCount = page
      .locator("p", { hasText: "Active subscriptions" })
      .locator("xpath=following-sibling::p[1]");
    await expect(activeCount).toHaveText("2");
    await expect(page.getByText("$30.00")).toBeVisible();

    // Upcoming renewals (30-day window): only the one renewing in 5 days
    // should show up; the one renewing in 90 days must not.
    await expect(page.getByText(withinWindowBody.name)).toBeVisible();
    await expect(page.getByText(outsideWindowName)).toHaveCount(0);
  });
});
