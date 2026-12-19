import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

test("bills, budgets with alerts, and goals", async ({ page }, info) => {
  const project = info.project.name;
  await signUp(page);
  for (const path of ["budgets", "goals", "bills", "more"]) {
    await page.goto(`/${path}`);
    await checkScreen(page, `${path}-empty`, project);
  }

  await page.goto("/accounts/new");
  await page.getByLabel("Name", { exact: true }).fill("Everyday bank");
  await page.getByLabel("Balance now").fill("100000");
  await page.getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("heading", { name: "Everyday bank" })).toBeVisible();

  await page.goto("/bills/new");
  await page.getByLabel("Name", { exact: true }).fill("Internet");
  await page.getByLabel("Amount", { exact: true }).fill("4990");
  await checkScreen(page, "bill-new", project);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Coming up" })).toBeVisible();
  await checkScreen(page, "bills", project);
  await page.getByRole("button", { name: /^Record Internet/ }).first().click();
  await expect(page.getByText("✓ Internet")).toBeVisible();

  await page.goto("/budgets/new");
  await page.getByLabel("Name", { exact: true }).fill("Food");
  await page.getByLabel("Amount", { exact: true }).fill("1000");
  await page.getByRole("checkbox", { name: "Food", exact: true }).check();
  await checkScreen(page, "budget-new", project);
  await page.getByRole("button", { name: "Create budget" }).click();
  await expect(page.getByRole("link", { name: /Food/ }).first()).toBeVisible();

  await page.locator("body").press("n");
  const field = page.getByLabel("Amount, what it was for, and account");
  await field.fill("850 lunch");
  await field.press("Enter");
  await expect(page.getByText("Food budget has reached 80%")).toBeVisible();
  await expect(page.getByText("85% used")).toBeVisible();
  await checkScreen(page, "budgets", project);
  await page.getByRole("link", { name: /Food/ }).first().click();
  await expect(page.getByRole("heading", { name: "Periods" })).toBeVisible();
  await checkScreen(page, "budget", project);

  await page.goto("/goals/new");
  await page.getByLabel("What are you saving for?").fill("Emergency fund");
  await page.getByLabel("Target amount").fill("60000");
  await page.getByLabel("Target date").fill("2027-03-31");
  await page.getByRole("button", { name: "Create goal" }).click();
  await page.getByLabel("Amount", { exact: true }).first().fill("5000");
  await page.getByRole("button", { name: "Add contribution" }).click();
  await expect(page.getByText("Set aside", { exact: true })).toBeVisible();
  await checkScreen(page, "goal", project);
  await page.goto("/goals");
  await checkScreen(page, "goals", project);
});
