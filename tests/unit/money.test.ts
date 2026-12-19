import { describe, expect, it } from "vitest";
import { todayIn } from "@/domain/dates";
import { newAccountSchema } from "@/domain/accounts";
import { formatMoney, parseAmount, toDecimalString } from "@/domain/money";

describe("parseAmount", () => {
  it.each([
    ["450", 45000n],
    ["1,250.50", 125050n],
    ["1,00,000", 10000000n],
    ["2k", 200000n],
    ["1.5k", 150000n],
    ["-0.05", -5n],
    ["0.1", 10n],
  ])("reads %s", (text, minor) => expect(parseAmount(text, "LKR")).toBe(minor));

  it.each(["", "abc", "1.234", "1,25", "4..5", "1e9", "99999999999999999"])("rejects %j", (text) =>
    expect(parseAmount(text, "LKR")).toBeNull(),
  );

  it("respects the currency's decimal places", () => {
    expect(parseAmount("500", "JPY")).toBe(500n);
    expect(parseAmount("500.5", "JPY")).toBeNull();
    expect(parseAmount("1.234", "KWD")).toBe(1234n);
  });
});

describe("formatting", () => {
  it("keeps every digit of large values", () => {
    expect(toDecimalString(900719925474099312n, "LKR")).toBe("9007199254740993.12");
    expect(formatMoney({ minor: 900719925474099312n, currency: "LKR" })).toBe("LKR 9,007,199,254,740,993.12");
  });
  it("signs negatives", () => {
    expect(toDecimalString(-5n, "LKR")).toBe("-0.05");
    expect(formatMoney({ minor: -123450n, currency: "LKR" })).toBe("−LKR 1,234.50");
  });
});

it("uses the user's calendar day, not UTC", () => {
  expect(todayIn("Asia/Colombo", new Date("2026-12-18T19:00:00Z"))).toBe("2026-12-19");
});

it("stores what you owe on a card as a negative balance", () => {
  const card = newAccountSchema.parse({
    name: "Card", type: "credit_card", currency: "LKR", openingBalance: "23,400",
    includeInSafe: false, aliases: "Visa, visa", creditLimit: "", statementDay: "", dueDay: "5",
  });
  expect(card.openingMinor).toBe(-2340000n);
  expect(card.aliases).toEqual(["visa"]);
});

it("accepts a form that does not show the card-only fields", () => {
  const bank = newAccountSchema.safeParse({
    name: "Bank", type: "bank", currency: "LKR", openingBalance: "12,500.50", includeInSafe: true, aliases: "",
  });
  expect(bank.error?.issues).toBeUndefined();
});
