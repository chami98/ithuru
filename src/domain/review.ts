import { formatMoney } from "./money";
import { byCategory, total, type Line } from "./reports";

export type Sentence = { text: string; categoryId?: string | null; transactionId?: string };

type Input = {
  current: Line[];
  previous: Line[];
  currency: string;
  categoryName: (id: string | null) => string;
  topLevel: (id: string | null) => string | null;
};

const percent = (change: bigint, from: bigint) => (from > 0n ? Number(((change < 0n ? -change : change) * 100n) / from) : null);

/** What changed since last month, and why, in plain sentences built from the numbers. */
export function monthReview({ current, previous, currency, categoryName, topLevel }: Input): Sentence[] {
  const money = (v: bigint) => formatMoney({ minor: v < 0n ? -v : v, currency });
  const of = (lines: Line[], kind: Line["kind"]) => lines.filter((l) => l.kind === kind);
  const spent = total(of(current, "expense"));
  const spentBefore = total(of(previous, "expense"));
  const earned = total(of(current, "income"));
  if (current.length === 0) return [];

  const sentences: Sentence[] = [];
  const change = spent - spentBefore;
  sentences.push({
    text:
      spentBefore === 0n
        ? `You spent ${money(spent)}. There is nothing from the month before to compare with.`
        : change === 0n
          ? `You spent ${money(spent)}, the same as the month before.`
          : `You spent ${money(spent)}, ${money(change)} (${percent(change, spentBefore)}%) ${change > 0n ? "more" : "less"} than the month before.`,
  });
  if (earned > 0n) {
    const net = earned - spent;
    sentences.push({
      text:
        net >= 0n
          ? `${money(earned)} came in, so you kept ${money(net)}.`
          : `${money(earned)} came in, ${money(net)} less than you spent.`,
    });
  }

  if (spentBefore > 0n) {
    const now = byCategory(of(current, "expense"), topLevel);
    const before = byCategory(of(previous, "expense"), topLevel);
    const ids = new Set([...now, ...before].map((c) => c.categoryId));
    const changes = [...ids]
      .map((id) => {
        const a = now.find((c) => c.categoryId === id) ?? { amountMinor: 0n, count: 0 };
        const b = before.find((c) => c.categoryId === id) ?? { amountMinor: 0n, count: 0 };
        return { id, a, b, change: a.amountMinor - b.amountMinor };
      })
      .filter((c) => c.change !== 0n)
      .sort((x, y) => {
        const abs = (v: bigint) => (v < 0n ? -v : v);
        return abs(y.change) > abs(x.change) ? 1 : -1;
      })
      .slice(0, 3);

    for (const c of changes) {
      const up = c.change > 0n;
      const name = categoryName(c.id);
      let reason: string;
      if (c.b.count === 0) reason = "which you did not spend on the month before";
      else if (c.a.count === 0) reason = "with nothing spent this month";
      else {
        const visits = c.a.count - c.b.count;
        // Does the number of purchases explain most of the change, or their size?
        const fromCount = BigInt(visits) * (c.b.amountMinor / BigInt(c.b.count));
        const byVisits = up ? fromCount * 2n >= c.change : fromCount * 2n <= c.change;
        reason =
          byVisits && visits !== 0
            ? `mostly from ${Math.abs(visits)} ${visits > 0 ? "more" : "fewer"} ${Math.abs(visits) === 1 ? "purchase" : "purchases"}`
            : `mostly because each purchase was ${up ? "larger" : "smaller"}`;
      }
      const share = percent(c.change, c.b.amountMinor);
      sentences.push({
        categoryId: c.id,
        text: `${name} ${up ? "rose" : "fell"} ${money(c.change)}${share === null ? "" : ` (${share}%)`}, ${reason}.`,
      });
    }
  }

  const biggest = of(current, "expense").sort((a, b) => (b.amountMinor > a.amountMinor ? 1 : -1))[0];
  if (biggest) {
    sentences.push({
      transactionId: biggest.transactionId,
      text: `Your largest expense was ${money(biggest.amountMinor)}, ${biggest.payee || categoryName(biggest.categoryId)}.`,
    });
  }
  return sentences;
}
