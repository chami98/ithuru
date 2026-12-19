import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

test("safe to spend, reports and month review", async ({ page }, info) => {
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

  // 100,000 − 1,200 spent − 4,990 due = 93,810 free; over 19–31 Dec that is (93,810 + 1,200) / 13 − 1,200.
  const days = Number((await page.getByText(/is free for \d+ days?/).textContent())!.match(/for (\d+)/)![1]);
  const expected = Math.floor((9501000 / days) - 120000) / 100;
  await expect(page.getByText("LKR 93,810.00 is free")).toBeVisible();
  await expect(page.locator("#safe-title + p")).toHaveText(`LKR ${expected.toLocaleString("en", { minimumFractionDigits: 2 })}`);
  await page.getByText("How this was worked out").click();
  await page.getByText("− Bills still to pay").click();
  await expect(page.getByRole("link", { name: /Internet \(due/ })).toBeVisible();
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
  await expect(page.getByText(/You spent LKR 1,200.00/)).toBeVisible();
  await checkScreen(page, "review", project);
});
