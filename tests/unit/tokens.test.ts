import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) => css.slice(css.indexOf(`\n${selector} {`), css.indexOf("\n}", css.indexOf(`\n${selector} {`)));
const read = (text: string) => Object.fromEntries([...text.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);/g)].map((m) => [m[1]!, m.slice(2, 5).map(Number)]));

/** Relative luminance of an OKLCH colour, via linear sRGB. */
function luminance([l, c, h]: number[]) {
  const a = c! * Math.cos((h! * Math.PI) / 180);
  const b = c! * Math.sin((h! * Math.PI) / 180);
  const x = (l! + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l! - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l! - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (v: number) => Math.min(1, Math.max(0, v));
  return (
    0.2126 * clip(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z) +
    0.7152 * clip(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z) +
    0.0722 * clip(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z)
  );
}
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (hi! + 0.05) / (lo! + 0.05);
};

const light = read(block(":root"));
const themes = { light, dark: { ...light, ...read(block(".dark")) } };
const TEXT = ["text-primary", "text-secondary", "text-muted", "teal", "success", "warning", "danger", "info", "expense"];
const SURFACES = ["background", "surface-1", "surface-2"];

describe.each(Object.entries(themes))("%s theme", (_, t) => {
  it.each(TEXT)("%s is readable on every surface (4.5:1)", (name) => {
    for (const surface of SURFACES) expect(contrast(t[name]!, t[surface]!), `on ${surface}`).toBeGreaterThanOrEqual(4.5);
  });
  it("button text is readable on every button state", () => {
    for (const fill of ["teal", "teal-hover", "teal-pressed"]) expect(contrast(t["on-teal"]!, t[fill]!), fill).toBeGreaterThanOrEqual(4.5);
  });
  it("field borders are visible (3:1)", () => {
    expect(contrast(t["border-strong"]!, t["surface-1"]!)).toBeGreaterThanOrEqual(3);
  });
});

// A colour name that does not exist fails silently: the text or line is simply drawn black or not at all.
it("every CSS variable used in the code is defined", () => {
  // Set by next/font and by Radix, not by us.
  const elsewhere = /^(font-body|font-display-face|radix-.*)$/;
  const defined = new Set([...css.matchAll(/--([\w-]+):/g)].map((m) => m[1]!));
  const missing = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => [...readFileSync(`src/${file}`, "utf8").matchAll(/var\(--([\w-]+)[),]/g)].map((m) => `${file}: ${m[1]}`))
    .filter((use) => {
      const name = use.split(": ")[1]!;
      return !name.endsWith("-") && !defined.has(name) && !elsewhere.test(name);
    });
  expect(missing).toEqual([]);
});
