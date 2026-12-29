// Builds the one-page brief for cities and the County from brief-cities-county.html.
// Run locally (Playwright is not a build dependency):  node scripts/brief-cities-county.mjs [output.pdf]
// The page is US Letter, one page. The script fails if the content runs onto a second page.
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.join(here, '..', 'startup-ventura', 'assets', 'docs', 'startup-ventura-brief-cities-county.pdf');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
await page.goto(pathToFileURL(path.join(here, 'brief-cities-county.html')).href, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const over = await page.evaluate(() => document.body.scrollHeight - 1056);
if (over > 1) { await browser.close(); throw new Error(`The brief is ${over}px too tall for one page. Cut text or sizes.`); }
await page.pdf({ path: out, width: '8.5in', height: '11in', printBackground: true });
await browser.close();
console.log(`Wrote ${out}`);
