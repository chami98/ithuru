/** Draws the app icons. Run with: node scripts/icons.mjs */
import { chromium } from "@playwright/test";

const svg = (size, pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="${pad ? 0 : 22}" fill="#00635f"/>
  <g transform="translate(50 50) scale(${pad ? 0.75 : 1}) translate(-50 -50)" fill="none" stroke="#f7f5ef" stroke-width="8" stroke-linecap="round">
    <path d="M26 34h48"/><path d="M26 52h48"/><path d="M26 70h22"/><circle cx="68" cy="70" r="6" fill="#f7f5ef" stroke="none"/>
  </g></svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, pad] of [["192", 192, false], ["512", 512, false], ["maskable", 512, true], ["apple", 180, true]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${svg(size, pad)}</body>`);
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await browser.close();
