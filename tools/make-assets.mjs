// Builds the asset sources in assets/ from the Ratify badge, then
// `npm run assets` hands them to capacitor-assets. Re-run it whenever the
// client sends new artwork.
//
// Source: the globe badge from tools/badge.mjs (the client's logo of
// 4 Dec 2026, cut out as a true circle).
//
// App Store icons must be opaque. The badge fills the icon almost edge to
// edge, as the client asked (no black space around the red circle); only the
// corners that iOS rounds off show the site's #080808, which is also the
// launch screen and WebView colour.
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { badge, SURFACE } from './badge.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'assets');
mkdirSync(out, { recursive: true });

// Icon: a 1000px badge on 1024px, so the red rim keeps a hairline of margin
// where the icon mask meets it in the middle of each side.
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: SURFACE } })
  .composite([{ input: await badge(1000), gravity: 'center' }])
  .flatten({ background: SURFACE })
  .removeAlpha()
  .png()
  .toFile(path.join(out, 'icon-only.png'));

// Launch screen: the badge at 1100px in the middle of a 2732px square, the
// size capacitor-assets expects. ShellViewController places its spinner
// just below it (bottom edge at 50% + 20% of the height).
const splashBadge = await badge(1100);
for (const name of ['splash.png', 'splash-dark.png']) {
  await sharp({ create: { width: 2732, height: 2732, channels: 4, background: SURFACE } })
    .composite([{ input: splashBadge, gravity: 'center' }])
    .flatten({ background: SURFACE })
    .removeAlpha()
    .png()
    .toFile(path.join(out, name));
}
console.log('assets/: icon-only.png, splash.png, splash-dark.png');
