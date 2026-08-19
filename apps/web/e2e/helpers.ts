import type { APIRequestContext, Page } from "@playwright/test";

export const API_URL = process.env.E2E_API_URL ?? "http://localhost:3000";

/** Generates a unique-but-deterministic-within-a-run email so parallel/repeat test runs never collide. */
export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
}

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

export function makeTestUser(prefix: string): TestUser {
  return {
    name: `E2E ${prefix}`,
    email: uniqueEmail(prefix),
    password: "correct-horse-battery-staple",
  };
}

/** Registers a user through the UI (register page) and waits for the dashboard redirect. */
export async function registerViaUi(page: Page, user: TestUser): Promise<void> {
  await page.goto("/register");
  await page.getByPlaceholder("Name").fill(user.name);
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("/");
}

/** Registers a user directly against the Better Auth API (fast path for test setup). */
export async function registerViaApi(request: APIRequestContext, user: TestUser): Promise<void> {
  const response = await request.post(`${API_URL}/api/auth/sign-up/email`, {
    data: { name: user.name, email: user.email, password: user.password },
  });
  if (!response.ok()) {
    throw new Error(`Failed to register test user via API: ${response.status()} ${await response.text()}`);
  }
}

/** Opens the header's burger menu, which holds the Subscriptions/Settings nav links and Sign out. */
export async function openBurgerMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Menu" }).click();
}

export function isoDateInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
