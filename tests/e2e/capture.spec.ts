import { expect, test } from "@playwright/test";
import { checkScreen, signUp } from "./helpers";

test("import a file, undo it, paste a bank message, add a rule", async ({ page }, info) => {
  const project = info.project.name;
  await signUp(page);
  await page.goto("/accounts/new");
  await page.getByLabel("Name", { exact: true }).fill("Everyday bank");
  await page.getByLabel("Balance now").fill("10000");
  await page.getByLabel("Short names").fill("4321");
  await page.getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("heading", { name: "Everyday bank" })).toBeVisible();

  await page.goto("/settings/rules");
  await page.getByLabel("When the description contains").fill("keells");
  await page.getByLabel("Set category").selectOption({ label: "Food › Groceries" });
  await page.getByRole("button", { name: "Add rule" }).click();
  await expect(page.getByText("Contains “keells”")).toBeVisible();
  await checkScreen(page, "rules", project);

  await page.goto("/import");
  await page.getByLabel("CSV or Excel file").setInputFiles({
    name: "statement.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('Txn Date,Description,Debit,Credit\n01/12/2026,KEELLS SUPER,"1,200.00",\n15/12/2026,SALARY,,85000\n'),
  });
  await page.getByRole("button", { name: "Read file" }).click();
  await expect(page.getByRole("heading", { name: "Match the columns" })).toBeVisible();
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByText("2 of 2 will be imported")).toBeVisible();
  await expect(page.getByText("Food › Groceries")).toBeVisible();
  await checkScreen(page, "import", project);
  await page.getByRole("button", { name: "Import 2 transactions" }).click();
  await expect(page.getByText("✓ Imported 2 transactions.")).toBeVisible();
  await page.getByRole("button", { name: "Undo import", exact: true }).click();
  await expect(page.getByText("Import undone.")).toBeVisible();

  await page.goto("/inbox");
  await page.getByLabel("Bank message or alert").fill(
    "Purchase of LKR 2,450.00 at KEELLS SUPER on 18/12/2026 using card ending 4321. Avl Bal LKR 7,550.00\n\nYour OTP is 112233",
  );
  await page.getByRole("button", { name: "Make drafts" }).click();
  const draft = page.getByRole("region", { name: "Draft 1" });
  await expect(draft.getByLabel("Amount")).toHaveValue("2450.00");
  await expect(page.getByText("one-time code")).toBeVisible();
  await checkScreen(page, "inbox", project);
  await draft.getByRole("button", { name: "Save transaction" }).click();
  await expect(draft.getByText("✓ Saved")).toBeVisible();
  await page.goto("/transactions");
  await expect(page.getByRole("link", { name: /KEELLS SUPER/ })).toContainText("Groceries");
});
