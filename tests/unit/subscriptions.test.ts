import { expect, it } from "vitest";
import { detectSubscriptions, type Charge } from "@/domain/subscriptions";

const charge = (date: string, amount = 1500, payee = "Netflix"): Charge => ({
  date, payee, amountMinor: BigInt(amount), currency: "LKR", accountId: "a", categoryId: null,
});

it("finds a monthly charge and says when it is next due", () => {
  const [found] = detectSubscriptions([charge("2026-10-05"), charge("2026-11-05", 1600), charge("2026-12-05")], "2026-12-19");
  expect(found).toMatchObject({ frequency: "monthly", nextDate: "2027-01-05", count: 3 });
});
it("ignores irregular dates, varying amounts, two occurrences and old ones", () => {
  const none = (rows: Charge[]) => expect(detectSubscriptions(rows, "2026-12-19")).toEqual([]);
  none([charge("2026-10-05"), charge("2026-10-09"), charge("2026-12-05")]);
  none([charge("2026-10-05"), charge("2026-11-05", 3000), charge("2026-12-05")]);
  none([charge("2026-11-05"), charge("2026-12-05")]);
  none([charge("2026-01-05"), charge("2026-02-05"), charge("2026-03-05")]);
});
