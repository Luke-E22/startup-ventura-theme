// Annual Benefit 2026 photos: builds the WebP sizes the site loads from the source photos in
// startup-ventura/assets/img/event/benefit-2026-NN.jpg.
//   node scripts/benefit-reel-images.mjs            rebuild the WebP files
//   node scripts/benefit-reel-images.mjs a.jpg ...  first copy these in as 01, 02, ... (in the order given)
//
// The 640 and 1086 files come from the .jpg. The committed .jpg files are 1086 px wide, too small
// for the 1600 file: those were made from the camera originals (2026-12-26) and are committed as
// they are. So this script writes a 1600 file only from a source that is wider than 1086 px, never
// enlarges one, and otherwise leaves the 1600 file on disk alone. gen.mjs reads each file's real
// width, so a 1600 file may be narrower (photo 15 is 1490 px) or missing (photo 03).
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
  const large = path.join(EVENT, `${base}-1600.webp`);
  for (const w of [640, 1086, ...(width > 1086 ? [1600] : [])]) {
    await sharp(path.join(EVENT, f)).resize({ width: Math.min(w, width) }).webp({ quality: 74 }).toFile(path.join(EVENT, `${base}-${w}.webp`));
  }
  const kb = (w) => `${w}: ${Math.round(fs.statSync(path.join(EVENT, `${base}-${w}.webp`)).size / 1024)} KB`;
  console.log(base, `source ${width} px`, kb(640), kb(1086), width > 1086 ? kb(1600) : fs.existsSync(large) ? '1600: kept' : '1600: none');
}
