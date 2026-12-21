import { expect, test, type Page } from "@playwright/test";
import { checkScreen, email } from "./helpers";

const PASSWORD = "a-long-test-password";
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const next = (page: Page, name = "Continue") => page.getByRole("button", { name }).click();

async function signIn(page: Page, address: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("set up a new account, carry on later, then take the tour", async ({ page, browser }, info) => {
  const address = email();
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Nimali Perera");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(title(page, "Welcome, Nimali")).toBeVisible();
  await checkScreen(page, "onboarding-welcome", info.project.name);
  await page.goto("/accounts"); // no way around it
  await expect(page).toHaveURL(/\/onboarding/);

  await next(page, "Get started");
  await page.getByLabel("Name").fill("  ");
  await next(page);
  await expect(page.getByText("Error: Enter your name")).toBeVisible();
  await page.getByLabel("Name").fill("Nimali Perera");
  await next(page);

  await page.getByLabel("Budget month starts on day").fill("40");
  await next(page);
  await expect(page.getByText("Error: Use a day from 1 to 28")).toBeVisible();
  await page.getByLabel("Budget month starts on day").fill("25");
  await next(page);
  await expect(title(page, "Your accounts")).toBeVisible();
  await checkScreen(page, "onboarding-accounts", info.project.name);

  // Closing and reopening, and signing in elsewhere, both carry on from here.
  await page.reload();
  await expect(title(page, "Your accounts")).toBeVisible();
  const other = await browser.newContext();
  const second = await other.newPage();
  await signIn(second, address);
  await expect(title(second, "Your accounts")).toBeVisible();
  await other.close();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await signIn(page, address);
  await expect(title(page, "Your accounts")).toBeVisible();

  // A failed save says so and keeps what was typed.
  await page.getByLabel("Cash in hand balance").fill("lots");
  await next(page);
  await expect(page.getByText(/^Error: Enter an amount/)).toBeVisible();
  await page.getByLabel("Cash in hand balance").fill("5000");
  await page.route("**/onboarding", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await next(page);
  await expect(page.getByText("Error: that did not save.", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Cash in hand balance")).toHaveValue("5000");
  await page.unroute("**/onboarding");
  await next(page);

  await expect(title(page, "What you can do")).toBeVisible();
  await checkScreen(page, "onboarding-features", info.project.name);
  await next(page, "Back");
  await expect(page.getByText("Cash in hand", { exact: true })).toBeVisible();
  await next(page);
  await next(page);
  await checkScreen(page, "onboarding-done", info.project.name);
  await next(page, "Go to Dashboard");

  const tour = page.getByRole("dialog");
  await expect(tour.getByRole("heading", { name: "Your total" })).toBeFocused();
  await checkScreen(page, "tour", info.project.name);
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByRole("heading", { name: "Add money in or out" })).toBeVisible();
  await tour.getByRole("button", { name: "Back" }).click();
  while (await tour.getByRole("button", { name: "Next" }).isVisible()) await tour.getByRole("button", { name: "Next" }).click();
  const saved = page.waitForResponse((r) => r.request().method() === "POST");
  await tour.getByRole("button", { name: "Finish" }).click();
  await saved;
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  await expect(tour).toBeHidden();
  await page.goto("/onboarding");
  await expect(page).not.toHaveURL(/onboarding/);

  await page.goto("/settings");
  await page.getByRole("button", { name: "Take the tour" }).click();
  await expect(tour.getByRole("heading", { name: "Your total" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tour).toBeHidden();
});
