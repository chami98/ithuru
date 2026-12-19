export const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

const STOP = new Set(["the", "a", "an", "at", "for", "from", "to", "in", "on", "of", "and", "with"]);

/** Words worth remembering a category choice by. */
export function memoryTokens(...parts: string[]): string[] {
  const words = parts.join(" ").toLowerCase().match(/[\p{L}\p{M}][\p{L}\p{M}\p{N}'&-]*/gu) ?? [];
  return [...new Set(words.filter((w) => w.length > 1 && !STOP.has(w)))].slice(0, 8);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
