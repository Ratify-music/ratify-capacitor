// Builds the Android adaptive launcher icon from the Ratify badge.
//
// Android 8+ draws a launcher icon from two layers: a background (the
// colour in values/ic_launcher_background.xml, #080808 like the iOS icon and
// the launch screen) and a 108dp foreground that the launcher crops to a
// circle, squircle or rounded square. Only the middle 66dp is guaranteed to
// stay visible, so the round badge is scaled to 68dp (63% of the canvas):
// it fills a circle mask with a hairline of background around it and is
// never clipped by the other shapes.
//
// Source: assets-source/ratify-black-base44.png (see make-assets.mjs).
// Run with `node tools/make-android-icons.mjs` (also part of `npm run assets`).
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = path.join(root, 'assets-source', 'ratify-black-base44.png');
const res = path.join(root, 'android', 'app', 'src', 'main', 'res');

const BADGE_SHARE = 68 / 108;
const DENSITIES = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

// The badge without its transparent margin.
const badge = await sharp(source).trim({ threshold: 10 }).png().toBuffer();

for (const [density, size] of Object.entries(DENSITIES)) {
  const side = Math.round(size * BADGE_SHARE);
  const scaled = await sharp(badge)
    .resize(side, side, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: scaled, gravity: 'center' }])
    .png()
    .toFile(path.join(res, `mipmap-${density}`, 'ic_launcher_foreground.png'));
}
console.log('android/app/src/main/res/mipmap-*/ic_launcher_foreground.png');
