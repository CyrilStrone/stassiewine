import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDirectory = path.join(root, 'workspaces/app-frontend/public/assets/icons');
const publicDirectory = path.join(root, 'workspaces/app-frontend/public');
const sizes = [57, 64, 72, 76, 114, 120, 144, 152, 180, 192, 256, 384, 512];
const required = [
  path.join(iconsDirectory, 'icon.svg'),
  path.join(publicDirectory, 'favicon.ico'),
  path.join(publicDirectory, 'manifest.webmanifest'),
  ...sizes.map((size) => path.join(iconsDirectory, `icon-${size}x${size}.png`)),
];

const missing = required.filter((file) => !fs.existsSync(file) || fs.statSync(file).size === 0);
if (missing.length > 0) {
  console.error('Missing icon assets (run `pnpm build` to regenerate them via jenesei-plugin-vite):');
  for (const file of missing) console.error(` - ${path.relative(root, file)}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join(publicDirectory, 'manifest.webmanifest'), 'utf8'));
const manifestSizes = new Set((manifest.icons ?? []).map((icon) => icon.sizes));
// 180×180 — отдельный apple-touch-icon с фоном, в manifest не входит.
const missingInManifest = sizes.filter((size) => size !== 180 && !manifestSizes.has(`${size}x${size}`));
if (missingInManifest.length > 0) {
  console.error(`manifest.webmanifest is missing icons: ${missingInManifest.join(', ')}`);
  process.exit(1);
}

console.log(`icons check passed: ${required.length} assets and manifest.`);
