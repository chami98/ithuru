import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { guessMapping, parseCsv } from "@/domain/import";
import { NotFoundError } from "@/server/repos/context";
import { readTable } from "@/server/spreadsheet";
import ExcelJS from "exceljs";
import { accountInput, newUser, TODAY } from "./helpers";

type User = Awaited<ReturnType<typeof newUser>>;
let me: User;
let other: User;
let bank: string;

const [headers, ...data] = parseCsv("Date,Description,Amount\n2026-12-01,KEELLS SUPER,-1200\n2026-12-01,KEELLS SUPER,-1200\n2026-12-02,SALARY,85000\nbad,x,1");
const mapping = guessMapping(headers!, data);
const balance = async () => (await me.repos.accounts.get(bank, TODAY)).balanceMinor;

beforeAll(async () => {
  me = await newUser();
  other = await newUser();
  bank = await me.repos.accounts.create(accountInput("Bank", "10000"), TODAY);
});

describe("import", () => {
  it("previews, imports once, flags repeats and undoes", async () => {
    const groceries = (await me.repos.categories.list()).find((c) => c.name === "Groceries")!.id;
    await me.repos.capture.addRule({ contains: "keells", categoryId: groceries, payee: "Keells", tag: "food", priority: 1 });

    const preview = await me.repos.capture.preview(bank, data, mapping);
    expect(preview.rows.map((r) => [r.category, r.duplicate])).toEqual([["Food › Groceries", false], ["Food › Groceries", false], ["", false]]);
    expect(preview.errors).toHaveLength(1);

    const input = { batchId: uuidv7(), accountId: bank, fileName: "a.csv", data, mapping, lines: preview.rows.map((r) => r.line) };
    expect(await Promise.all([me.repos.capture.commit(input), me.repos.capture.commit(input)])).toEqual([3, 3]);
    expect(await balance()).toBe(1000000n - 240000n + 8500000n);
    expect((await me.repos.capture.preview(bank, data, mapping)).rows.every((r) => r.duplicate)).toBe(true);

    await expect(other.repos.capture.preview(bank, data, mapping)).rejects.toThrow(NotFoundError);
    await expect(other.repos.capture.commit({ ...input, batchId: uuidv7() })).rejects.toThrow(NotFoundError);
    await expect(other.repos.capture.undo(input.batchId)).rejects.toThrow(NotFoundError);
    expect(await other.repos.capture.batches()).toEqual([]);
    expect(await other.repos.capture.rules()).toEqual([]);
    expect(await other.repos.capture.mapping(bank)).toBeNull();
    const [rule] = await me.repos.capture.rules();
    await expect(other.repos.capture.removeRule(rule!.id)).rejects.toThrow(NotFoundError);

    await me.repos.capture.undo(input.batchId);
    expect(await balance()).toBe(1000000n);
  });

  it("reads the first sheet of an Excel file, including real dates and numbers", async () => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("s");
    sheet.addRow(["Date", "Description", "Amount"]);
    sheet.addRow([new Date("2026-12-05T00:00:00Z"), "Shop", -1250.5]);
    const rows = await readTable("a.xlsx", Buffer.from(await book.xlsx.writeBuffer()));
    expect(rows).toEqual([["Date", "Description", "Amount"], ["2026-12-05", "Shop", "-1250.5"]]);
    await expect(readTable("a.xls", Buffer.from([0xd0, 0xcf, 0, 0]))).rejects.toThrow("not supported");
  });
});
