import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// Правило из forever-wedding: favicon.ico (16/32/48), SVG-иконка, PNG-набор для PWA/Apple
// и manifest генерируются из одного исходника public/assets/icons/icon.svg.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDirectory = path.join(root, 'workspaces/app-frontend/public/assets/icons');
const publicDirectory = path.join(root, 'workspaces/app-frontend/public');
const sourceSvg = fs.readFileSync(path.join(iconsDirectory, 'icon.svg'));
const background = { r: 0xfb, g: 0xf5, b: 0xe4, alpha: 1 };
const sizes = [57, 64, 72, 76, 114, 120, 144, 152, 180, 192, 256, 384, 512];
const faviconSizes = [16, 32, 48];

async function renderPng(size) {
  return sharp(sourceSvg, { density: 300 })
    .resize(size, size, { fit: 'contain', background })
    .flatten({ background })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

for (const size of sizes) {
  const png = await renderPng(size);
  fs.writeFileSync(path.join(iconsDirectory, `icon-${size}x${size}.png`), png);
}

function buildIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  const entries = [];
  let offset = 6 + frames.length * 16;
  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(frame.png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += frame.png.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...frames.map((frame) => frame.png)]);
}

const faviconFrames = [];
for (const size of faviconSizes) faviconFrames.push({ size, png: await renderPng(size) });
fs.writeFileSync(path.join(publicDirectory, 'favicon.ico'), buildIco(faviconFrames));

const manifest = {
  name: 'StassieWine',
  short_name: 'StassieWine',
  description: 'Личная коллекция вин',
  start_url: '/',
  display: 'standalone',
  background_color: '#FBF5E4',
  theme_color: '#6B031D',
  icons: sizes.map((size) => ({
    src: `/assets/icons/icon-${size}x${size}.png`,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose: size >= 192 ? 'any maskable' : 'any',
  })),
};
fs.writeFileSync(path.join(publicDirectory, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`icons generated: ${sizes.length} PNG, favicon.ico (${faviconSizes.join('/')}), manifest.webmanifest.`);
