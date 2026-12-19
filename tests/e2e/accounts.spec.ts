import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

test("sign up, add an account, and keep it private", async ({ page, browser }, info) => {
  const project = info.project.name;
  await page.goto("/sign-in");
  await checkScreen(page, "sign-in", project);

  await signUp(page);
  await checkScreen(page, "home-empty", project);

  await page.getByRole("link", { name: "Add an account", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Everyday bank");
  await page.getByLabel("Balance now").fill("12,500.50");
  await checkScreen(page, "account-new", project);
  await page.getByRole("button", { name: "Add account" }).click();

  await expect(page.getByRole("heading", { name: "Everyday bank" })).toBeVisible();
  await expect(page.getByText("Rs 12,500.50").first()).toBeVisible();
  await checkScreen(page, "account", project);
  const url = page.url();

  await page.goto("/accounts");
  await checkScreen(page, "accounts", project);
  await page.goto("/settings");
  await checkScreen(page, "settings", project);

  const other = await browser.newContext({ baseURL: info.project.use.baseURL });
  const otherPage = await other.newPage();
  await signUp(otherPage);
  await otherPage.goto(url);
  await expect(otherPage.getByText("does not exist, or it is not yours")).toBeVisible();
  await expect(otherPage.getByText("Everyday bank")).toHaveCount(0);
  await other.close();
});

test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/accounts");
  await expect(page).toHaveURL(/\/sign-in/);
});
