import { decimalsFor } from "./money";

export const RATE_SCALE = 100_000_000n;
/** rateE8 = how many units of the base currency one unit of `from` buys, times 10^8. */
export type Rates = Record<string, bigint>;

/** Null when there is no rate, so a missing one is never treated as zero. */
export function toBase(minor: bigint, from: string, base: string, rates: Rates): bigint | null {
  if (from === base) return minor;
  const rate = rates[from];
  if (!rate) return null;
  const numerator = minor * rate * 10n ** BigInt(decimalsFor(base));
  const denominator = RATE_SCALE * 10n ** BigInt(decimalsFor(from));
  const half = denominator / 2n;
  return (numerator + (numerator < 0n ? -half : half)) / denominator;
}

/** "298.75" -> 29875000000n. Null unless it is a positive number with up to 8 decimals. */
export function parseRate(text: string): bigint | null {
  const match = /^(\d{1,9})(?:\.(\d{1,8}))?$/.exec(text.trim().replaceAll(",", ""));
  if (!match) return null;
  const value = BigInt(match[1] + (match[2] ?? "").padEnd(8, "0"));
  return value > 0n ? value : null;
}

export function formatRate(rateE8: bigint): string {
  const text = rateE8.toString().padStart(9, "0");
  return `${text.slice(0, -8)}.${text.slice(-8)}`.replace(/\.?0+$/, "");
}
