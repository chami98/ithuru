import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

test("installable, offline entry syncs once, subscriptions, export and delete", async ({ page, context }, info) => {
  const project = info.project.name;
  await signUp(page);
  await page.goto("/accounts/new");
  await page.getByLabel("Name", { exact: true }).fill("Cash wallet");
  await page.getByLabel("Balance now").fill("10000");
  await page.getByLabel("Short names").fill("cash");
  await page.getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("heading", { name: "Cash wallet" })).toBeVisible();

  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

  // Offline while the app is open.
  await context.setOffline(true);
  await page.locator("body").press("n");
  const field = page.getByLabel("Amount, what it was for, and account");
  await field.fill("450 lunch cash");
  await field.press("Enter");
  await expect(page.getByText("1 waiting to sync")).toBeVisible();

  // Opening the app with no connection at all.
  await page.reload();
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await page.getByLabel("Amount, what it was for, and account").fill("120 coffee cash");
  await page.getByRole("button", { name: "Save on this device" }).click();
  await expect(page.getByText("2 waiting to sync")).toBeVisible();
  await checkScreen(page, "offline", project);

  await context.setOffline(false);
  await expect(page.getByRole("heading", { name: "Total available balance" })).toBeVisible();
  await expect(page.getByText("waiting to sync")).toHaveCount(0);
  await page.goto("/transactions");
  await page.reload();
  await expect(page.getByRole("link", { name: /Lunch/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Coffee/ })).toHaveCount(1);

  // Three monthly charges become a suggestion.
  for (const date of ["2026-10-05", "2026-11-05", "2026-12-05"]) {
    await page.goto("/transactions/new");
    await page.getByLabel("Amount", { exact: true }).fill("1500");
    await page.getByLabel("Date").fill(date);
    await page.getByLabel("Payee").fill("Netflix");
    await page.getByRole("button", { name: "Add transaction" }).click();
    await expect(page).toHaveURL(/\/transactions$/);
  }
  await page.goto("/bills");
  await expect(page.getByRole("heading", { name: "Looks like a subscription" })).toBeVisible();
  await checkScreen(page, "subscriptions", project);
  await page.getByRole("button", { name: "Add as recurring" }).click();
  await expect(page.getByRole("heading", { name: "Coming up" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Looks like a subscription" })).toHaveCount(0);

  await page.goto("/settings");
  const exported = await (await page.request.get("/api/export/all")).json();
  expect(exported.accounts).toHaveLength(1);
  await page.getByText("I want to delete my account").click();
  await checkScreen(page, "settings-delete", project);
  const confirm = page.getByLabel(/to confirm/);
  const address = (await page.getByText(/^Signed in as/).textContent())!.replace("Signed in as ", "");
  await confirm.fill("wrong@example.test");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("Type your email address exactly")).toBeVisible();
  await confirm.fill(address);
  await page.getByLabel("Password").fill("a-long-test-password");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page).toHaveURL(/\/sign-up/);
  expect((await page.request.get("/api/export/all")).status()).toBe(401);
});
