import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

const HEADLINE = "All your money, one clear total.";

test("a visitor sees the landing page, a signed-in person sees Home", async ({ page }, info) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  await expect(page).toHaveTitle(/Ithuru · All your money/);
  const shift = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) total += (entry as PerformanceEntry & { value: number }).value;
        }).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => done(total), 1500);
      }),
  );
  expect(shift, "layout shift").toBeLessThan(0.02);
  await checkScreen(page, "landing", info.project.name);
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `overflow at ${width}`).toBeLessThanOrEqual(0);
    if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/landing-${width}.png`, fullPage: true });
  }

  await page.getByRole("link", { name: "Get started" }).first().click();
  await expect(page).toHaveURL(/\/sign-up/);

  await signUp(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
});

test("a made-up session cookie does not get past the landing page", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "ithuru_session", value: "not-a-token", url: baseURL! }]);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
});

test("auth pages show errors beside the field and can reveal the password", async ({ page }, info) => {
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Error: Enter your email address.")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeFocused();

  const password = page.getByLabel("Password", { exact: true });
  await expect(page.getByText("Error: Enter your password.")).toBeVisible();
  await password.fill("secret-words");
  await expect(page.getByText("Error: Enter your password.")).toBeHidden();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await checkScreen(page, "sign-in-errors", info.project.name);
  await password.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show password" })).toHaveCSS("outline-style", "solid");

  await page.goto("/forgot-password");
  await checkScreen(page, "forgot", info.project.name);
  await page.goto("/sign-up");
  await checkScreen(page, "sign-up", info.project.name);
  if (process.env.SHOTS_DIR) {
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.screenshot({ path: `${process.env.SHOTS_DIR}/sign-up-${width}.png`, fullPage: true });
    }
  }
  await page.getByRole("link", { name: "Ithuru" }).click();
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
});
