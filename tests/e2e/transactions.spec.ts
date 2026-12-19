import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

async function addAccount(page: import("@playwright/test").Page, name: string, type: string, balance: string, alias: string) {
  await page.goto("/accounts/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Type").selectOption(type);
  await page.getByLabel("Balance now").fill(balance);
  await page.getByLabel("Short names").fill(alias);
  await page.getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

test("quick add, edit, split, delete and undo, export, reconcile", async ({ page, browser }, info) => {
  const project = info.project.name;
  await signUp(page);
  await addAccount(page, "Cash wallet", "cash", "5000", "cash");
  await addAccount(page, "Everyday bank", "bank", "20000", "bank");

  await page.goto("/transactions");
  await checkScreen(page, "transactions-empty", project);

  // Quick add from the keyboard: N, type, Enter.
  await page.locator("body").press("n");
  const field = page.getByLabel("Amount, what it was for, and account");
  await expect(field).toBeFocused();
  await field.fill("450 lunch cash");
  await expect(page.getByRole("dialog").getByRole("combobox", { name: /^Category/ })).toHaveValue(/.+/);
  await checkScreen(page, "quick-add", project);
  await field.press("Enter");
  await expect(page.getByText("Added Rs 450.00")).toBeVisible();
  await expect(page.getByRole("link", { name: /Food › Lunch|Lunch/ })).toBeVisible();

  // Fill in by hand, keep the sheet open, then leave with Escape.
  await page.locator("body").press("n");
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Amount", { exact: true }).fill("75");
  await sheet.getByRole("button", { name: "Save & add another" }).click();
  await expect(page.getByText("Added Rs 75.00")).toBeVisible();
  await expect(field).toBeFocused();
  await expect(sheet.getByLabel("Amount", { exact: true })).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.locator("[data-sonner-toast]").filter({ hasText: "Added Rs 75.00" }).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("link", { name: /Rs 75.00/ })).toHaveCount(0);

  await page.getByRole("link", { name: "New transaction" }).click();
  await page.getByLabel("Amount", { exact: true }).fill("1000");
  await page.getByLabel("Account", { exact: true }).selectOption({ label: "Everyday bank (LKR)" });
  await page.getByLabel("Payee").fill("Keells");
  await page.getByRole("button", { name: "Split across categories" }).click();
  await page.getByLabel("Category for part 1").selectOption({ label: "Food › Groceries" });
  await page.getByLabel("Amount for part 1").fill("700");
  await page.getByLabel("Category for part 2").selectOption({ label: "Health" });
  await page.getByLabel("Amount for part 2").fill("200");
  await page.getByLabel("Receipt").setInputFiles({
    name: "r.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
  });
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "add up" })).toBeVisible();
  // A rejected form keeps what was typed.
  await expect(page.getByLabel("Payee")).toHaveValue("Keells");
  await page.getByLabel("Amount for part 2").fill("300");
  await checkScreen(page, "transaction-new", project);
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByText("Transaction added")).toBeVisible();
  await expect(page.getByRole("link", { name: /Keells/ })).toBeVisible();
  await checkScreen(page, "transactions", project);

  await page.getByRole("link", { name: /Keells/ }).click();
  const receipt = page.getByRole("link", { name: /Receipt 1/ });
  await expect(receipt).toBeVisible();
  const file = await page.request.get((await receipt.getAttribute("href"))!);
  expect(file.headers()["content-type"]).toBe("image/png");

  // Someone else cannot fetch the receipt, the export or the sync queue.
  const receiptUrl = (await receipt.getAttribute("href"))!;
  const stranger = await browser.newContext({ baseURL: info.project.use.baseURL });
  const strangerPage = await stranger.newPage();
  expect((await stranger.request.get(receiptUrl)).status()).toBe(401);
  await signUp(strangerPage);
  expect((await strangerPage.request.get(receiptUrl)).status()).toBe(404);
  expect(await (await strangerPage.request.get("/api/export/transactions")).text()).not.toContain("Keells");
  expect(await (await strangerPage.request.get("/api/export/all")).text()).not.toContain("Keells");
  const forged = await strangerPage.request.post("/api/sync", { data: { userId: crypto.randomUUID(), items: [] } });
  expect(forged.status()).toBe(403);
  await stranger.close();
  await checkScreen(page, "transaction-edit", project);

  await page.getByRole("button", { name: "Delete transaction" }).click();
  await expect(page).toHaveURL(/\/transactions$/);
  await expect(page.getByRole("link", { name: /Keells/ })).toHaveCount(0);
  await page.locator("[data-sonner-toast]").filter({ hasText: "Transaction deleted" }).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("link", { name: /Keells/ })).toBeVisible();

  const csv = await (await page.request.get("/api/export/transactions")).text();
  expect(csv).toContain("-700.00,LKR,Groceries,Keells");

  // Live search from the keyboard, then drop it again.
  await page.goto("/transactions");
  await page.waitForLoadState("networkidle");
  await page.locator("body").press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("Keells");
  await expect(page).toHaveURL(/q=Keells/);
  await expect(page.getByRole("link", { name: /Lunch/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Type" }).selectOption("expense");
  await expect(page).toHaveURL(/kind=expense/);
  await checkScreen(page, "transactions-filtered", project);
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page).toHaveURL(/\/transactions$/);
  await expect(page.getByRole("link", { name: /Lunch/ })).toBeVisible();
  // Arrows move between rows.
  const rows = page.locator("a[data-row]");
  await rows.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();

  await page.getByRole("checkbox", { name: "Select all shown" }).check();
  await checkScreen(page, "bulk", project);

  await page.goto("/accounts");
  await page.getByRole("link", { name: /Cash wallet/ }).click();
  await expect(page.getByText("Rs 4,550.00").first()).toBeVisible();
  await page.getByLabel("Actual balance today").fill("4500");
  await page.getByRole("button", { name: "Reconcile" }).click();
  await expect(page.getByText("Adjusted and marked as reconciled.")).toBeVisible();
  await expect(page.getByText("Rs 4,500.00").first()).toBeVisible();
  await checkScreen(page, "account-reconciled", project);

  await page.goto("/settings/categories");
  await checkScreen(page, "categories", project);
  await page.goto("/transactions/duplicates");
  await checkScreen(page, "duplicates", project);
});
