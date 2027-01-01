// The OvidSi mark: a drop of glass that holds an ogee arch, drawn as SVG and
// saved as the PNG files flutter_launcher_icons and flutter_native_splash read.
//   node config/brand/draw.mjs          (needs Playwright with Chromium)
//   dart run flutter_launcher_icons
//   dart run flutter_native_splash:create
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = fileURLToPath(new URL('.', import.meta.url));
const size = 1024;

// Shapes in units of the drop: its tip is at y -1 and its foot at y 1.
const drop =
  'M0 -1 C.11 -.66 .74 -.36 .74 .26 A.74 .74 0 0 1 -.74 .26 C-.74 -.36 -.11 -.66 0 -1Z';
const arch = (half, foot, spring, tip) => {
  const rise = spring - tip;
  const [shoulder, neck] = [spring - 0.42 * rise, tip + 0.47 * rise];
  return (
    `M${-half} ${foot} L${-half} ${spring} C${-half} ${shoulder} ${-0.16 * half} ${neck} 0 ${tip} ` +
    `C${0.16 * half} ${neck} ${half} ${shoulder} ${half} ${spring} L${half} ${foot}Z`
  );
};
const outer = arch(0.37, 0.66, 0.2, -0.44);
const inner = arch(0.27, 0.66, 0.22, -0.24);
const door = arch(0.175, 0.66, 0.26, -0.05);

const defs = `
  <radialGradient id="ground" cx=".5" cy=".34" r=".82">
    <stop offset="0" stop-color="#8E2A3E"/><stop offset=".5" stop-color="#56142A"/><stop offset="1" stop-color="#26060F"/>
  </radialGradient>
  <linearGradient id="glass" x1=".2" y1="0" x2=".72" y2="1">
    <stop offset="0" stop-color="#FFE9CF" stop-opacity=".62"/><stop offset=".38" stop-color="#E58B86" stop-opacity=".34"/>
    <stop offset=".75" stop-color="#A63349" stop-opacity=".42"/><stop offset="1" stop-color="#FFC58A" stop-opacity=".6"/>
  </linearGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFF8EA"/><stop offset=".45" stop-color="#F0CF8E" stop-opacity=".55"/><stop offset="1" stop-color="#FFE3AE"/>
  </linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFF0CC"/><stop offset=".45" stop-color="#F2C877"/><stop offset="1" stop-color="#C98B3C"/>
  </linearGradient>
  <radialGradient id="light" cx=".5" cy=".72" r=".75">
    <stop offset="0" stop-color="#FFF6DC"/><stop offset="1" stop-color="#F7B75E"/>
  </radialGradient>
  <radialGradient id="glow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#FFB45E" stop-opacity=".55"/><stop offset="1" stop-color="#FFB45E" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="inside"><path d="${drop}"/></clipPath>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".035"/></filter>
  <filter id="shade" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".09"/></filter>`;

const mark = `
  <path d="${drop}" transform="translate(0 .09)" fill="#150308" opacity=".5" filter="url(#shade)"/>
  <path d="${drop}" fill="#6A1A2E"/>
  <path d="${drop}" fill="url(#glass)"/>
  <g clip-path="url(#inside)">
    <ellipse cx="0" cy=".5" rx=".8" ry=".62" fill="url(#glow)"/>
    <path d="${outer} ${inner}" fill="url(#gold)" fill-rule="evenodd"/>
    <path d="${inner} ${door}" fill="#4A1023" fill-rule="evenodd"/>
    <path d="${door}" fill="url(#light)"/>
    <rect x="-.5" y=".655" width="1" height=".055" rx=".0275" fill="url(#gold)"/>
    <path d="M-.56 .2 C-.56 -.16 -.3 -.36 -.14 -.58" fill="none" stroke="#FFF" stroke-width=".075" stroke-linecap="round" opacity=".6" filter="url(#soft)"/>
    <path d="${drop}" fill="none" stroke="url(#rim)" stroke-width=".07"/>
  </g>`;

// Themed icons use the shape alone, so the arch is cut out of the drop.
const oneColour = `
  <path fill="#FFF" fill-rule="evenodd" d="${drop} ${outer}"/>
  <path fill="#FFF" d="${door}"/>`;

const svg = (body, half, ground = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs>${defs}</defs>` +
  `${ground}<g transform="translate(512 512) scale(${half})">${body}</g></svg>`;
const ground = `<rect width="${size}" height="${size}" fill="url(#ground)"/>`;

// `half` is half the height of the drop. Android may crop the adaptive layers
// to the middle 66 of 108, and the splash on Android 12 to the middle two thirds.
const pictures = {
  icon: svg(mark, 400, ground),
  foreground: svg(mark, 274),
  background: svg('', 1, ground),
  monochrome: svg(oneColour, 274),
  splash: svg(mark, 420),
  splash_android12: svg(mark, 318),
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: size, height: size } });
for (const [name, picture] of Object.entries(pictures)) {
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${picture}`);
  writeFileSync(`${here}${name}.png`, await page.screenshot({ omitBackground: true }));
}
await browser.close();
