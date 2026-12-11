// Annual Benefit 2026 highlight reel: builds the WebP sizes the reel loads from the
// source photos in startup-ventura/assets/img/event/benefit-2026-NN.jpg.
//   node scripts/benefit-reel-images.mjs            rebuild the WebP files
//   node scripts/benefit-reel-images.mjs a.jpg ...  first copy these in as 01, 02, ... (in the order given)
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const EVENT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'startup-ventura', 'assets', 'img', 'event');
const name = (n) => `benefit-2026-${String(n).padStart(2, '0')}`;
process.argv.slice(2).forEach((src, i) => fs.copyFileSync(src, path.join(EVENT, `${name(i + 1)}.jpg`)));
const sources = fs.readdirSync(EVENT).filter((f) => /^benefit-2026-\d\d\.jpg$/.test(f)).sort();
for (const f of sources) {
  const base = f.replace(/\.jpg$/, '');
  const { width } = await sharp(path.join(EVENT, f)).metadata();
  for (const w of [640, 1086]) {
    await sharp(path.join(EVENT, f)).resize({ width: Math.min(w, width) }).webp({ quality: 74 }).toFile(path.join(EVENT, `${base}-${w}.webp`));
  }
  console.log(base, width, fs.statSync(path.join(EVENT, `${base}-640.webp`)).size, fs.statSync(path.join(EVENT, `${base}-1086.webp`)).size);
}
