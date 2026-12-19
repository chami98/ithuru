import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

test("balance, reports and month review", async ({ page }, info) => {
  const project = info.project.name;
  await signUp(page);
  await page.goto("/accounts/new");
  await page.getByLabel("Name", { exact: true }).fill("Everyday bank");
  await page.getByLabel("Balance now").fill("100000");
  await page.getByLabel("Short names").fill("bank");
  await page.getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("heading", { name: "Everyday bank" })).toBeVisible();

  await page.goto("/bills/new");
  await page.getByLabel("Name", { exact: true }).fill("Internet");
  await page.getByLabel("Amount", { exact: true }).fill("4990");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Coming up" })).toBeVisible();

  await page.goto("/");
  await page.locator("body").press("n");
  const field = page.getByLabel("Amount, what it was for, and account");
  await field.fill("1200 lunch bank");
  await field.press("Enter");

  // 100,000 − 1,200 spent; the bill is not paid yet, so it is still in the account.
  await expect(page.locator("#balance-title + p:visible")).toHaveText("Rs 98,800.00");
  await checkScreen(page, "home", project);

  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Cash flow" })).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
  await checkScreen(page, "reports", project);
  await page.getByRole("link", { name: /^Food/ }).first().click();
  await expect(page).toHaveURL(/\/transactions\?.*category=/);
  await expect(page.getByRole("link", { name: /Lunch/ })).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Last month’s review" }).click();
  await checkScreen(page, "review-empty", project);
  await page.goto(`/review/${new Date().toISOString().slice(0, 7)}`);
  await expect(page.getByText(/You spent Rs 1,200.00/)).toBeVisible();
  await checkScreen(page, "review", project);
});
