// Renders the PNG app icons from the SVG designs with the preinstalled Chromium.
// LOCKED → public/.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, writeFileSync } from 'node:fs';

// Vorhängeschloss in Volt auf Schwarz
const lockedGlyph = `<path d="M38 52 V40 a18 18 0 0 1 36 0 V52" fill="none" stroke="#C8F03C" stroke-width="10"/>
<rect x="26" y="50" width="60" height="42" rx="10" fill="#C8F03C"/>
<rect x="52" y="62" width="8" height="18" rx="4" fill="#0B0D0E"/>`;

const APPS = [
  { dir: 'public', bg: '#0B0D0E', glyph: lockedGlyph, cy: 62 }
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

// Launcher-Icons der Android-App
const res = 'android/app/src/main/res';
for (const [dichte, f] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  for (const [name, dp, scale, rx, bg] of [
    ['ic_launcher', 48, 1, 26, true],
    ['ic_launcher_round', 48, 0.8, 56, true],
    // Adaptives Icon: 108 dp, sichtbar sind nur die mittleren ~66 dp
    ['ic_launcher_foreground', 108, 0.55, 0, false]
  ]) {
    const size = dp * f;
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const bild = svg({ ...APPS[0], bg: bg ? APPS[0].bg : 'none' }, scale, rx);
    await page.setContent(`<html><body style="margin:0">${bild}</body></html>`);
    writeFileSync(`${res}/mipmap-${dichte}/${name}.png`, await page.screenshot({ type: 'png', omitBackground: true }));
    await page.close();
  }
}
await browser.close();
console.log('icons written');
