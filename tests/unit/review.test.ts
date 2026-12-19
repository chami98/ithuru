import { expect, it } from "vitest";
import { monthReview } from "@/domain/review";
import type { Line } from "@/domain/reports";

const line = (amount: number, categoryId = "dining", payee = ""): Line => ({
  transactionId: `${amount}${payee}`, date: "2026-12-01", kind: "expense", categoryId, payee, amountMinor: BigInt(amount * 100), currency: "LKR",
});
const review = (current: Line[], previous: Line[]) =>
  monthReview({ current, previous, currency: "LKR", categoryName: () => "Dining", topLevel: (id) => id }).map((s) => s.text);

it("explains a rise by the number of purchases", () => {
  const text = review([line(4000), line(4000), line(4000), line(4000), line(1600)], [line(6700), line(6700)]);
  expect(text[0]).toContain("LKR 4,200.00 (31%) more");
  expect(text[1]).toBe("Dining rose LKR 4,200.00 (31%), mostly from 3 more purchases.");
});
it("explains a rise by larger purchases", () => {
  expect(review([line(900), line(900)], [line(500), line(500)])[1]).toContain("because each purchase was larger");
});
it("says nothing when there is nothing", () => expect(review([], [line(1)])).toEqual([]));
