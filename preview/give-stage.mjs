// The guided Give page, phase 1: two looks for the opening screen, and the "how" screen.
// Run: node preview/give-stage.mjs   -> preview/site/give-a.html and give-b.html
// Nothing here is wired into gen.mjs, so the live /give is untouched until Luke picks a version.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'site');
const A = '../../startup-ventura/assets';
const ZEFFY = 'https://www.zeffy.com/donation-form/donate-to-startup-ventura';
const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const tile = (t, d, href, cls = '', attrs = '') => `<li><a class="gs-tile${cls}" href="${href}"${attrs}><b>${t}</b><span>${d}</span>${arrow}</a></li>`;
const later = ' data-later';
const page = (v) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Give | Version ${v.toUpperCase()}</title><meta name="robots" content="noindex"><meta name="theme-color" content="#0E181E">
<link rel="preload" href="${A}/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${A}/css/give-stage.css"><script>document.documentElement.className='js'</script></head>
<body><div class="gs gs--${v}" data-at="welcome">
${v === 'b' ? `<figure class="gs-photo"><img src="${A}/img/event/benefit-2026-01-1086.webp" srcset="${A}/img/event/benefit-2026-01-640.webp 640w, ${A}/img/event/benefit-2026-01-1086.webp 1086w" sizes="(max-width:820px) 100vw, 74vw" width="1086" height="724" alt="Guests laughing together at the bar at the Annual Benefit" fetchpriority="high"><figcaption>Annual Benefit, December 2026</figcaption></figure>` : ''}
<header class="gs-top"><a class="gs-logo" href="home.html"><img src="${A}/img/logo-white-notag.png" alt="Startup Ventura, home"></a><div class="gs-top__end"><a class="gs-ctl" href="#welcome" data-back hidden>Back</a><a class="gs-ctl gs-ctl--x" href="/" data-close aria-label="Close and leave the Give page"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></a></div></header>
<main class="gs-main">
<section class="gs-screen" data-screen="welcome" aria-labelledby="h-welcome">
  <div class="gs-head"><h1 class="gs-h" id="h-welcome" tabindex="-1">Thank you for considering <span class="gs-grad">a gift.</span></h1><p class="gs-lead">Startup Ventura helps founders build their companies in Ventura County. What would you like to do?</p></div>
  <ul class="gs-tiles">${tile('Give now', 'Card, check or donor-advised fund', '#ways', ' gs-tile--give')}${tile('See giving levels', 'From $1,000 to $25,000', '#levels', '', later)}${tile('Learn what we do', 'Our program and our impact', '#learn', '', later)}</ul>
  <div class="gs-foot"><p class="gs-say" role="status"></p><a class="gs-straight" href="${ZEFFY}" target="_blank" rel="noopener">Go straight to the donation form</a><p class="gs-small">501(c)(3) nonprofit. EIN 39-2204612. Gifts are tax-deductible to the extent allowed by law. Gifts made by December 31 count toward this tax year.</p></div>
</section>
<section class="gs-screen" data-screen="ways" aria-labelledby="h-ways">
  <div class="gs-head"><h2 class="gs-h gs-h--q" id="h-ways" tabindex="-1">How would you like to give?</h2></div>
  <ul class="gs-tiles gs-tiles--4">${tile('Credit card', 'Up to $10,000 online', '#card', '', later)}${tile('Donor-advised fund', 'Gifts of $1,000 or more', '#fund', '', later)}${tile('Check', 'By mail', '#check', '', later)}${tile('Another way', 'Bank transfer, stock or an employer match', '#other', '', later)}</ul>
  <div class="gs-foot"><p class="gs-say" role="status"></p><p class="gs-small">You receive a tax receipt for your gift. Questions? Write to Luke Erickson, Executive Director, at <a href="mailto:luke@startupventura.com">luke@startupventura.com</a>.</p></div>
</section>
</main></div>
<script src="${A}/js/give-stage.js"></script></body></html>`;
fs.mkdirSync(OUT, { recursive: true });
for (const v of ['a', 'b']) fs.writeFileSync(path.join(OUT, `give-${v}.html`), page(v));
console.log('wrote give-a.html and give-b.html');
