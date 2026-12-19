/** Money is always integer minor units plus an ISO 4217 code. No floats anywhere. */
export type Money = { minor: bigint; currency: string };

export const CURRENCIES = {
  LKR: 2, USD: 2, EUR: 2, GBP: 2, AUD: 2, INR: 2, SGD: 2, AED: 2, JPY: 0, KWD: 3,
} as const;
export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as [CurrencyCode, ...CurrencyCode[]];

/** Largest amount accepted from input: fits comfortably in a Postgres bigint even when summed. */
const MAX_MINOR = 10n ** 15n;

export function decimalsFor(currency: string): number {
  const d = (CURRENCIES as Record<string, number>)[currency];
  if (d === undefined) throw new Error(`Unsupported currency: ${currency}`);
  return d;
}

/**
 * Parses "450", "1,250.50", "2k", "1.5k", "-300". Returns null for anything else,
 * including more decimal places than the currency has.
 */
export function parseAmount(input: string, currency: string): bigint | null {
  const match = /^(-)?(\d{1,3}(?:,\d{2,3})*,\d{3}|\d+)(?:\.(\d+))?(k)?$/i.exec(input.trim());
  if (!match) return null;
  const [, sign, whole = "", fraction = "", thousands] = match;
  const places = decimalsFor(currency);
  const shift = places + (thousands ? 3 : 0);
  if (fraction.length > shift) return null;
  const minor = BigInt(whole.replaceAll(",", "") + fraction.padEnd(shift, "0"));
  if (minor > MAX_MINOR) return null;
  return sign ? -minor : minor;
}

/** Exact decimal string, e.g. -123450n LKR -> "-1234.50". */
export function toDecimalString(minor: bigint, currency: string): string {
  const places = decimalsFor(currency);
  const digits = (minor < 0n ? -minor : minor).toString().padStart(places + 1, "0");
  const whole = digits.slice(0, digits.length - places);
  const fraction = places ? "." + digits.slice(-places) : "";
  return (minor < 0n ? "-" : "") + whole + fraction;
}

/** Rupees read as "Rs"; other currencies keep their code, so they are never mistaken for each other. */
const SYMBOLS: Record<string, string> = { LKR: "Rs" };

export function formatMoney({ minor, currency }: Money): string {
  const places = decimalsFor(currency);
  const format = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  });
  // Format the magnitude from a string so large values keep every digit.
  const magnitude = toDecimalString(minor < 0n ? -minor : minor, currency);
  return `${minor < 0n ? "−" : ""}${SYMBOLS[currency] ?? currency} ${format.format(magnitude as unknown as number)}`;
}

/** The mark that goes in front of an amount. */
export const currencySymbol = (currency: string) => (SYMBOLS as Record<string, string>)[currency] ?? currency;
