// Renders the PNG app icons from the SVG design with the preinstalled Chromium.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync } from 'node:fs';

const glyph = `<path d="M36 44 L56 24 L76 44" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="40" y="54" width="32" height="11" rx="5.5" fill="#fff"/>
<rect x="36" y="70" width="40" height="11" rx="5.5" fill="#fff" opacity=".85"/>
<rect x="32" y="86" width="48" height="11" rx="5.5" fill="#fff" opacity=".7"/>`;

const svg = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112" width="100%" height="100%">
<rect width="112" height="112" fill="#E2550B"/>
<g transform="translate(56 58) scale(${scale}) translate(-56 -60)">${glyph}</g></svg>`;

const targets = [
  ['public/apple-touch-icon.png', 180, 1],
  ['public/icon-192.png', 192, 1],
  ['public/icon-512.png', 512, 1],
  ['public/icon-maskable-512.png', 512, 0.78]
];

const browser = await chromium.launch();
for (const [file, size, scale] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0">${svg(scale)}</body></html>`);
  writeFileSync(file, await page.screenshot({ type: 'png' }));
  await page.close();
}
await browser.close();
console.log('icons written');
