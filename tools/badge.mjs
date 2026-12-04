// The round Ratify badge, cut out of the client's logo file, for the icon and
// launch-screen scripts (make-assets.mjs, make-android-icons.mjs).
//
// Source: assets-source/ratify-globe-logo-2026-12.png, the globe badge the
// client sent on 4 Dec 2026 (640px, on white) when she asked for icons
// without the black space around the red circle.
//
// The file needs two corrections before it can fill an icon:
//   - it sits on white, so the badge is cut out with a circle a few pixels
//     inside the red rim (no white fringe), leaving transparent corners;
//   - it is about 2% taller than wide (radius 270px across, 275px down), so
//     its bounding box is scaled back to a square, making the rim a true circle.
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const BADGE_SOURCE = path.join(root, 'assets-source', 'ratify-globe-logo-2026-12.png');
export const SURFACE = { r: 8, g: 8, b: 8, alpha: 1 };

/** The badge's bounding box: every pixel that isn't near-white. */
async function badgeBox(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = 0, bottom = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      const ink = data[i + 3] > 20 && (data[i] < 200 || data[i + 1] < 200 || data[i + 2] < 200);
      if (!ink) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * The badge as a `size`-pixel square PNG buffer: a true circle filling the
 * square edge to edge, transparent outside it.
 */
export async function badge(size) {
  const box = await badgeBox(BADGE_SOURCE);
  const work = 2048;
  const square = await sharp(BADGE_SOURCE)
    .extract(box)
    .resize(work, work, { fit: 'fill', kernel: 'lanczos3' })
    .png()
    .toBuffer();
  // About 1.5 source pixels inside the rim's outer edge, where the
  // anti-aliasing into the white background ends.
  const inset = Math.ceil((1.6 * work) / box.width);
  const r = work / 2 - inset;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${work}" height="${work}"><circle cx="${work / 2}" cy="${work / 2}" r="${r}" fill="#fff"/></svg>`
  );
  const cut = await sharp(square).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  // Crop to the circle, so `size` is its diameter.
  return sharp(cut)
    .extract({ left: inset, top: inset, width: work - 2 * inset, height: work - 2 * inset })
    .resize(size, size, { kernel: 'lanczos3' })
    .png()
    .toBuffer();
}
