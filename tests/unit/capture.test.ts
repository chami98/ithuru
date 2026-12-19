import { describe, expect, it } from "vitest";
import { guessMapping, mapRows, parseCsv, parseDate, parseStatementAmount } from "@/domain/import";
import { parseSms } from "@/domain/sms";
import { applyRules } from "@/domain/rules";

describe("CSV", () => {
  it("reads quotes, embedded commas, newlines and semicolons", () => {
    expect(parseCsv('\uFEFFa,b\r\n"1,5","say ""hi""\nthere"\r\n\r\n')).toEqual([["a", "b"], ["1,5", 'say "hi"\nthere']]);
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
  });
  it("reads statement dates and amounts", () => {
    expect(parseDate("05/12/2026", "dmy")).toBe("2026-12-05");
    expect(parseDate("05/12/2026", "mdy")).toBe("2026-05-12");
    expect(parseDate("5-Dec-26", "dmy")).toBe("2026-12-05");
    expect(parseDate("2026-12-05 10:30", "dmy")).toBe("2026-12-05");
    expect(parseDate("31/02/2026", "dmy")).toBeNull();
    for (const [text, minor] of [["(450)", -45000n], ["450 DR", -45000n], ["LKR 1,250.5000", 125050n], ["Rs.-20", -2000n]] as const) {
      expect(parseStatementAmount(text, "LKR")).toBe(minor);
    }
  });
  it("guesses debit and credit columns and reports bad lines", () => {
    const [headers, ...data] = parseCsv("Txn Date,Description,Debit,Credit\n05/12/2026,KEELLS,\"1,200.00\",\n25/12/2026,SALARY,,85000\nsoon,x,1,\n26/12/2026,y,,");
    const mapping = guessMapping(headers!, data);
    expect(mapping).toMatchObject({ date: 0, dateFormat: "dmy", amount: null, debit: 2, credit: 3, payee: 1 });
    const { rows, errors } = mapRows(data, mapping, "LKR");
    expect(rows.map((r) => r.amountMinor)).toEqual([-120000n, 8500000n]);
    expect(errors.map((e) => e.line)).toEqual([4, 5]);
  });
});

describe("bank messages (invented formats)", () => {
  const read = (text: string) => {
    const result = parseSms(text, "2026-12-19");
    return result.ok ? result.draft : result.reason;
  };
  it("reads a card purchase and ignores the balance", () => {
    expect(read("Purchase of LKR 2,450.00 at KEELLS SUPER on 18/12/2026 using card ending 4321. Avl Bal LKR 52,000.00")).toMatchObject({
      kind: "expense", amountMinor: 245000n, payee: "KEELLS SUPER", digits: "4321", date: "2026-12-18", assumed: [],
    });
  });
  it("reads money coming in", () => {
    expect(read("Your A/C XXXX9876 has been credited with Rs. 85,000.00 from ACME LTD. Balance Rs. 90,000")).toMatchObject({
      kind: "income", amountMinor: 8500000n, payee: "ACME LTD", digits: "9876", assumed: ["date"],
    });
  });
  it("treats a credit card purchase as spending", () => {
    expect(read("Credit Card **1111: you spent USD 12.99 at NETFLIX.COM.")).toMatchObject({ kind: "expense", currency: "USD", amountMinor: 1299n });
  });
  it("refuses codes, declines and messages without amounts", () => {
    expect(read("Your OTP is 123456 for LKR 500")).toContain("one-time code");
    expect(read("Transaction of LKR 500 declined")).toContain("did not go through");
    expect(read("Happy new year")).toContain("No amount");
  });
});

it("applies the first matching rule of the right kind", () => {
  const categories = [{ id: "g", parentId: null, name: "Groceries", kind: "expense" as const }];
  const rules = [{ contains: "keells", categoryId: "g", payee: "Keells", tag: "", priority: 1 }];
  expect(applyRules("POS KEELLS  SUPER 001", "expense", rules, categories)).toEqual({ categoryId: "g", payee: "Keells", tag: "" });
  expect(applyRules("keells refund", "income", rules, categories)?.categoryId).toBeNull();
  expect(applyRules("cargills", "expense", rules, categories)).toBeNull();
});
