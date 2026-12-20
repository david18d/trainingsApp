// Renders the PNG app icons from the SVG designs with the preinstalled Chromium.
// BackUp → public/, LOCKED → public-locked/.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, writeFileSync } from 'node:fs';

const backupGlyph = `<path d="M36 44 L56 24 L76 44" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="40" y="54" width="32" height="11" rx="5.5" fill="#fff"/>
<rect x="36" y="70" width="40" height="11" rx="5.5" fill="#fff" opacity=".85"/>
<rect x="32" y="86" width="48" height="11" rx="5.5" fill="#fff" opacity=".7"/>`;

// Vorhängeschloss in Volt auf Schwarz
const lockedGlyph = `<path d="M38 52 V40 a18 18 0 0 1 36 0 V52" fill="none" stroke="#C8F03C" stroke-width="10"/>
<rect x="26" y="50" width="60" height="42" rx="10" fill="#C8F03C"/>
<rect x="52" y="62" width="8" height="18" rx="4" fill="#0B0D0E"/>`;

const APPS = [
  { dir: 'public', bg: '#E2550B', glyph: backupGlyph, cy: 60 },
  { dir: 'public-locked', bg: '#0B0D0E', glyph: lockedGlyph, cy: 62 }
];

const svg = (app, scale, rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112" width="100%" height="100%">
<rect width="112" height="112" rx="${rx}" fill="${app.bg}"/>
<g transform="translate(56 58) scale(${scale}) translate(-56 -${app.cy})">${app.glyph}</g></svg>`;

const browser = await chromium.launch();
for (const app of APPS) {
  mkdirSync(app.dir, { recursive: true });
  writeFileSync(`${app.dir}/favicon.svg`, svg(app, 1, 26).replace(' width="100%" height="100%"', '').replace(/\n/g, ''));
  for (const [file, size, scale] of [
    ['apple-touch-icon.png', 180, 1],
    ['icon-192.png', 192, 1],
    ['icon-512.png', 512, 1],
    ['icon-maskable-512.png', 512, 0.78]
  ]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<html><body style="margin:0">${svg(app, scale)}</body></html>`);
    writeFileSync(`${app.dir}/${file}`, await page.screenshot({ type: 'png' }));
    await page.close();
  }
}
await browser.close();
console.log('icons written');
