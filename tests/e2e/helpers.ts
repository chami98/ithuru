import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const email = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@ithuru.test`;

export async function signUp(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Test person");
  await page.getByLabel("Email").fill(email());
  await page.getByLabel("Password", { exact: true }).fill("a-long-test-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("button", { name: "Continue" }).click(); // name
  await page.getByRole("button", { name: "Continue" }).click(); // money settings
  await page.getByRole("button", { name: "Skip for now" }).click(); // accounts
  await page.getByRole("button", { name: "Continue" }).click(); // features
  await page.getByRole("button", { name: "Go to Dashboard" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
}

/** Checks WCAG AA in both themes; saves screenshots when SHOTS_DIR is set. */
export async function checkScreen(page: Page, name: string, project: string) {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(page.locator("html")).toHaveClass(new RegExp(scheme));
    // Let color transitions finish, or contrast is measured half-way between themes.
    await page.evaluate(() =>
      Promise.race([Promise.allSettled(document.getAnimations().map((a) => a.finished)), new Promise((done) => setTimeout(done, 1000))]),
    );
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${scheme} ${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any.map((a) => a.message).join(" ")}`).join("; ")}`)).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);
    if (process.env.SHOTS_DIR) {
      await page.screenshot({ path: `${process.env.SHOTS_DIR}/${name}-${project}-${scheme}.png`, fullPage: true });
    }
  }
}
