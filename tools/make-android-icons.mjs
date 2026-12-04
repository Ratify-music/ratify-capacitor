// Builds the Android launcher icons, launch screens and the Play listing icon
// from the Ratify badge (tools/badge.mjs: the client's globe logo of
// 4 Dec 2026, cut out as a true circle).
//
// Android 8+ draws a launcher icon from two layers: a background (the
// colour in values/ic_launcher_background.xml, #080808 like the iOS icon and
// the launch screen) and a 108dp foreground that the launcher crops to a
// circle, squircle or rounded square of 72dp. The client asked for no black
// space around the red circle, so the badge is 71dp (66% of the canvas): it
// fills a circle mask to a hairline, touches the middle of each side of the
// other shapes, and only their corners show the background. Every one of
// those shapes contains the 72dp circle, so nothing of the badge is clipped.
// Android 12+ also uses this icon for its launch screen.
//
// Older layers, regenerated so no old artwork is left in the app:
//   mipmap-*/ic_launcher(_round).png   pre-adaptive icons (unused from minSdk 26)
//   drawable*/splash.png               the Android 8–11 launch screen
// And store/android/play-icon-512.png for the Play listing (uploaded by hand).
//
// Run with `node tools/make-android-icons.mjs` (also part of `npm run assets`).
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { badge, SURFACE } from './badge.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const res = path.join(root, 'android', 'app', 'src', 'main', 'res');
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

const BADGE_SHARE = 71 / 108;
const FOREGROUND = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
const LEGACY = { ldpi: 36, mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

const onCanvas = async (size, side, background) =>
  sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: await badge(side), gravity: 'center' }])
    .png();

for (const [density, size] of Object.entries(FOREGROUND)) {
  await (await onCanvas(size, Math.round(size * BADGE_SHARE), CLEAR))
    .toFile(path.join(res, `mipmap-${density}`, 'ic_launcher_foreground.png'));
}

for (const [density, size] of Object.entries(LEGACY)) {
  const dir = path.join(res, `mipmap-${density}`);
  if (!existsSync(dir)) continue;
  // Square icon: the badge on the dark background, nearly edge to edge.
  await (await onCanvas(size, Math.round(size * 0.96), SURFACE)).flatten({ background: SURFACE }).removeAlpha()
    .toFile(path.join(dir, 'ic_launcher.png'));
  // Round icon: the badge itself.
  await (await onCanvas(size, size, CLEAR)).toFile(path.join(dir, 'ic_launcher_round.png'));
}

// Launch screens (Android 8–11): the badge at 42% of the shorter side, as
// before, centred on #080808, in every drawable folder that has one.
let splashes = 0;
for (const dir of readdirSync(res).filter((d) => d.startsWith('drawable'))) {
  const file = path.join(res, dir, 'splash.png');
  if (!existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  const side = Math.round(Math.min(width, height) * 0.42);
  const art = await badge(side);
  const png = await sharp({ create: { width, height, channels: 4, background: SURFACE } })
    .composite([{ input: art, gravity: 'center' }])
    .flatten({ background: SURFACE })
    .removeAlpha()
    .png()
    .toBuffer();
  writeFileSync(file, png);
  splashes++;
}

// Play listing icon: 512px, opaque. Play rounds the corners itself.
const store = path.join(root, 'store', 'android');
mkdirSync(store, { recursive: true });
await (await onCanvas(512, 500, SURFACE)).flatten({ background: SURFACE }).removeAlpha()
  .toFile(path.join(store, 'play-icon-512.png'));

console.log(`Android: launcher foregrounds, legacy icons, ${splashes} launch screens, store/android/play-icon-512.png`);
