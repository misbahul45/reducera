// Standalone brand-asset generator.
// Generates icon.svg, favicon.png, apple-touch-icon.png, manifest icons, and og preview.
//
// Usage: node apps/web/scripts/build-brand-assets.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '..', 'public');

const BRAND = {
  primary: '#58CC02',
  primaryTop: '#8BE04A',
  primaryDepth: '#3E9A00',
  secondary: '#49C0F8',
  secondaryDepth: '#2D8FC4',
  gold: '#FFC800',
  goldDepth: '#C79A00',
  pearlEdge: '#49C0F8',
};

const MARK_ART = `
  <defs>
    <linearGradient id="badge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BRAND.primaryTop}"/>
      <stop offset="1" stop-color="${BRAND.primary}"/>
    </linearGradient>
    <radialGradient id="pearl" cx="0.34" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.5" stop-color="#F4FBFF"/>
      <stop offset="1" stop-color="${BRAND.pearlEdge}"/>
    </radialGradient>
    <clipPath id="clip"><rect width="48" height="45" rx="13"/></clipPath>
  </defs>
  <rect y="3" width="48" height="45" rx="13" fill="${BRAND.primaryDepth}"/>
  <rect width="48" height="45" rx="13" fill="url(#badge)"/>
  <g clip-path="url(#clip)">
    <ellipse cx="24" cy="-6" rx="34" ry="16" fill="#FFFFFF" opacity="0.14"/>
    <circle cx="24" cy="22" r="10.5" fill="url(#pearl)"/>
    <ellipse cx="20.2" cy="17.8" rx="3.6" ry="2.2" transform="rotate(-28 20.2 17.8)" fill="#FFFFFF" opacity="0.9"/>
    <path d="M-4 34 Q2 30 8 34 T20 34 T32 34 T44 34 T56 34 V50 H-4 Z" fill="${BRAND.secondary}"/>
    <path d="M-4 40 Q2 36 8 40 T20 40 T32 40 T44 40 T56 40 V50 H-4 Z" fill="${BRAND.secondaryDepth}"/>
  </g>
  <path d="M38 4.5 Q38 9 42.5 9 Q38 9 38 13.5 Q38 9 33.5 9 Q38 9 38 4.5 Z" fill="${BRAND.gold}" stroke="${BRAND.goldDepth}" stroke-width="0.7" stroke-linejoin="round"/>
  <path d="M10.5 9.4 Q10.5 12 13.1 12 Q10.5 12 10.5 14.6 Q10.5 12 7.9 12 Q10.5 12 10.5 9.4 Z" fill="#FFFFFF" opacity="0.9"/>
`;

const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${MARK_ART}</svg>`;

const FULL_BLEED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <rect width="96" height="96" fill="#1D6FB8"/>
  <g transform="translate(14 12) scale(1.4167)">${MARK_ART}</g>
</svg>`;

async function render(svg, size) {
  return sharp(Buffer.from(svg), { density: Math.max(72, Math.round((size / 48) * 72 * 2)) })
    .resize(size, size)
    .png()
    .toBuffer();
}

function icoFrom(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const directory = [];
  let offset = 6 + entries.length * 16;
  for (const { size, data } of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    directory.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...directory, ...entries.map((entry) => entry.data)]);
}

function makeOgPng() {
  const w = 1200;
  const h = 630;
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const t = y / h;
      png.data[i] = Math.round(0x0b * (1 - t) + 0x1c * t);
      png.data[i + 1] = Math.round(0x72 * (1 - t) + 0x5d * t);
      png.data[i + 2] = Math.round(0x85 * (1 - t) + 0x99 * t);
      png.data[i + 3] = 255;
    }
  }
  return png;
}

function pngBuffer(png) {
  const chunks = [];
  chunks.push(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return Buffer.concat([...chunks, PNG.sync.write(png)]);
}

async function main() {
  mkdirSync(resolve(OUT_DIR, 'images', 'seo'), { recursive: true });
  mkdirSync(resolve(OUT_DIR, 'icons'), { recursive: true });

  writeFileSync(resolve(OUT_DIR, 'icon.svg'), MARK_SVG);

  for (const size of [32, 96]) {
    writeFileSync(resolve(OUT_DIR, `favicon-${size}x${size}.png`), await render(MARK_SVG, size));
  }
  const icoEntries = [];
  for (const size of [16, 32, 48]) icoEntries.push({ size, data: await render(MARK_SVG, size) });
  writeFileSync(resolve(OUT_DIR, 'favicon.ico'), icoFrom(icoEntries));

  const bleed = (size) => render(FULL_BLEED_SVG, size);
  writeFileSync(resolve(OUT_DIR, 'apple-touch-icon.png'), await bleed(180));
  writeFileSync(resolve(OUT_DIR, 'web-app-manifest-192x192.png'), await bleed(192));
  writeFileSync(resolve(OUT_DIR, 'web-app-manifest-512x512.png'), await bleed(512));
  writeFileSync(resolve(OUT_DIR, 'icons/icon-192.png'), await bleed(192));
  writeFileSync(resolve(OUT_DIR, 'icons/icon-512.png'), await bleed(512));
  writeFileSync(resolve(OUT_DIR, 'images/seo/reducera-preview.png'), pngBuffer(makeOgPng()));

  console.log('Brand assets written to', OUT_DIR);
}

main().catch((err) => {
  console.error('build-brand-assets failed:', err);
  process.exit(1);
});
