// Generates a fully click-navigable static preview of the Startup Ventura site
// into preview/site/*.html, sharing one header/footer with the production nav,
// wiring the real stylesheet + JS, and binding Give to the real Zeffy modal.
// This is a VERIFICATION/DEMO artifact only — the WordPress theme is the source
// of truth. Run: node preview/gen.mjs
import fs from 'fs';
import path from 'path';
import { FAQ_CATEGORIES, faqPlain } from './faq-data.mjs';
import { APPS_PHASE, APPS_OPEN, APPS_OPEN_AT, APPS_CLOSE_AT, APPS_GRACE_HOURS, AP } from './apps-phase.mjs';
import { founderStage, founderTimeline } from './founder-application.mjs';
import { visionTimeline } from './vision-timeline.mjs';
import { FORMS } from '../netlify/functions/lib/map-submission.mjs';
import { EXPERTISE, HELP_WAYS, TIME, LIMITS } from '../netlify/functions/lib/mentor-lists.mjs';
import { FEEDS, SITE_ORIGIN, anchorFor, feedEvents, calendarText, googleCopyUrl, nextOccurrence, repeatLabel, singleText, subscribeLinks, timeLabel } from './calendar.mjs';
import { createRequire } from 'node:module';
// The donor calculator's words come from the same code the browser runs (see giftCalc).
const { describeGift, money: giftMoney } = createRequire(import.meta.url)('../startup-ventura/assets/js/gift-calc.js');

// Home hero, Mentors slide. On since 2026-12-09: mentor applications opened at the Annual
// Benefit and run in the member portal. Without a photo the slide uses the plain navy
// backdrop, like the News slide. To give it a photo: run  node scripts/hero-mentor-images.mjs <photo>
// (it saves startup-ventura/assets/img/hero-mentor.jpg and builds the two WebP sizes the
// hero loads) and commit the three files; the slide picks them up on the next build.
const HERO_MENTOR_TAB = true;
const HERO_MENTOR_FILES = ['hero-mentor.jpg', 'hero-mentor-960.webp', 'hero-mentor-1600.webp'];
const HERO_MENTOR_PHOTO = HERO_MENTOR_FILES.every((name) => fs.existsSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'startup-ventura', 'assets', 'img', name)));

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'site');
// Clean first so removed/renamed pages never linger as stale files (which
// build-dist would otherwise copy into the deploy).
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const A = '../../startup-ventura/assets'; // assets path from preview/site/*.html

// Mentor wall (2026-10-27): data/mentors.json is the committed snapshot that
// scripts/fetch-mentors.mjs refreshes from Notion at build time (only rows with
// Consent and Published both checked). The wall launches once eight people are
// published; until then /mentors exists noindex for preview and there is no nav
// item, footer link or homepage strip.
const MENTORS_JSON = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'data', 'mentors.json');
const ROLE_RANK = { Board: 0, Advisor: 1, Mentor: 2, Speaker: 3 };
const byOrderThenName = (a, b) => ((a.order == null) - (b.order == null)) || ((a.order ?? 0) - (b.order ?? 0)) || a.name.localeCompare(b.name);
const MENTORS = (fs.existsSync(MENTORS_JSON) ? JSON.parse(fs.readFileSync(MENTORS_JSON, 'utf8')) : [])
  .sort((a, b) => ((ROLE_RANK[a.role] ?? 9) - (ROLE_RANK[b.role] ?? 9)) || byOrderThenName(a, b));
const MENTOR_WALL_MIN = 8;
const MENTOR_WALL_LIVE = MENTORS.length >= MENTOR_WALL_MIN;

// Give goes STRAIGHT to Zeffy's hosted donation page in a new tab. The embedded
// modal (embed-form-script.min.js) was removed 2026-07-18 for Ad Grants perf:
// it pulled Stripe/hCaptcha/reCAPTCHA/GooglePay/HubSpot/Amplitude onto EVERY
// page (~27 third-party cookies, Best Practices ~74, heavy mobile blocking).
// main.js still appends stored UTM params to any zeffy.com href.
// Since 2026-12-12 (Luke) the Give buttons around the site (header, mobile menu, closing
// bands, the photo reel) open the Give page first, so a donor sees the Founder's Circle
// levels, the Candid seal and the EIN before the payment form. The buttons that open Zeffy
// are the ones at the point of giving: the big button and the level buttons on /give (and
// the level buttons on For Foundations), and "Give now" on /giving, the Ad Grants page.
// give(..., direct = true) makes a button open Zeffy; page() does it for every Give
// button on /give itself, so that page never links to itself.
const ZEFFY = 'https://www.zeffy.com/donation-form/donate-to-startup-ventura';
// Card gifts of $1,000 and more (2026-12-15, Luke): our Zeffy form takes no card from $1,000 up, so
// the levels also link to the Stripe donation page. It is a plain link in a new tab: no Stripe code
// loads here. The donor types the amount there. Stripe's default ceiling for a pay-what-you-want
// link is $10,000, so the $25,000 level has no card link. A payment on Stripe does not reach
// /thank-you from here, so it does not fire the donate event.
const STRIPE_GIVE = 'https://donate.stripe.com/bJe4gzb2b2iq7lE3084gg03';
const STRIPE_MAX = 10000;
// The fee stated under the levels was read from this account's own charges on 2026-12-15 (2.2% plus
// 30 cents; one card cost 3.5%, so the page says "most"). Recheck it if Stripe changes its rates.
const GIVE_ZEFFY_ATTRS = `href="${ZEFFY}" target="_blank" rel="noopener"`;

// Year-end giving accents (2026-12-13, Luke): through December 31 the Give buttons wear a gold
// ribbon and bow, strings of lights hang across a few dark sections, and the Get involved
// pop-up opens once for a new visitor with Give leading it. Button colors do not change.
// HOLIDAY_UNTIL is the one gate. The first build after it drops all of this (the nightly
// rebuild runs at 5 to 6 AM Pacific), and the same moment is baked into each page, so the
// browser switches the accents off at midnight without waiting for that build.
// The styles and the light animation live in assets/css/seasonal.css and assets/js/seasonal.js
// (bump SEASONAL_VERSION when they change). This is separate from SEASONS further down, which
// recolors labels and waves and stays paused.
// See either state at any date: HOLIDAY=1 node preview/gen.mjs, or HOLIDAY=0.
const HOLIDAY_UNTIL = '2027-01-01T00:00:00-08:00';
const HOLIDAY_UNTIL_MS = Date.parse(HOLIDAY_UNTIL);
const HOLIDAY = process.env.HOLIDAY !== undefined ? process.env.HOLIDAY === '1' : Date.now() < HOLIDAY_UNTIL_MS;
// The decorations (ribbons, bows, the strings of lights, the ring of lights round the pop-up) came
// down on 2026-12-25 at Luke's request. The year-end giving wording and the pop-up that opens
// once for a new visitor still follow HOLIDAY. Set this to HOLIDAY to hang them again next year.
const HOLIDAY_DECOR = false;
const giftBow = (cls = 'giftwrap__bow') => `<svg class="${cls}" viewBox="0 0 56 34" aria-hidden="true" focusable="false"><path d="M27 17 15 32l5.5-1.2 2 3.200L30 19z" fill="#D9A93A"/><path d="M29 17l12 15-5.500-1.200-2 3.200L26 19z" fill="#E3B84E"/><path d="M28 15C21 3 7 0 3.500 7.500 0 15.500 13 20.500 28 15z" fill="#F2CC6B"/><path d="M28 15C35 3 49 0 52.500 7.500 56 15.500 43 20.500 28 15z" fill="#F2CC6B"/><path d="M27 14.500C21.500 8.500 13 6.500 10 10c-2 3.500 6 6 17 4.500z" fill="#C9982E"/><path d="M29 14.500C34.500 8.500 43 6.500 46 10c2 3.500-6 6-17 4.500z" fill="#C9982E"/><rect x="23" y="10" width="10" height="10" rx="3" fill="#F7DC8E" stroke="#C9982E"/></svg>`;
// The ribbon and bow on a Give button or the pop-up's Give card.
const giftWrap = () => HOLIDAY_DECOR ? `<span class="giftwrap" aria-hidden="true"><span class="giftwrap__ribbon"></span>${giftBow()}</span>` : '';
// The label above a heading: <p class="eyebrow eyebrow--flag">. main.css puts a small flag in the
// logo's four blues in front of it (Luke's pick, 2026-12-26, in place of the coral wave rule).
// Write labels in sentence case, since they are no longer set in capitals.
// The period that ends a heading is coral. Headings stay plain text in this file; page() adds the span.
// The Give page is left out: coral there is for giving money only.
const coralPeriods = (html) => html.replace(/(<(h1|h2)\b[^>]*>|<p class="mission">)((?:(?!<\/(?:h1|h2|p)>)[\s\S])*?)\.((?:\s*<\/span>)*\s*)(?=<\/(?:h1|h2|p)>)/g, '$1$3<span class="stop">.</span>$4');
const band = (d, f, extra = '') => `<div class="band"><svg viewBox="0 0 1440 320" preserveAspectRatio="none"><path d="${d}" fill="${f}"/></svg>${extra}</div>`;
const WAVE_BANDS = [
  ['M0,90 C300,45 560,125 840,80 C1080,40 1260,110 1440,75 L1440,320 L0,320 Z', '#78B4D8'],
  ['M0,140 C300,95 560,175 840,130 C1080,90 1260,160 1440,125 L1440,320 L0,320 Z', '#5484A8'],
  ['M0,190 C300,145 560,225 840,180 C1080,140 1260,210 1440,175 L1440,320 L0,320 Z', '#316194'],
  ['M0,240 C300,195 560,275 840,230 C1080,190 1260,260 1440,225 L1440,320 L0,320 Z', '#243C48'],
];
const waveFull = `<div class="wave" aria-hidden="true">
${WAVE_BANDS.map(([d, f]) => band(d, f)).join('\n')}
</div>`;
const waveDivider = `<div class="wave-divider" aria-hidden="true"><svg viewBox="0 0 1440 70" preserveAspectRatio="none" width="100%" height="64"><path d="M0,32 C300,6 560,56 840,33 C1080,14 1260,50 1440,30 L1440,70 L0,70 Z" fill="#78B4D8" opacity=".20"></path><path d="M0,42 C300,16 560,64 840,42 C1080,22 1260,56 1440,38 L1440,70 L0,70 Z" fill="#5484A8" opacity=".18"></path></svg></div>`;

// "Talk with Luke", for the gifts no online form can take ($25,000 and up). Luke, 2026-12-29: "can
// we set up a calendly idela for the talk with luke about this level", then "lets do a hour in person
// if they're considering that level". LUKE_BOOKING is the address of that one-hour, in-person
// meeting on his Calendly (read from his account, 2026-12-29). The button opens it in a new tab and
// a small "Or email Luke" link sits beside it. Build with LUKE_BOOKING= (empty) and every such
// button emails him instead. Use only an address from Luke's own Calendly: a guessed one would send
// donors to a stranger. If he renames the meeting's link there, change it here too.
const LUKE_BOOKING = process.env.LUKE_BOOKING ?? 'https://calendly.com/startupventura/new-meeting';
if (LUKE_BOOKING && !/^https:\/\/calendly\.com\/[A-Za-z0-9_\-\/]+$/.test(LUKE_BOOKING)) throw new Error(`LUKE_BOOKING is not a Calendly booking address: ${LUKE_BOOKING}`);
const lukeMail = (subject) => `mailto:luke@startupventura.com?subject=${encodeURIComponent(subject)}`;
// The attributes of a "Talk with Luke" link, and the words that tell a screen reader it opens a tab.
const talkAttrs = (subject) => (LUKE_BOOKING ? `href="${LUKE_BOOKING}" target="_blank" rel="noopener"` : `href="${lukeMail(subject)}"`);
const talkNewTab = (cls) => (LUKE_BOOKING ? `<span class="${cls}"> (opens in a new tab)</span>` : '');
const give = (loc, cls = '', note = '', label = 'Give', direct = false) =>
  `<a class="btn btn--give${cls ? ' ' + cls : ''}${HOLIDAY_DECOR && !cls.includes('btn--full') ? ' btn--gift' : ''}" ${direct ? GIVE_ZEFFY_ATTRS : 'href="give.html"'} data-cta="give" data-cta-location="${loc}">${cls.includes('btn--full') ? '' : giftWrap()}${label}</a>${note ? `<p class="cta-note give-note">${note}</p>` : ''}`;
const apply = (label = AP.btn, cls = 'btn--outline', loc = '') => `<a class="btn ${cls}" href="apply.html" data-cta="apply"${loc ? ` data-cta-location="${loc}"` : ''}>${label}</a>`;
// Member portal, where the mentor applications live. The link opens its create-account tab and
// carries the person on to the application they sent from here, once signed in.
// PORTAL_URL (the same variable the submit function reads) points a preview at the staging portal.
const PORTAL = (process.env.PORTAL_URL || 'https://app.startupventura.com').replace(/\/+$/, '');
const PORTAL_MENTOR = `${PORTAL}/sign-in?tab=create&amp;next=/me/mentor/apply`;
// Where someone who has applied finds the application by email, sees where it stands and adds it to
// an account (Luke, 2026-12-30: "make sure it asks if they already submitted a form they can search
// and claim the account").
const PORTAL_FIND = `${PORTAL}/find-application`;
// Since 2026-12-29 every "Apply to mentor" button opens the guided sign-up at /mentor-signup, not
// the portal (Luke: "what do you think about having the mentor sign up have a similar walk through?
// i feel its confusing with the form and the apply button"). Since 2026-12-30 it is the whole
// application: Send files it in the portal, and an account is a choice on /thanks-mentor
// (Luke's pick, "Yes, one application").
const MENTOR_SIGNUP = 'mentor-signup.html';
// Where a founder applies (preview/founder-application.mjs).
const FOUNDER_APPLICATION = 'founder-application.html';
const startApplication = (loc, cls = 'btn--blue btn--lg', label = AP.formBtn) => `<a class="btn ${cls}" href="${FOUNDER_APPLICATION}" data-cta="founder-application" data-cta-location="${loc}">${label}</a>`;
const mentorApply = (loc, cls = 'btn--blue', label = 'Apply to mentor') => `<a class="btn ${cls}" href="${MENTOR_SIGNUP}" data-cta="mentor-apply" data-cta-location="${loc}">${label}</a>`;
const mentorPortal = (loc, cls = 'btn--blue', label = 'Create an account to track it') => `<a class="btn ${cls}" href="${PORTAL_MENTOR}" data-cta="mentor-portal" data-cta-location="${loc}">${label}</a>`;
// What a mentor can expect, in the order Luke gave (2026-12-29): "Mentor application in founder
// applications open, founders selected then mentors are selected based on the founders needs".
// Applying is not a promise of a match, and the last line says so. "Expect to hear from us in the
// spring" and the time line ("Give what your schedule allows...") are from the video script Luke
// approved the same day; he had said of "an hour counts": "true but i dont love the wording".
const MENTOR_ORDER = [
  ['Mentor applications are open now.', ''],
  APPS_OPEN ? ['Founder applications are open.', ' They close in late February 2027.'] : ['Founder applications open January 11, 2027', ' and close in late February.'],
  ['We choose five to ten companies', ' for the Spring 2027 cohort.'],
  ['We pick mentors', ' to fit what those founders need. Expect to hear from us in the spring.'],
];
// The second sentence is Luke's choice of 2026-12-29 for mentors who are not picked ("We keep you
// in mind for the next cohort"), in the words of the new mentor video's script.
const MENTOR_NO_PROMISE = 'We match mentors to the founders in the cohort, so applying does not guarantee a match. If we do not pick you this time, we keep your application and look at it again for the next cohort.';
// The same steps once the application is in. The portal shows them too (lib/mentor/timeline.ts).
const MENTOR_AFTER = [['Your application is in.', ' There is nothing else you have to do.'], ...MENTOR_ORDER.slice(1)];
const mentorOrder = (cls, steps = MENTOR_ORDER) => `<ol class="${cls}">${steps.map(([b, rest]) => `<li><b>${b}</b>${rest}</li>`).join('')}</ol>`;
const partnerBtn = (label = 'Partner with us', cls = 'btn--outline') => `<a class="btn ${cls}" href="partner.html" data-cta="partner">${label}</a>`;

// ---------------------------------------------------------------------------
// Annual Benefit 2026 (added 2026-11-12): the event page (benefit.html), the
// header button, the home hero slide and the site-wide pop-up. Every event fact lives
// in BENEFIT. BENEFIT.end is the one date gate. Once it passes, the header button,
// the hero slide, the pop-up and the RSVP modal wiring are no longer built, and the
// same timestamp is baked into the pages (data-benefit-until) so the slide, the
// pop-up and the modal also switch off in the browser between nightly rebuilds.
// The event page itself stays up.
const BENEFIT = {
  name: 'Startup Ventura Annual Benefit',
  start: '2026-12-09T18:00:00-08:00',
  end: '2026-12-09T21:00:00-08:00', // 9 PM America/Los_Angeles
  venue: 'Transmission Brewing Rooftop',
  street: '1098 E Front St', city: 'Ventura', region: 'CA', zip: '93001',
  email: 'luke@startupventura.com',
  phone: '651-263-2440',
  // Zeffy ticketing campaign: change these three here and nowhere else.
  zeffyPage: 'https://www.zeffy.com/en-US/ticketing/annual-benefit-3',
  zeffyModal: 'https://www.zeffy.com/embed/ticketing/annual-benefit-3?modal=true',
  zeffyEmbedPath: '/embed/ticketing/annual-benefit-3',
  // Rooftop photo: benefit-rooftop.jpg is the source; scripts/benefit-images.mjs
  // rebuilds the WebP set and the JPEG fallback from it.
  photo: `${A}/img/event/benefit-rooftop`,
  alt: 'The Transmission Brewing rooftop deck at sunset, with the Ventura coastline behind it',
};
const BENEFIT_END_MS = Date.parse(BENEFIT.end);
// BENEFIT_NOW=<ISO time> builds the site as if it were that moment (to check the gate).
const BENEFIT_BUILD_NOW = process.env.BENEFIT_NOW ? Date.parse(process.env.BENEFIT_NOW) : Date.now();
const BENEFIT_LIVE = BENEFIT_BUILD_NOW < BENEFIT_END_MS;
const BENEFIT_ADDRESS = `${BENEFIT.street}, ${BENEFIT.city}, ${BENEFIT.region} ${BENEFIT.zip}`;
// Date strings for the home hero, read from BENEFIT so they cannot drift from it.
const benefitFmt = (opts, iso = BENEFIT.start) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', ...opts }).format(new Date(iso)).replace(/\s/g, ' ');
const BENEFIT_DAY = benefitFmt({ weekday: 'long', month: 'long', day: 'numeric' }); // Wednesday, December 9
const BENEFIT_DAY_SHORT = benefitFmt({ month: 'short', day: 'numeric' }); // Dec 9
const BENEFIT_HOURS = `${benefitFmt({ hour: 'numeric' }).replace(/ [AP]M$/, '')} to ${benefitFmt({ hour: 'numeric' }, BENEFIT.end)}`; // 6 to 9 PM
const BENEFIT_PLACE = `${BENEFIT.venue.replace(/ Rooftop$/, '')}, ${BENEFIT.city}`; // Transmission Brewing, Ventura
// Responsive rooftop photo. lazySrc leaves src and srcset in data- attributes so
// nothing downloads until main.js asks for it: the pop-up when it opens (section
// 18), the home hero once the page has loaded (section 19). attrs: extra attributes.
const benefitPhoto = ({ cls = '', sizes = '100vw', eager = false, lazySrc = false, widths = [640, 960, 1600, 2400], attrs = '' } = {}) => {
  const set = widths.map((w) => `${BENEFIT.photo}-${w}.webp ${w}w`).join(', ');
  const c = cls ? ` class="${cls}"` : '';
  if (lazySrc) return `<img${c}${attrs ? ' ' + attrs : ''} data-src="${BENEFIT.photo}-960.webp" data-srcset="${set}" sizes="${sizes}" width="1600" height="900" alt="${BENEFIT.alt}" decoding="async">`;
  return `<picture><source type="image/webp" srcset="${set}" sizes="${sizes}"><img${c} src="${BENEFIT.photo}-1600.jpg" width="1600" height="900" alt="${BENEFIT.alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></picture>`;
};
const benefitSticker = (cls = '') => `<p class="benefit-sticker${cls ? ' ' + cls : ''}"><span class="benefit-sticker__top">Included</span><span class="benefit-sticker__main">Food</span><span class="benefit-sticker__main">+ open bar</span></p>`;
// variant: 'page' (event page hero) or 'badge' (pop-up photo).
const benefitDate = (variant) => `<div class="benefit-date benefit-date--${variant}"><p class="benefit-date__day">${variant === 'badge' ? 'Wed &middot; Dec' : 'Wednesday'}</p>${variant === 'badge' ? '' : '<p class="benefit-date__mon">Dec</p>'}<p class="benefit-date__num">09</p><p class="benefit-date__time">${variant === 'page' ? '6 to 9 PM &middot; 2026' : '6 to 9 PM'}</p></div>`;
// cls: the event page's stacked headline by default; the home hero passes its own type classes.
const benefitHeadline = (tag, id = '', cls = 'benefit-headline') => `<${tag} class="${cls}"${id ? ` id="${id}"` : ''}><span>Rooftop.</span> <span>Founders.</span> <span>Executives.</span> <span class="benefit-headline__news">Big news.</span></${tag}>`;
// RSVP button for everywhere except the event page: Zeffy's linked-button markup
// (href = campaign page, zeffy-form-link = modal form). main.js section 18 opens
// the modal form on click, creating Zeffy's iframe only then, so no page loads
// Zeffy until someone asks for it (the reason the embed left the site in July).
// With JavaScript off, or after the event ends, it is a plain link to the campaign.
const benefitRsvp = (loc, cls = '') => `<a class="btn btn--blue btn--rsvp${cls ? ' ' + cls : ''}" href="${BENEFIT.zeffyPage}" zeffy-form-link="${BENEFIT.zeffyModal}" data-zeffy-title="${BENEFIT.name}" data-benefit-until="${BENEFIT_END_MS}" data-cta="benefit-rsvp" data-cta-location="${loc}">Get tickets</a>`;
// Site-wide pop-up (main.js section 18 opens it as the page loads, once
// per 14 days, never after the event). Not on the event page, the 404, the
// thank-you pages or the paid-traffic landing page and its success page.
const BENEFIT_POP_SKIP = /^(benefit|404|thank-you|connect|connected|giving|legacy-giving|mentor\.|thanks-)/;
const benefitPop = (file) => !BENEFIT_LIVE || BENEFIT_POP_SKIP.test(file) ? '' : `<div class="benefit-pop" id="sv-benefit-pop" role="dialog" aria-modal="true" aria-labelledby="sv-benefit-pop-h" data-benefit-until="${BENEFIT_END_MS}" hidden>
  <div class="benefit-pop__card">
    <button class="benefit-pop__close" type="button" aria-label="Close" data-benefit-pop-close="close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    ${benefitSticker('benefit-pop__sticker')}
    <div class="benefit-pop__scroll">
      <div class="benefit-pop__media">${benefitPhoto({ cls: 'benefit-pop__img', lazySrc: true, sizes: '(max-width:719px) 92vw, 400px', widths: [640, 960] })}${benefitDate('badge')}</div>
      <div class="benefit-pop__body">
        <p class="eyebrow">You are invited</p>
        <h2 class="benefit-pop__title" id="sv-benefit-pop-h">Rooftop. Founders. Executives. <span>Big news.</span></h2>
        <p class="benefit-pop__lede">The Startup Ventura Annual Benefit, on the rooftop at Transmission Brewing.</p>
        <ul class="benefit-pop__facts"><li><strong>Wednesday, December 9</strong> &middot; 6 to 9 PM</li><li><strong>1098 E Front St</strong> &middot; Ventura</li><li><strong>Tickets on sale now</strong> &middot; food and open bar included</li></ul>
        <div class="benefit-pop__actions">${benefitRsvp('popup')}<button class="btn btn--outline" type="button" data-benefit-pop-close="later">Maybe later</button></div>
      </div>
    </div>
  </div>
</div>`;
const candidSeal = (cls = '') => `<a class="candid-seal ${cls}" aria-label="Startup Ventura on Candid: 2026 Platinum Seal of Transparency" href="https://app.candid.org/profile/16385291/startup-ventura-39-2204612/?pkId=266ecad1-f625-40ab-acfb-c736d5b97833" target="_blank" rel="noopener"><img src="${A}/img/candid-platinum-seal-badge.webp" alt="Candid 2026 Platinum Seal of Transparency" width="150" height="150" loading="lazy"></a>`;
// Ventura Chamber of Commerce membership badge: static "Proud member of" lockup
// (self-hosted Chamber logo) linking to Startup Ventura's verified Chamber listing.
const chamberBadge = () => `<a class="chamber-badge" href="https://ventura.chambermaster.com/list/member/startup-ventura-38811" target="_blank" rel="noopener">
  <span class="chamber-badge__label">Proud member of the</span>
  <img class="chamber-badge__logo" src="${A}/img/partners/ventura-chamber-2x.webp" width="460" height="153" alt="Ventura Chamber of Commerce" loading="lazy" decoding="async">
</a>`;

const head = (e, h, lede = '') => `<header class="section-head section-head--left"><p class="eyebrow eyebrow--flag">${e}</p><h2 class="section-head__title display">${h}</h2>${lede ? `<p class="section-head__intro lede">${lede}</p>` : ''}</header>`;
// Centered section header.
const headC = (e, h, lede = '') => `<header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">${e}</p><h2 class="section-head__title display">${h}</h2>${lede ? `<p class="section-head__intro lede">${lede}</p>` : ''}</header>`;
// The Mead epigraph — one source so styling stays uniform everywhere the
// "small group" framing earns its place (Give, Donor Wall, About).
const MEAD_QUOTE = `<blockquote class="pull-quote">&ldquo;Never doubt that a small group of thoughtful, committed citizens can change the world; indeed, it is the only thing that ever has.&rdquo;<footer>Attributed to Margaret Mead</footer></blockquote>`;

// <picture> with WebP + a resized JPEG fallback. Variants are pre-generated by
// the image optimizer (committed into the assets tree), following the
// -360/-760 (content) or hero-960/hero-1600 naming. Any src without variants
// (e.g. PNG logos) degrades to a plain lazy <img>.
const pic = (src, { cls = '', w, h, style = '', alt = '', sizes = '100vw', eager = false } = {}) => {
  const bareJpg = src.replace(/\?.*$/, '');
  const m = bareJpg.match(/^(.*\/img\/)(.+)\.jpg$/);
  const load = eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"';
  let srcset = '', fallback = src;
  if (m) {
    const [, dir, key] = m;
    if (key === 'hero') {
      srcset = `${dir}hero-960.webp 960w, ${dir}hero-1600.webp 1600w`;
      fallback = `${dir}hero-1600.jpg`;
    } else {
      srcset = `${dir}${key}-360.webp 360w, ${dir}${key}-760.webp 760w`;
      fallback = `${dir}${key}-760.jpg`;
    }
  }
  const img = `<img${cls ? ` class="${cls}"` : ''} src="${fallback}"${w ? ` width="${w}"` : ''}${h ? ` height="${h}"` : ''}${style ? ` style="${style}"` : ''} alt="${alt}"${load}>`;
  return srcset ? `<picture><source type="image/webp" srcset="${srcset}" sizes="${sizes}">${img}</picture>` : img;
};

// Flip to true when the events series is announced: adds Events to the nav
// (right half, before Contact) AND lifts the noindex on events.html so it
// enters the sitemap. Until then the page is live but unlisted.
const SHOW_EVENTS_NAV = true; // flipped 2026-07-21: events tab live, page indexable
// Top bar (2026-10-27): Program, FAQ, Impact | logo | Partner, About, Events, News,
// then Give as a text link and Apply as the pinned coral button. Contact lives in
// the footer "Stay in touch" column and on every closing band.
// While BENEFIT_LIVE the header shows a blue Benefit button where the Give link
// sits (the Give link comes back by itself on the first build after the event);
// the mobile menu lists Benefit above Give. After the event (2026-12-09) the blue
// button is "Mentor", to mentor.html, beside the Give link ("Become a mentor" would not fit
// beside Give and Apply); the mobile menu lists "Become a mentor" above Give.
const NAV = [
  { label: 'Program', href: 'program.html', children: [['12-Week Accelerator', 'accelerator.html'], ['Workshop Series', 'workshops.html'], ['Founder Resources', 'resources.html'], ...(MENTOR_WALL_LIVE ? [['Mentors', 'mentors.html']] : [])] },
  { label: 'FAQ', href: 'faq.html' },
  { label: 'Impact', href: 'impact.html' },
  { label: 'Partner', href: 'partner.html', children: [['For Cities &amp; County', 'partner-cities-county.html'], ['For Foundations', 'partner-foundations.html']] },
  { label: 'About', href: 'about.html', children: [['Board of Directors', 'about.html#board'], ['Join the Board', 'board-interest.html'], ['Executive Director', 'lukeerickson.html'], ['Why Ventura County', 'why-ventura-county.html'], ['Ecosystem Guide', 'ecosystem.html']] },
  // Events left the top bar on 2026-10-27 (footer and the home page link to it).
  { label: 'News', href: 'news.html' },
];
// Mobile sheet: FAQ and Apply follow the Program group; Apply repeats as the
// full-width button at the bottom. Events left the header on 2026-10-27 (footer
// Explore links it). Give stays in the header and the mobile sheet until
// HEADER_GIVE_UNTIL, per Luke (2026-10-28): the year-end giving season, before
// applications open in January. The first build after that moment drops it (the
// nightly rebuild runs at 5 to 6 AM Pacific); the footer and every closing band
// keep offering Give. Move the date to extend it, or set it in the past to drop it now.
const HEADER_GIVE_UNTIL = '2027-01-01T00:00:00-08:00';
const SHOW_HEADER_GIVE = Date.now() < Date.parse(HEADER_GIVE_UNTIL);

// Seasonal accents (added 2026-11-01). The build date, in Pacific time, picks the
// season; the nightly production rebuild turns a season on the first morning of
// its window and off the morning after it ends. Everything seasonal lives in
// assets/css/seasonal.css and assets/js/seasonal.js, linked only while a season is
// active, and in the SEASONAL copy below, so the plain site is untouched the rest
// of the year. Preview a season at any date with SEASON=christmas node preview/gen.mjs
// (SEASON=none forces the plain site). To stop a season early, move its 'to' date.
// Paused 2026-11-12: no seasonal accents for now. Set SEASONS_PAUSED to false to
// bring them back; the windows below pick up again on the next build. While paused,
// SEASON=<name> previews are off too.
const SEASONS_PAUSED = true;
const SEASONS = SEASONS_PAUSED ? [] : [
  { key: 'thanksgiving', from: '2026-11-01', to: '2026-11-29' },
  { key: 'christmas', from: '2026-11-30', to: '2026-12-31' },
];
const pacificToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const SEASON = process.env.SEASON !== undefined
  ? (SEASONS.some((s) => s.key === process.env.SEASON) ? process.env.SEASON : '')
  : (SEASONS.find((s) => pacificToday() >= s.from && pacificToday() <= s.to) || { key: '' }).key;
const SEASONAL_VERSION = 6; // bump when seasonal.css or seasonal.js changes

// Seasonal copy and marks, emitted only while SEASON is set. Marks are line drawings in
// the wave rule's own stroke style: a harvest leaf and an oak sprig for November, a fir
// and a snowflake for December, plus the string of lights on the closing bands.
const SEASON_MARK = {
  thanksgiving: '<span class="season-mark" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 13.5C2.5 7 7 2.5 13.5 2.5C13.5 9 9 13.5 2.5 13.5Z"/><path d="M2.5 13.5L9.5 6.5"/></svg></span>',
  christmas: '<span class="season-mark" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5V14.5"/><path d="M8 6L5 8.5M8 6L11 8.5"/><path d="M8 9.5L4.5 12.5M8 9.5L11.5 12.5"/></svg></span>',
};
const SEASON_WAVE_PATH = 'M1 17C9 13 15 21 23 17C31 13 37 21 45 17C53 13 59 21 63 17';
const SEASON_MOTIF = { // 64 x 22: the brand wave with a sun on the horizon (November) or a snowflake above it (December)
  thanksgiving: `<svg class="sv-motif" width="64" height="22" viewBox="0 0 64 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M24.5 11.5A7.5 7.5 0 0 1 39.5 11.5"/><path d="${SEASON_WAVE_PATH}"/></svg>`,
  christmas: `<svg class="sv-motif" width="64" height="26" viewBox="0 0 64 26" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g stroke-width="1.6"><path d="M32.0 17.5L32.0 1.5M38.9 13.5L25.1 5.5M38.9 5.5L25.1 13.5"/><path d="M34.2 2.5L32.0 4.7L29.8 2.5M27.0 4.1L27.8 7.1L24.8 7.9M24.8 11.1L27.8 11.9L27.0 14.9M29.8 16.5L32.0 14.3L34.2 16.5M37.0 14.9L36.2 11.9L39.2 11.1M39.2 7.9L36.2 7.1L37.0 4.1"/></g><path d="M1 21C9 17 15 25 23 21C31 17 37 25 45 21C53 17 59 25 63 21" stroke-width="2"/></svg>`,
};
const SEASON_FOOT = {
  thanksgiving: { svg: '<svg width="28" height="24" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21C8 17 13 12 25 4"/><path d="M11 14C6.5 11.5 6.5 6.5 9 4.5C12.5 6.5 13 11 11 14Z"/><path d="M17 9.5C22 9 26 12.5 25 17C20.5 17.5 17.5 14 17 9.5Z"/></svg>', text: 'Happy Thanksgiving from Startup Ventura' },
  christmas: { svg: '<svg width="24" height="24" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5V14.5"/><path d="M8 6L5 8.5M8 6L11 8.5"/><path d="M8 9.5L4.5 12.5M8 9.5L11.5 12.5"/></svg>', text: 'Happy holidays from Startup Ventura' },
};
const SEASON_NOTE = { // postscript under the mission statement on the home page
  thanksgiving: { eyebrow: 'A season of thanks', text: 'To the founders, mentors, partners, and donors who build here: thank you.' },
  christmas: { eyebrow: 'Year-end giving', text: 'A gift made by December 31 counts toward this tax year, to the extent allowed by law. It funds the Spring 2027 cohort. <a href="give.html" data-cta="give" data-cta-location="season-note">Make a year-end gift</a>.' },
};
const SEASON_GIVE = { // Give page hero, December only
  eyebrow: 'Year-end giving',
  line: 'Give by December 31 and your gift counts toward this tax year, to the extent allowed by law.',
};
const BAND_NOTE_YEAR_END = 'Gifts made by December 31 count toward this tax year, to the extent allowed by law. EIN 39-2204612.';
const LIGHT_DELAYS = ['0s', '-1.1s', '-2.7s', '-0.6s', '-3.9s', '-2.1s', '-1.5s', '-3.3s', '-0.3s', '-2.4s', '-4.2s', '-1.8s', '-0.9s', '-3.6s', '-2.9s', '-1.3s'];
// 24 swags of 96px cover a 2304px band; bulbs cycle gold, coral-light, sky. During the year-end
// accents (HOLIDAY) the string also hangs on the photo reel, the Give page hero and the Events
// header. (The pop-up has a string of its own, all the way around it: GI_RING.)
const seasonLights = (mod = '') => SEASON === 'christmas' || HOLIDAY_DECOR ? `<svg class="sv-lights${mod}" height="34" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<g transform="translate(${i * 96} 0)" style="--d:${LIGHT_DELAYS[i % LIGHT_DELAYS.length]}"><path d="M0 6Q48 30 96 6"/><circle cx="24" cy="19.5" r="3.5" fill="#E3BE6A"/><circle cx="48" cy="22.5" r="3.5" fill="#FF8A80"/><circle cx="72" cy="19.5" r="3.5" fill="#78B4D8"/></g>`).join('')}</svg>` : '';
const seasonMark = () => SEASON ? SEASON_MARK[SEASON] : '';
const seasonFoot = () => SEASON ? `<p class="season-foot">${SEASON_FOOT[SEASON].svg}<span>${SEASON_FOOT[SEASON].text}</span></p>` : '';
const seasonNote = () => SEASON ? `<div class="season-note">${SEASON_MOTIF[SEASON]}<p class="eyebrow">${SEASON_NOTE[SEASON].eyebrow}</p><p class="season-note__text">${SEASON_NOTE[SEASON].text}</p></div>` : '';
// The year-end tax line that sat under the Give page button (2026-11-18) came off on 2026-12-13 at Luke's
// request: only the Zeffy note stays there. The December 31 line still shows in the closing bands and the pop-up.
// The phone menu lists the same pages as the header. Apply is the coral button at the foot of
// the menu, so it is not in the list as well (it was until 2026-12-14, which showed it twice).
const MOBILE_NAV = NAV;
// The logo sits between the two halves: everything before Partner goes left.
const NAV_SPLIT = NAV.findIndex((i) => i.label === 'Partner');
// current = the file being built. An item with mark: true is flagged as the
// current page (aria-current) on its own page.
const navList = (items = NAV, current = '') => `<ul class="sv-menu">${items.map(i => i.children
  ? `<li class="menu-item menu-item-has-children"><a href="${i.href}">${i.label}</a><ul class="sub-menu">${i.children.map(c => `<li class="menu-item"><a href="${c[1]}">${c[0]}</a></li>`).join('')}</ul></li>`
  : `<li class="menu-item"><a href="${i.href}"${i.mark && i.href === current ? ' aria-current="page"' : ''}>${i.label}</a></li>`).join('')}</ul>`;

// Site-wide status bar: one line above the header on every page, generated once
// so it cannot drift. STATUS_PHASE follows the application date in apps-phase.mjs:
// 'first-access' -> 'open'. 'closed' is set by hand. A close day is shown only
// once it is confirmed; until then the copy says late February.
const STATUS_PHASE = APPS_PHASE; // preview/apps-phase.mjs turns this to 'open' on its date; set 'closed' here by hand
const STATUS = {
  'first-access': { href: 'apply.html', long: 'Applications for the Spring 2027 cohort open January 11, 2027 &middot; Join the first-access list &rarr;', short: 'Applications open January 11 &middot; First access &rarr;' },
  open: { href: 'apply.html', long: 'Applications open &middot; Close late February 2027 &middot; Apply &rarr;', short: 'Applications open &middot; Apply by late February &rarr;' },
  closed: { href: 'apply.html', long: 'Applications closed for Spring 2027 &middot; Get notified for the next cohort &rarr;', short: 'Applications closed &middot; Next cohort updates &rarr;' },
}[STATUS_PHASE];
const statusBar = () => `<div class="status-bar" data-status="${STATUS_PHASE}"><div class="wrap"><a class="status-bar__link" href="${STATUS.href}" data-cta="apply" data-cta-location="status-bar"><span class="status-bar__long">${STATUS.long}</span><span class="status-bar__short">${STATUS.short}</span></a></div></div>`;

const header = (overHero = false, file = '') => `<a class="skip-link" href="#main">Skip to content</a>
${statusBar()}
<header class="site-header${overHero ? ' site-header--over-hero' : ''}">
  <div class="wrap site-header__inner">
    <nav class="primary-nav primary-nav--left" aria-label="Primary">${navList(NAV.slice(0, NAV_SPLIT), file)}</nav>
    <a class="site-brand" href="index.html" rel="home" aria-label="Startup Ventura home">
      <img class="brand-mark brand-mark--color" src="${A}/img/logo-mark-112.png" width="140" height="112" alt="Startup Ventura">
      <img class="brand-mark brand-mark--white" src="${A}/img/logo-mark-white-112.png" width="140" height="112" alt="" aria-hidden="true">
    </a>
    <div class="nav-right">
      <div class="primary-nav primary-nav--right">${navList(NAV.slice(NAV_SPLIT), file)}</div>
      <div class="header-cta">${BENEFIT_LIVE ? `<a class="header-cta__benefit" href="benefit.html"${file === 'benefit.html' ? ' aria-current="page"' : ''} data-cta="benefit-details" data-cta-location="header">${BENEFIT_DAY_SHORT} Benefit</a>` : `${SHOW_HEADER_GIVE ? `<a class="header-cta__give" href="give.html"${file === 'give.html' ? ' aria-current="page"' : ''} data-cta="give" data-cta-location="header">${HOLIDAY_DECOR ? giftBow('header-cta__bow') : ''}Give</a>` : ''}<a class="header-cta__mentor" href="mentor.html"${file === 'mentor.html' ? ' aria-current="page"' : ''} data-cta="mentor" data-cta-location="header">Mentor</a>`}${apply('Apply', 'btn--primary header-cta__apply')}
        <button class="menu-toggle" type="button" aria-controls="sv-mobile-menu" aria-expanded="false"><span class="sr-only">Menu</span><span class="bar"></span><span class="bar"></span><span class="bar"></span></button>
      </div>
    </div>
  </div>
</header>
<div class="mobile-menu" id="sv-mobile-menu">
  <button class="mobile-menu__close" type="button" aria-label="Close menu">&times;</button>
  <nav aria-label="Mobile">${navList(MOBILE_NAV, file)}${BENEFIT_LIVE ? `<ul class="sv-menu"><li class="menu-item menu-item--benefit"><a href="benefit.html"${file === 'benefit.html' ? ' aria-current="page"' : ''} data-cta="benefit-details" data-cta-location="mobile-menu">${BENEFIT_DAY_SHORT} Benefit</a></li></ul>` : `<ul class="sv-menu"><li class="menu-item menu-item--benefit"><a href="mentor.html"${file === 'mentor.html' ? ' aria-current="page"' : ''} data-cta="mentor" data-cta-location="mobile-menu">Become a mentor</a></li></ul>`}${SHOW_HEADER_GIVE ? `<ul class="sv-menu"><li class="menu-item"><a href="give.html"${file === 'give.html' ? ' aria-current="page"' : ''} data-cta="give" data-cta-location="mobile-menu">Give</a></li></ul>` : ''}</nav>
  ${apply('Apply', 'btn--primary btn--lg btn--full')}
</div>
<main id="main" class="site-main">`;

const BAND_NOTE_GIVE = 'Funds the inaugural Spring 2027 cohort. EIN 39-2204612.';
const BAND_NOTE_FOUNDER = 'Free for founders: no tuition, no fees, no equity.';
// secondary: 'none' | 'apply' | 'partner' | 'session' put Give first. 'founder' and
// 'contact' put the reader's own action first (white) with Give as the coral secondary.
// photo: an EVENT_PHOTOS key for the dimmed picture behind the band. Pick one the page does not
// show higher up (page() stops the build if a photo appears twice). Since 2026-12-26 founder pages
// use smilingCrowd, partner, city and foundation pages phoneUp, giving pages and news fullRoom,
// and FAQ and Contact keep wide.
const ctaBand = (heading, secondary = 'none', { note, eyebrow, photo = 'wide' } = {}) => {
  const founderFirst = secondary === 'founder' || secondary === 'contact';
  const own = secondary === 'founder' ? apply(AP.btn, 'btn--light btn--lg') : secondary === 'contact' ? '<a class="btn btn--light btn--lg" href="contact.html" data-cta="contact" data-cta-location="band">Ask us</a>' : '';
  const actions = founderFirst
    ? `${own}${give('band')}`
    : `${give('band', 'btn--lg')}${secondary === 'apply' ? apply(AP.btn, 'btn--ghost') : secondary === 'partner' ? partnerBtn('Partner with us', 'btn--ghost') : secondary === 'session' ? '<a class="btn btn--ghost" href="#session" data-cta="session" data-cta-location="band">Request a working session</a>' : ''}`;
  const n = note || (secondary === 'founder' ? BAND_NOTE_FOUNDER : SEASON === 'christmas' || HOLIDAY ? BAND_NOTE_YEAR_END : BAND_NOTE_GIVE);
  return `<section class="section cta-band cta-band--photo">${eventImg(photo, { cls: `cta-band__photo${photo === 'phoneUp' ? ' cta-band__photo--dark' : ''}`, sizes: '(max-width:700px) 84vw, 100vw', alt: '' })}${waveFull}${seasonLights()}
  <div class="wrap cta-band__inner"><p class="eyebrow eyebrow--flag">${eyebrow || (founderFirst ? 'Next step' : SEASON === 'christmas' || HOLIDAY ? 'Year-end giving' : 'Fund the first cohort')}</p><h2 class="cta-band__title">${heading}</h2>
  <div class="cta-band__actions">${actions}</div>
  <p class="cta-band__note">${n}</p></div></section>`;
};

// A closing band with its own buttons, for pages where Give or "Partner with us" is the wrong next step.
const bandWith = (band, buttons) => band.replace(/(<div class="cta-band__actions">)[\s\S]*?(<\/div>)/, (m, a, z) => a + buttons + z);

// The year in the footer, in Pacific time, as of the build (the site rebuilds every day).
const YEAR = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric' }).format(new Date());
const footer = () => `</main>
<footer class="site-footer">
  <div class="wave-footer" aria-hidden="true"><svg viewBox="0 0 1440 70" preserveAspectRatio="none" width="100%" height="70"><path d="M0,40 C300,5 560,70 840,42 C1080,18 1260,60 1440,38 L1440,0 L0,0 Z" fill="currentColor"></path></svg></div>
  <div class="wrap">${seasonFoot()}<div class="footer-grid">
    <div class="footer-brand"><img src="${A}/img/logo-white.png" width="280" height="91" alt="Startup Ventura" loading="lazy" decoding="async"><p>A 501(c)(3) nonprofit startup accelerator backing local founders in Ventura County.</p>
    <div class="footer-social">
      <a href="https://www.linkedin.com/company/startup-ventura" aria-label="Startup Ventura on LinkedIn" rel="noopener" target="_blank"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5A2.5 2.5 0 1 1 0 3.5a2.5 2.5 0 0 1 4.98 0zM.3 8h4.4v13H.3V8zm7.5 0h4.2v1.8h.06c.58-1.05 2-2.16 4.12-2.16 4.4 0 5.22 2.9 5.22 6.67V21h-4.4v-5.92c0-1.41-.03-3.23-1.97-3.23-1.97 0-2.27 1.54-2.27 3.13V21h-4.4V8z"/></svg></a>
      <a href="https://www.instagram.com/startup_ventura/" aria-label="Startup Ventura on Instagram" rel="noopener" target="_blank"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.4"/><circle cx="12" cy="12" r="4.25"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none"/></svg></a>
      <a href="https://www.facebook.com/startupventura/" aria-label="Startup Ventura on Facebook" rel="noopener" target="_blank"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.9h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z"/></svg></a>
      <a href="https://www.youtube.com/@startupventura" aria-label="Startup Ventura on YouTube" rel="noopener" target="_blank"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M21.6 7.2a2.8 2.8 0 0 0-2-2C17.9 4.8 12 4.8 12 4.8s-5.9 0-7.6.4a2.8 2.8 0 0 0-2 2C2 8.9 2 12 2 12s0 3.1.4 4.8a2.8 2.8 0 0 0 2 2c1.7.4 7.6.4 7.6.4s5.9 0 7.6-.4a2.8 2.8 0 0 0 2-2c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8ZM10 15.2V8.8l5.4 3.2L10 15.2Z"/></svg></a>
    </div></div>
    <nav class="footer-nav" aria-label="Footer">
      <div class="footer-col"><p class="footer-col__title">For founders</p><ul><li><a href="program.html">The Program</a></li><li><a href="soft-landing.html">Soft Landing</a></li><li><a href="resources.html">Founder Resources</a></li><li><a href="ecosystem.html">Ecosystem Guide</a></li><li><a href="events.html">Events</a></li><li><a href="faq.html">FAQ</a></li><li><a href="https://app.startupventura.com">Member portal</a></li></ul></div>
      <div class="footer-col"><p class="footer-col__title">Get involved</p><ul><li><a href="give.html">Give</a></li><li><a href="legacy-giving.html">Legacy Giving</a></li><li><a href="partner.html">Partner</a></li><li><a href="mentor.html">Mentor</a></li><li><a href="invest.html">Invest</a></li>${MENTOR_WALL_LIVE ? '<li><a href="mentors.html">Mentors</a></li>' : ''}<li><a href="donor-wall.html">Donor Wall</a></li></ul></div>
      <div class="footer-col footer-col--split"><p class="footer-col__title">Organization</p><ul><li><a href="about.html">About</a></li><li><a href="why-ventura-county.html">Why Ventura County</a></li><li><a href="impact.html">Impact</a></li><li><a href="news.html">News</a></li><li><a href="press.html">Press &amp; media kit</a></li><li><a href="careers.html">Careers</a></li></ul></div>
      <div class="footer-col footer-col--contact"><p class="footer-col__title">Stay in touch</p><ul><li><a href="contact.html">Contact us</a></li><li><a href="mailto:info@startupventura.com">info@startupventura.com</a></li><li><a href="mailto:sponsor@startupventura.com">sponsor@startupventura.com</a></li></ul></div>
    </nav>
  </div><div class="footer-base"><div class="footer-trust">${candidSeal()}${chamberBadge()}</div><div class="footer-legal"><span>Startup Ventura is a 501(c)(3) nonprofit. EIN 39-2204612. Gifts are tax-deductible to the extent allowed by law.</span><span>&copy; ${YEAR} Startup Ventura</span><span class="footer-legal__links"><a href="privacy.html">Privacy</a> &middot; <a href="terms.html">Terms</a></span><span class="footer-legal__credit">Website by <a href="https://lukeerickson.com" target="_blank" rel="noopener">Luke Erickson</a> via <a href="https://thewebsitegrant.com" target="_blank" rel="noopener">The Website Grant</a></span></div></div></div>
</footer>`;

const crumbs = (trail) => `<nav class="breadcrumbs wrap" aria-label="Breadcrumb"><ol>${trail.map((t, i) => `<li>${t[1] && i < trail.length - 1 ? `<a href="${t[1]}">${t[0]}</a>` : `<span aria-current="page">${t[0]}</span>`}</li>`).join('')}</ol></nav>`;

// Production origin for absolute SEO URLs (canonical, Open Graph, JSON-LD).
const SITE = 'https://startupventura.com';

// News post dates are authored as human strings ('July 8, 2026'); article:published_time,
// schema datePublished and the RSS feed need ISO 8601. Anchor to 9am Pacific so the calendar
// date is unambiguous across time zones. Strict since 2026-10-28: a month it cannot read or
// an impossible day stops the build (it used to fall back to January without a word).
const MONTHS = { January: '01', February: '02', March: '03', April: '04', May: '05', June: '06', July: '07', August: '08', September: '09', October: '10', November: '11', December: '12' };
const MONTH_KEYS = Object.fromEntries(Object.entries(MONTHS).flatMap(([k, v]) => [[k.toLowerCase(), v], [k.slice(0, 3).toLowerCase(), v]]).concat([['sept', '09']]));
const isoDate = (human) => {
  const m = String(human).trim().match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (!m) throw new Error(`news date "${human}" is not in the form "October 15, 2026"`);
  const mm = MONTH_KEYS[m[1].toLowerCase()];
  if (!mm) throw new Error(`news date "${human}" has a month gen.mjs cannot read; use the full month name, for example "October 15, 2026"`);
  const d = new Date(Date.UTC(+m[3], +mm - 1, +m[2]));
  if (d.getUTCMonth() !== +mm - 1 || d.getUTCDate() !== +m[2]) throw new Error(`news date "${human}" is not a real calendar date`);
  return `${m[3]}-${mm}-${m[2].padStart(2, '0')}T09:00:00-07:00`;
};

// Organization entity — emitted on every page so search + AI engines have a
// consistent, machine-readable identity for Startup Ventura.
const ORG_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': ['NGO', 'NonprofitOrganization'],
  '@id': `${SITE}/#organization`,
  name: 'Startup Ventura',
  url: `${SITE}/`,
  logo: `${SITE}/assets/img/logo.png`,
  image: `${SITE}/assets/img/og/og-default.jpg`,
  description: 'Startup Ventura is a 501(c)(3) nonprofit startup accelerator in Ventura County, California, backing early-stage founders with mentorship, capital connections, and community so they can build high-growth companies at home.',
  slogan: 'Great founders grow up here.',
  foundingDate: '2025',
  founder: { '@type': 'Person', name: 'Luke Erickson', url: 'https://lukeerickson.com' },
  nonprofitStatus: 'Nonprofit501c3',
  taxID: '39-2204612',
  email: 'info@startupventura.com',
  areaServed: { '@type': 'AdministrativeArea', name: 'Ventura County, California' },
  address: { '@type': 'PostalAddress', addressLocality: 'Ventura', addressRegion: 'CA', addressCountry: 'US' },
  knowsAbout: ['startup accelerator', 'entrepreneurship', 'economic development', 'venture capital', 'Ventura County'],
  sameAs: [
    'https://www.linkedin.com/company/startup-ventura',
    'https://www.instagram.com/startup_ventura/',
    'https://www.facebook.com/startupventura/',
    'https://www.youtube.com/@startupventura',
    'https://app.candid.org/profile/16385291/startup-ventura-39-2204612',
    'https://www.guidestar.org/profile/39-2204612',
  ],
};

// Google Analytics: paste the ID and rebuild. Supports a GA4 Measurement ID
// ("G-XXXXXXXXXX", loads gtag.js) or a Tag Manager container ("GTM-XXXXXXX").
// Empty string = no analytics emitted.
const ANALYTICS_ID = 'G-6S0JCLV6SJ';
// GTM ON AGAIN 2026-12-14 (Luke asked for it). It was switched off 2026-07-19
// (4c361c8) because PSI showed a second copy of GA4 (gtag/js?id=G-...&cx=c&gtm=...)
// on every page. Cause, measured 2026-12-14 in Chrome with the hits blocked: the
// container is empty (version 1, no tags, no triggers), but when gtm.js runs
// before the page's own gtag.js it reads gtag('config') off the shared dataLayer
// and fetches the Google tag itself. When gtag.js has run first it does not. So
// analyticsHead() starts gtag.js and adds gtm.js only once that script has
// loaded or failed: one copy of each, and the same GA4 hits as without GTM
// (page_view and each event once).
// Do NOT add a Google tag or GA4 configuration for this Measurement ID inside
// the container: GA4 runs from the page and every event is sent with gtag().
// Each event is also pushed as a plain object ({event:'cta_click',...}), which
// is what a GTM Custom Event trigger reads. To switch GTM off, set GTM_ID to ''.
const GTM_ID = 'GTM-NGTJPLVT';
// GA4 DEFERRED 2026-11-18 (perf): gtag.js was an async script in the head, about
// 300ms of script work per page on a phone before the page was usable. The
// dataLayer and the gtag() stub are still defined right here, so page_view, the
// form_submit events and the /thank-you conversion queue as before; only the
// library itself waits. It loads once the window has loaded and the browser is
// idle (3s cap), or on the first tap or key press, whichever comes first, and
// then sends everything that queued. Tag Manager waits the same way: 'gtm.start'
// is stamped here in the head, the library follows GA4's.
const analyticsHead = () => {
  if (!GTM_ID && !ANALYTICS_ID) return '';
  const GT = 'https://www.googletagmanager.com';
  const queue = `window.dataLayer=window.dataLayer||[];${GTM_ID ? `dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});` : ''}function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${ANALYTICS_ID ? `gtag('config','${ANALYTICS_ID}');` : ''}`;
  // Order matters: GA4 first, Tag Manager next (see the note on GTM_ID).
  const libs = [ANALYTICS_ID && `${GT}/gtag/js?id=${ANALYTICS_ID}`, GTM_ID && `${GT}/gtm.js?id=${GTM_ID}`].filter(Boolean);
  return `<script>${queue}(function(){var q=${JSON.stringify(libs)},done=false;function next(){var u=q.shift();if(!u){return;}var s=document.createElement('script');s.async=true;s.src=u;s.onload=s.onerror=next;document.head.appendChild(s);}function load(){if(done){return;}done=true;next();}function idle(){if('requestIdleCallback' in window){requestIdleCallback(load,{timeout:3000});}else{setTimeout(load,1500);}}if(document.readyState==='complete'){idle();}else{window.addEventListener('load',idle);}['pointerdown','keydown'].forEach(function(t){window.addEventListener(t,load,{once:true,passive:true});});})();</script>\n`;
};
// GTM noscript fallback — emitted immediately after <body> on every page.
const analyticsBody = () => GTM_ID ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>\n` : '';

// Events schedule and calendar feeds. preview/events-data.json is refreshed at build time by
// scripts/fetch-events.mjs from the public Google calendar (the committed JSON is the last
// fallback; edit events in Google Calendar, not here). calendar.mjs turns it into dates, feeds and subscribe links. Titles
// and descriptions are external data, so the renderer escapes them.
const EVENTS_JSON = path.join(path.dirname(new URL(import.meta.url).pathname), 'events-data.json');
// EVENTS_NOW=<ISO time> builds the schedule and the feeds as if it were that moment.
const EVENTS_BUILD_NOW = process.env.EVENTS_NOW ? Date.parse(process.env.EVENTS_NOW) : Date.now();
// Events held off the site and the feeds for now (2026-10-26, per Luke): matched by title, so a
// refetch at build time cannot republish them. Delete the pattern to restore.
const HIDDEN_EVENTS = [/annual benefit/i];
const allEvents = JSON.parse(fs.readFileSync(EVENTS_JSON, 'utf8')).filter((e) => !HIDDEN_EVENTS.some((re) => re.test(e.title || '')));
const fmtEventDate = (iso) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  const label = `${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${d.getUTCDate()}`;
  return d.getUTCFullYear() === new Date(EVENTS_BUILD_NOW).getUTCFullYear() ? label : `${label}, ${d.getUTCFullYear()}`;
};
// The rows on /events and /workshops: upcoming only, soonest first, undated ("Date coming")
// last. A repeating event is one row showing its next date. A cancelled event stays, marked,
// until its date passes.
const workshopEvents = allEvents.map((e) => ({ ...e, at: nextOccurrence(e, EVENTS_BUILD_NOW) }))
  .filter((e) => !e.start || e.at)
  .map((e) => ({ ...e, iso: e.at ? e.at.start.slice(0, 10) : '', date: e.at ? fmtEventDate(e.at.start) : 'TBD' }))
  .sort((a, b) => (a.at?.start || '9999').localeCompare(b.at?.start || '9999'));
// The Annual Benefit row comes from BENEFIT above (the source row stays hidden by
// HIDDEN_EVENTS), so the events page and the event page can never disagree. It links to
// benefit.html for details and RSVP and drops off after the event.
if (BENEFIT_LIVE) {
  workshopEvents.push({ kind: 'community', iso: BENEFIT.start.slice(0, 10), date: fmtEventDate(BENEFIT.start), tag: 'Community', title: BENEFIT.name, desc: '6 to 9 PM at the Transmission Brewing Rooftop, Ventura. Tickets on sale now. Food and open bar included.', benefit: true });
  workshopEvents.sort((a, b) => (a.iso || '9999').localeCompare(b.iso || '9999'));
}
// When and where, under an event's title: "Tue, 6 to 7:30 PM · Every Tuesday until May 4 · Venue".
const eventWhen = (e) => {
  if (!e.at) return '';
  const day = new Date(`${e.iso}T12:00:00Z`).toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const place = /^https?:\/\//i.test(e.location) ? 'Online' : e.location;
  return [[day, timeLabel(e.at)].filter(Boolean).join(', '), repeatLabel(e), place].filter(Boolean).map(esc).join(' &middot; ');
};
// The date column of a row.
const eventDate = (e) => (e.iso
  ? `<span class="event-row__date">${esc(e.date)}${e.status === 'cancelled' ? '<span class="event-row__off">Cancelled</span>' : ''}</span>`
  : '<span class="event-row__date event-row__date--tbd">Date coming</span>');

// The subscription feeds. Their addresses are permanent: see calendar.mjs before touching this.
// events.json is the published list, the fallback for a build that cannot reach the source.
fs.mkdirSync(path.join(OUT, 'calendar'), { recursive: true });
const inFeeds = feedEvents(allEvents, EVENTS_BUILD_NOW);
for (const feed of FEEDS) fs.writeFileSync(path.join(OUT, feed.path), calendarText(feed, inFeeds));
fs.writeFileSync(path.join(OUT, 'calendar', 'events.json'), JSON.stringify(allEvents, null, 2) + '\n');
const datedCount = inFeeds.filter((e) => e.status === 'confirmed' && nextOccurrence(e, EVENTS_BUILD_NOW)).length;
// A pull request preview hands out its own feed addresses so subscribing can be tried before
// launch. Everywhere else the links always carry the permanent address.
const FEED_PREVIEW = process.env.CONTEXT === 'deploy-preview' && process.env.DEPLOY_PRIME_URL;
const FEED_LINKS = FEEDS.map((f) => ({ key: f.key, label: f.label, note: f.note, ...subscribeLinks(f, FEED_PREVIEW || SITE_ORIGIN) }));

// Public Notion RSVP form (a form view on the CRM RSVPs database). RSVP buttons
// open the embed in an on-page modal (lazy iframe); the plain URL is the no-JS
// and new-tab fallback. Submissions land directly in the RSVPs DB; the
// invite-sv-rsvps scheduled task turns them into Google Calendar invites.
const NOTION_RSVP_FORM_URL = 'https://daisy-socks-9fb.notion.site/b0102e5cd47c4bba86fbfb1c7d35f2c0?pvs=105';
const NOTION_RSVP_FORM_EMBED = 'https://daisy-socks-9fb.notion.site/ebd/b0102e5cd47c4bba86fbfb1c7d35f2c0';
const icsEsc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// One event as a download: a one-time copy, and the page says so.
const icsFile = (e) => {
  const file = `${anchorFor(e)}-${slugify(e.title)}.ics`;
  fs.writeFileSync(path.join(OUT, file), singleText(e));
  return file;
};

// Annual Benefit calendar links: a timed Google Calendar template link and a
// timed .ics file. Defined here because both the events page and benefit.html use them.
const benefitUrl = `${SITE}/benefit`;
const benefitStamp = (iso) => iso.slice(0, 19).replace(/[-:]/g, ''); // wall-clock, for Google with ctz
const benefitUtc = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const benefitBlurb = `Ticketed event. Food and open bar included. 21+ for the bar.\n\nDetails and tickets: ${benefitUrl}\nQuestions: ${BENEFIT.email}`;
function benefitGcal() {
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(BENEFIT.name)}&dates=${benefitStamp(BENEFIT.start)}/${benefitStamp(BENEFIT.end)}&ctz=America/Los_Angeles&location=${encodeURIComponent(`${BENEFIT.venue}, ${BENEFIT_ADDRESS}`)}&details=${encodeURIComponent(benefitBlurb)}`;
}
const BENEFIT_ICS = 'event-annual-benefit.ics';
{
  // Timed .ics (UTC stamps), folded at 75 octets as RFC 5545 asks.
  const fold = (line) => line.replace(/(.{73})(?=.)/g, '$1\r\n ');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Startup Ventura//Events//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:sv-annual-benefit-2026@startupventura.com', 'DTSTAMP:20261112T000000Z',
    `DTSTART:${benefitUtc(BENEFIT.start)}`, `DTEND:${benefitUtc(BENEFIT.end)}`,
    `SUMMARY:${icsEsc(BENEFIT.name)}`, `LOCATION:${icsEsc(`${BENEFIT.venue}, ${BENEFIT_ADDRESS}`)}`,
    `DESCRIPTION:${icsEsc(benefitBlurb)}`, `URL:${benefitUrl}`, 'END:VEVENT', 'END:VCALENDAR'];
  fs.writeFileSync(path.join(OUT, BENEFIT_ICS), lines.map(fold).join('\r\n') + '\r\n');
}

// Collected as pages are generated; used to emit sitemap.xml at the end.
const PAGE_MANIFEST = [];

// Per-page meta descriptions, keyed by output filename (mirrors the WP theme's
// sv_meta_description map). Used as the fallback when a page() call omits desc.
const DESC = {
  'index.html': 'A free 12-week accelerator for Ventura County founders, run by the 501(c)(3) nonprofit Startup Ventura. ' + AP.homeDesc,
  'give.html': "Donate to fund Startup Ventura's inaugural accelerator cohort, launching Spring 2027. Startup Ventura is a 501(c)(3), so your gift is tax-deductible.",
  'impact.html': "See Startup Ventura's traction, the results we will report for every cohort, and what a gift of any size covers in our 12-week Ventura County accelerator.",
  'faq.html': 'Common questions about Startup Ventura, the 501(c)(3) startup accelerator in Ventura County: how the program works, how to apply, and ways to give or partner.',
  'partner.html': 'Partner with Startup Ventura. Cities, the county, foundations, and corporate sponsors backing high-growth founders across Ventura County.',
  'partner-foundations.html': 'Foundation and corporate giving for Startup Ventura, a 501(c)(3) accelerator in Ventura County. Sponsorship levels, grants, and partner recognition.',
  'partner-cities-county.html': 'A public-private economic development partner for Ventura County cities and the county. Keep founders, jobs, and the tax base local.',
  'why-ventura-county.html': 'Why Ventura County loses its best founders, and how Startup Ventura keeps high-growth companies and the jobs they create at home.',
  'accelerator.html': 'A free 12-week accelerator for Ventura County founders, built with Plug and Play. Mentorship, capital connections, workshops, and a Demo Day.',
  'program.html': 'The Startup Ventura program: a 12-week accelerator plus a workshop series for Ventura County founders, ending in a Demo Day.',
  'workshops.html': "Startup Ventura's founder workshop series, the on-ramp to the accelerator for early-stage founders in Ventura County.",
  'about.html': 'Startup Ventura is a 501(c)(3) nonprofit keeping Ventura County the best place to build, led by operators behind companies like Curri and SevenRooms.',
  'contact.html': 'Contact Startup Ventura for general questions, press, major gifts, sponsorship, mentoring, and investor inquiries. Based in Ventura County, California.',
  'news.html': 'News and announcements from Startup Ventura, the 501(c)(3) nonprofit startup accelerator backing founders across Ventura County, California.',
  'press.html': 'Press and media kit for Startup Ventura, the Ventura County nonprofit startup accelerator. Logos, boilerplate, EIN, board bios, and a press contact.',
  'privacy.html': 'How Startup Ventura collects, uses, and protects the information you share through donations and forms on this site.',
  'terms.html': 'The terms that govern your use of the Startup Ventura website, the online home of the 501(c)(3) startup accelerator for Ventura County.',
};
// Titles and descriptions are written as HTML (&rsquo;, &amp;). Search and share tags need plain
// text before they are escaped, or the code itself shows ("County&rsquo;s"). seoHead uses this for
// the tags and for the structured data.
const HEAD_ENTITIES = { '&rsquo;': '\u2019', '&lsquo;': '\u2018', '&ldquo;': '\u201c', '&rdquo;': '\u201d', '&middot;': '\u00b7', '&nbsp;': ' ', '&amp;': '&' };
const headText = (s) => String(s).replace(/&(?:rsquo|lsquo|ldquo|rdquo|middot|nbsp|amp);/g, (m) => HEAD_ENTITIES[m]);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Per-page SEO head tags: description, canonical, Open Graph, Twitter, JSON-LD.
const seoHead = ({ title, desc, canonical, ogType = 'website', ogImage, jsonld, robots, article }) => {
  // Default social share image: the branded 1200x630 card (assets/img/og/og-default.jpg).
  // Pages that pass ogImage (e.g. the Luke pages -> headshot) override it.
  const img = ogImage || `${SITE}/assets/img/og/og-default.jpg`;
  const isDefaultCard = !ogImage;
  title = headText(title);
  if (desc) desc = headText(desc);
  let h = '';
  if (robots) h += `<meta name="robots" content="${esc(robots)}">\n`;
  if (desc) h += `<meta name="description" content="${esc(desc)}">\n`;
  if (canonical) h += `<link rel="canonical" href="${esc(canonical)}">\n`;
  h += `<meta property="og:type" content="${ogType}">\n`;
  h += `<meta property="og:site_name" content="Startup Ventura">\n`;
  h += `<meta property="fb:app_id" content="202766592142804">\n`;
  h += `<meta property="og:title" content="${esc(title)}">\n`;
  if (desc) h += `<meta property="og:description" content="${esc(desc)}">\n`;
  if (canonical) h += `<meta property="og:url" content="${esc(canonical)}">\n`;
  h += `<meta property="og:image" content="${esc(img)}">\n`;
  if (isDefaultCard) {
    h += `<meta property="og:image:width" content="1200">\n`;
    h += `<meta property="og:image:height" content="630">\n`;
  }
  h += `<meta name="twitter:card" content="summary_large_image">\n`;
  h += `<meta name="twitter:title" content="${esc(title)}">\n`;
  if (desc) h += `<meta name="twitter:description" content="${esc(desc)}">\n`;
  h += `<meta name="twitter:image" content="${esc(img)}">\n`;
  // Article metadata: gives LinkedIn/Facebook a publish date + author on news posts
  // (and Google an authored/dated document for article rich results).
  if (ogType === 'article' && article) {
    if (article.published) h += `<meta property="article:published_time" content="${esc(article.published)}">\n`;
    h += `<meta property="article:modified_time" content="${esc(article.modified || article.published)}">\n`;
    // LinkedIn's Post Inspector reads the plain HTML <meta name="author"> for its
    // "Author" field — it ignores article:author (a profile-URL property) and JSON-LD.
    // Emit both: name="author" for LinkedIn, article:author for OG-aware scrapers.
    h += `<meta name="author" content="${esc(article.author || 'Startup Ventura')}">\n`;
    h += `<meta property="article:author" content="${esc(article.author || 'Startup Ventura')}">\n`;
    if (article.section) h += `<meta property="article:section" content="${esc(article.section)}">\n`;
  }
  if (jsonld) {
    for (const obj of [].concat(jsonld)) {
      h += `<script type="application/ld+json">${JSON.stringify(obj, (k, v) => (k === 'headline' || k === 'description') && typeof v === 'string' ? headText(v) : v)}</script>\n`;
    }
  }
  return h;
};

// ---------------------------------------------------------------------------
// "Get involved" modal. Opens only when a visitor clicks a [data-gi-open]
// trigger (the homepage hero button); it never opens on page load (changed
// 2026-10-27). main.js (section 13) handles focus trap, scroll lock, and
// dismissal, and fires get_involved_click { option } on open and on a card click
// (never get_involved: see the note there). The markup ships only on indexable
// pages that carry a trigger.
// Year-end accents (HOLIDAY, 2026-12-13): the pop-up also opens by itself once for a new
// visitor, on every indexable page except the ones in GI_AUTO_SKIP (the Give pages, the
// sign-up and ad landing pages). Give leads the cards, full width, wrapped like the Give
// button, and a string of lights is wrapped around the whole card. An automatic opening does not fire
// get_involved_click (nobody clicked); a card click fires it as before.
// A card pointing at the page it is on is dropped (no self-links).
const GI_AUTO_SKIP = /^(give|giving|legacy-giving|apply|mentor\.|404|thank-you|connect|connected|thanks-)/;
// The string of lights wrapped around the pop-up: a wire just outside the card and, on each side,
// three rows of bulbs (gold, coral, sky), one row per color so each color glows on its own beat.
// It sits in a wrapper around the card because the card itself scrolls and would clip it.
const GI_RING = `<div class="gi-ring" aria-hidden="true">${['t', 'r', 'b', 'l'].map((side) => [1, 2, 3].map((c) => `<i class="${side} c${c}"></i>`).join('')).join('')}</div>`;
const GI_GIVE_YEAR_END = 'Fund the Spring 2027 cohort. Gifts made by December 31 count toward this tax year, to the extent allowed by law.';
const GET_INVOLVED = [
  { href: 'apply.html', title: 'Apply as a Founder', desc: AP.card,
    icon: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>' },
  { href: 'give.html', title: 'Give', desc: 'Fund the Spring 2027 cohort. Gifts are tax-deductible.',
    icon: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>' },
  { href: 'mentor.html', title: 'Volunteer or Mentor', desc: 'Mentor applications are open',
    icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
  { href: 'invest.html', title: 'Invest in Founders', desc: 'Back the companies coming out of the accelerator',
    icon: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>' },
  { href: 'partner.html', title: 'Partner with us', desc: 'For cities, the County, foundations and companies',
    icon: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2l8 5H4z"/>' },
];
const giModal = (file, auto = false) => `<div class="gi-modal" id="sv-gi-modal" role="dialog" aria-modal="true" aria-labelledby="sv-gi-heading"${auto ? ` data-gi-auto="${HOLIDAY_UNTIL_MS}"` : ''} hidden>
  ${HOLIDAY_DECOR ? '<div class="gi-modal__wrap">' : ''}<div class="gi-modal__card">
    <button class="gi-modal__close" type="button" aria-label="Close">&times;</button>
    <h2 class="gi-modal__heading" id="sv-gi-heading">How do you want to get involved?</h2>
    <p class="gi-modal__sub">Pick the one that fits you.</p>
    <div class="gi-modal__grid">
      ${(HOLIDAY ? [...GET_INVOLVED].sort((a, b) => (b.href === 'give.html') - (a.href === 'give.html')) : GET_INVOLVED).filter((o) => o.href !== file).map((o) => { const gift = HOLIDAY_DECOR && o.href === 'give.html'; return `<a class="gi-card${gift ? ' gi-card--gift' : ''}" href="${o.href}" data-gi="${o.title}">${gift ? giftWrap() : ''}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${o.icon}</svg><span class="gi-card__title">${o.title}${gift ? ' <em class="gi-tag">Year-end giving</em>' : ''}</span><span class="gi-card__desc">${gift ? GI_GIVE_YEAR_END : o.desc}</span></a>`; }).join('\n      ')}
    </div>
  </div>${HOLIDAY_DECOR ? `${GI_RING}</div>` : ''}
</div>`;

// "Start Local Stay Local": the monthly newsletter block, rendered on every page
// between the last section and the footer. It reuses the existing Netlify form
// name "newsletter" (one submissions bucket, one Zapier or function route to
// Klaviyo) and adds an optional "I am a" select so Klaviyo and the CRM can segment
// from day one. Hidden on noindex landers, the contact and apply pages, thanks
// pages and the 404 so it never sits beside another form.
const NEWSLETTER_HIDE = /^(apply|contact|giving|legacy-giving|mentor\.|404|thank-you|connected|thanks-)/;
// Submit button label in three states: idle, busy ("Sending") and done ("Sent"). The three
// sit in one grid cell (.swap in main.css), so the button keeps the width of its widest
// label. NF_SCRIPT sets data-state on the button and flips aria-hidden; with no state, or
// without JavaScript, only the first label shows.
const submitLabel = (label) => `<span class="swap"><span data-for="idle">${label}</span><span data-for="busy" aria-hidden="true"><i class="btn-spin"></i>Sending</span><span data-for="done" aria-hidden="true"><svg class="btn-tick" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8.5l3.2 3.2L13 5"/></svg>Sent</span></span>`;
// Slim since 2026-12-29 (Luke: "can it just be like a single line of buttons and stuff i feel like its
// the same size as the main CTA and distracts from it"): one row of text, email, role and a quiet
// outline button. The labels are still there for screen readers. The Turnstile widget takes no room
// until it loads, which happens the first time someone taps into the form.
const newsletterBlock = () => `<section class="newsletter" id="newsletter" aria-labelledby="nl-heading"><div class="wrap newsletter__inner">
  <div class="newsletter__copy"><h2 class="newsletter__title" id="nl-heading">${seasonMark()}Start Local Stay Local</h2><p class="newsletter__line">One email a month from Ventura County&rsquo;s founders.</p></div>
  <form class="newsletter__form" name="newsletter" method="POST" data-netlify="true" data-netlify-honeypot="website" action="/thanks-newsletter" data-redirect="/thanks-newsletter" data-success="You are on the list. We send one email a month.">
<input type="hidden" name="form-name" value="newsletter">
<input type="hidden" name="subject" value="${esc(FORMS.newsletter.subject)}">
${FORM_GUARD_FIELDS}
<div class="newsletter__fields"><div class="field field--email"><label class="sr-only" for="nl-email">Email (required)</label><input id="nl-email" name="email" type="email" autocomplete="email" placeholder="Email address" required></div><div class="field field--role"><label class="sr-only" for="nl-interest">I am a</label><select id="nl-interest" name="interest"><option value="">I am a...</option><option>Founder</option><option>Investor</option><option>Donor or supporter</option><option>Partner or sponsor</option><option>Government or public agency</option><option>Just curious</option></select></div><div class="newsletter__submit"><button class="btn btn--ghost" type="submit">${submitLabel('Subscribe')}</button></div></div>
${TURNSTILE_SITE_KEY ? `<div class="newsletter__turnstile">${turnstileWidget('dark')}</div>` : ''}
<p class="form__status" role="status" aria-live="polite"></p></form>
</div></section>`;

const CRUMB_TOKEN = '@@crumb@@';
const crumbName = (n) => n.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&rsquo;/g, '\u2019').replace(/&lsquo;/g, '\u2018').replace(/&middot;/g, '\u00b7').replace(/&nbsp;/g, ' ').trim();
const page = (file, { title, titleExact, overHero = false, body, crumbsTrail, desc, canonical, ogType = 'website', ogImage, jsonld, robots, article, stage = false }) => {
  // titleExact: the whole <title>, with no site suffix (the event page sets its own).
  // Brand suffix only when it fits Google's ~60-character title display; long
  // headlines (news posts, guides) carry the title alone so the words that
  // matter are not truncated.
  const fullTitle = titleExact || (`${title} | Startup Ventura`.length <= 60 ? `${title} | Startup Ventura` : title);
  // No benefit photo twice on one page, and no two of the same moment. The recap picture is photo 11.
  const shown = (body.match(/<img\b[^>]*>/g) || []).filter((t) => !/class="(?:post-card__thumb|hero-fan__img)/.test(t))
    .map((t) => (t.match(/\b(?:data-)?src="[^"]*(benefit-2026-(?:\d\d|recap))/) || [])[1]).filter(Boolean).map((k) => k.replace('recap', '11'));
  const twice = shown.find((k, i) => shown.indexOf(k) !== i) || (shown.includes('benefit-2026-09') && shown.includes('benefit-2026-26') ? 'the lights and handTalk pair' : '');
  if (twice) throw new Error(`${file} shows ${twice} twice; give the page or its closing band another EVENT_PHOTOS key`);
  // Every page gets a canonical: the home root, an explicit pretty route, or its real .html URL.
  const canon = canonical || (file === 'index.html' ? `${SITE}/` : `${SITE}/${file}`);
  PAGE_MANIFEST.push({ file, canonical: canon, robots: robots || '' });
  const metaDesc = desc || DESC[file] || '';
  // Organization schema on every page + any page-specific JSON-LD (Person, Article, JobPosting, FAQPage).
  const pageJsonld = jsonld ? [].concat(jsonld) : [];
  // Pages that show a breadcrumb trail describe it to search engines too (2026-12-24), unless
  // the page already sends its own. A parent's address is written as a token and swapped for
  // that page's canonical once every page exists (see CRUMB_TOKEN at the end of the file).
  if (crumbsTrail && !(robots || '').includes('noindex') && !pageJsonld.some((j) => j['@type'] === 'BreadcrumbList')) {
    pageJsonld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbsTrail.map(([name, href], i) => ({
      '@type': 'ListItem', position: i + 1, name: crumbName(name), item: href ? `${CRUMB_TOKEN}${href}${CRUMB_TOKEN}` : canon })) });
  }
  const allJsonld = [ORG_SCHEMA].concat(pageJsonld);
  const seo = seoHead({ title: fullTitle, desc: metaDesc, canonical: canon, ogType, ogImage, jsonld: allJsonld, robots, article });
  const newsletter = (robots || '').includes('noindex') || NEWSLETTER_HIDE.test(file) ? '' : newsletterBlock();
  // stage: the guided Give page. Same head (title, description, canonical, structured data, feed,
  // analytics) and the same main.js for click tracking and campaign tags, with its own stylesheet
  // and none of the site's header, footer, newsletter or pop-ups.
  if (stage) {
    fs.writeFileSync(path.join(OUT, file), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${fullTitle}</title>
${seo}<meta name="theme-color" content="#0E181E">
<link rel="preload" href="${A}/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${A}/fonts/hanken-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="${A}/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="${A}/img/favicon.png" sizes="any" type="image/png">
<link rel="apple-touch-icon" href="${A}/img/favicon-180.png">
<link rel="alternate" type="application/rss+xml" title="Startup Ventura News" href="${SITE}/feed.xml">
<link rel="stylesheet" href="${A}/css/give-stage.css?v=5">
${stage === 'founder' ? `<link rel="stylesheet" href="${A}/css/founder-stage.css?v=1">` : stage === 'mentor' ? `<link rel="stylesheet" href="${A}/css/mentor-stage.css?v=2">` : `<link rel="stylesheet" href="${A}/css/gift-calc.css?v=4">`}
<script>document.documentElement.className='js'</script>${analyticsHead()}</head>
<body>
${analyticsBody()}${body}
<script src="${A}/js/give-stage.js?v=2"></script>
${stage === 'founder' ? `<script src="${A}/js/founder-stage.js?v=1"></script>` : stage === 'mentor' ? `<script src="${A}/js/mentor-stage.js?v=2"></script>` : `<script src="${A}/js/gift-calc.js?v=4"></script>`}
<script src="${A}/js/main.js?v=61"></script>
${body.includes('data-netlify') ? NF_SCRIPT + (TURNSTILE_SITE_KEY ? '\n' + TURNSTILE_LAZY : '') : ''}
</body></html>`);
    return;
  }
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${fullTitle}</title>
${seo}<link rel="preload" href="${A}/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${A}/fonts/hanken-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${A}/fonts/spacemono-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${A}/fonts/spacemono-700-latin.woff2" as="font" type="font/woff2" crossorigin>
${overHero ? `<link rel="preload" as="image" type="image/webp" imagesrcset="${HERO_PRELOAD}" imagesizes="100vw" fetchpriority="high">\n` : ''}
<link rel="icon" href="${A}/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="${A}/img/favicon.png" sizes="any" type="image/png">
<link rel="apple-touch-icon" href="${A}/img/favicon-180.png">
<link rel="alternate" type="application/rss+xml" title="Startup Ventura News" href="${SITE}/feed.xml">
<link rel="stylesheet" href="${A}/css/main.css?v=121">
${body.includes('data-gift-calc') ? `<link rel="stylesheet" href="${A}/css/gift-calc.css?v=4">\n` : ''}${SEASON || HOLIDAY_DECOR ? `<link rel="stylesheet" href="${A}/css/seasonal.css?v=${SEASONAL_VERSION}">\n` : ''}${analyticsHead()}</head>
<body class="${overHero ? 'home' : ''}"${SEASON ? ` data-season="${SEASON}"` : ''}${HOLIDAY_DECOR ? ' data-holiday' : ''}>${HOLIDAY_DECOR ? `<script>if(Date.now()>=${HOLIDAY_UNTIL_MS}){document.body.removeAttribute('data-holiday')}</script>` : ''}
${analyticsBody()}
${header(overHero, file)}
${crumbsTrail ? crumbs(crumbsTrail) : ''}
${coralPeriods(body)}
${coralPeriods(newsletter)}
${footer()}
${(robots || '').includes('noindex') || /^(404|thank-you|connected|thanks-)/.test(file) ? '' : HOLIDAY && !GI_AUTO_SKIP.test(file) ? giModal(file, true) : body.includes('data-gi-open') ? giModal(file) : ''}
${benefitPop(file)}
${body.includes('data-gift-calc') ? `<script src="${A}/js/gift-calc.js?v=4"></script>\n` : ''}<script src="${A}/js/main.js?v=61"></script>${SEASON || HOLIDAY_DECOR ? `\n<script src="${A}/js/seasonal.js?v=${SEASONAL_VERSION}" defer></script>` : ''}
${(body + newsletter).includes('data-netlify') ? NF_SCRIPT + (TURNSTILE_SITE_KEY ? '\n' + TURNSTILE_LAZY : '') : ''}
</body></html>`;
  fs.writeFileSync(path.join(OUT, file), html);
};

// shared content
const tiers = [
  ['Catalyst', '$1,000', false, ['Name on the website donor wall', 'Recognition at the annual benefit', 'Listing in the annual impact report']],
  ['Principal', '$5,000', false, ['Everything in Catalyst, plus:', 'Logo added to your donor wall listing', 'Invitation to Demo Day']],
  ['Visionary', '$10,000', false, ['Everything in Principal, plus:', 'Logo on Demo Day signage', 'Reserved seating and recognition at the annual benefit', 'Quarterly program updates', 'Invitation to the founder and mentor mixer']],
  ['Legacy', '$25,000', true, ['Everything in Visionary, plus:', 'Presenting recognition for the inaugural Spring 2027 cohort', 'Premier logo placement on the homepage and donor wall', 'A recognition moment and reserved table at the annual benefit', 'A private dinner with the founder cohort and board', 'Reserved seats at Demo Day']],
  // DRAFT, 2026-12-29. Luke: "i meant ad more giving levels higher up to 100k". The amounts were
  // suggested to him and the names are Claude's proposal. No perk is promised for either level yet,
  // so each card says only that the recognition is planned with the donor. 'talk' in the third
  // place: the button emails Luke, with none of Legacy's highlight or ribbon.
  ['Luminary', '$50,000', 'talk', ['Everything in Legacy, plus:', 'Recognition planned with you']],
  ['Cornerstone', '$100,000+', 'talk', ['Everything in Luminary, plus:', 'Recognition planned with you']],
];
// Levels from Legacy up have no form button, as on /give: $25,000 is above the limits of both Zeffy and Stripe
// (Luke, 2026-12-29: "if someone hits give at 25k level they are taken to zeffy but zeffy cant
// recieve that size"). Its button opens an email to Luke.
const tierGrid = () => `<div class="tier-grid${tiers.length > 4 ? ' tier-grid--3' : ''}">${tiers.map(([n, a, legacy, bs]) => `<article class="tier${legacy === true ? ' tier--legacy' : ''}">${legacy === true ? '<span class="tier__ribbon">Presents the inaugural cohort</span>' : ''}<h3 class="tier__name">${n}</h3><p class="tier__price">${a}</p><ul class="tier__list">${bs.map(b => `<li class="${b.startsWith('Everything') ? 'tier__incl' : ''}">${b}</li>`).join('')}</ul><div class="tier__cta">${legacy ? `<a class="btn btn--give btn--full" ${talkAttrs(`${n} gift to Startup Ventura`)} data-cta="partner" data-cta-location="tier-${n.toLowerCase()}-talk">Talk with Luke${talkNewTab('sr-only')}</a>${LUKE_BOOKING ? `<a class="tier__card" href="${lukeMail(`${n} gift to Startup Ventura`)}" data-cta="partner" data-cta-location="tier-${n.toLowerCase()}-email">Or email Luke</a>` : ''}` : `${give('tier-' + n.toLowerCase(), 'btn--full', '', 'Give at this level', true)}<a class="tier__card" href="${STRIPE_GIVE}" target="_blank" rel="noopener" data-cta="give" data-cta-location="tier-${n.toLowerCase()}-card">Give ${a} by card</a>`}</div></article>`).join('')}</div><p class="tier-note"><strong>Paying by card?</strong> &ldquo;Give at this level&rdquo; opens Zeffy, which takes gifts of $1,000 and more by bank transfer, check or donor-advised fund. The card link opens our Stripe donation page, where you type the amount.</p><p class="tier-note"><strong>Giving $25,000 or more?</strong> That is above what Zeffy and Stripe take online, so the buttons on those levels ${LUKE_BOOKING ? 'open the calendar of Luke Erickson, Executive Director. Pick a time for an hour in person, and he will set up the gift with you.' : 'open an email to Luke Erickson, Executive Director, who will set up the gift with you.'}</p><p class="tier-note tier-note--fees"><strong>Fees.</strong> Zeffy charges us nothing. Stripe keeps 2.2% plus 30 cents of most card gifts, its nonprofit rate: $22.30 of a $1,000 gift. You receive a tax receipt either way.</p>`;
// The donor calculator, "See what your gift does" (Luke, 2026-12-29: "make it feel truly meaningful
// for donors ... put that in the give funnel as an option to measure impact and also in the thank
// you"). One question, how much, answered in weeks of one founder team's place in the cohort.
// cost: what one company's 12 weeks costs. Luke, 2026-12-29: "lets change the math to 150k budget
// and 10 companies", then "technically the 150k could be for 2 cohorts so its actually 75 k for 10
// companies". So a cohort of 10 costs $75,000 and one company's place $7,500. (Before that it was
// $40,000, from the planning model at /assets/impact-calculator.html: $400,000 a year and 10
// companies. That model still starts from those values.) It is an estimate and the page says so.
// cohort: the estimate's cohort size. The site says the Spring 2027 cohort takes 5 to 10, so the
// page says "up to 10" (Luke, 2026-12-29: "up to 10 companies instead of promising 10").
// Everything else it says is already on the site: 12 weeks, one in-person day a week, a weekly
// Lunch & Learn, free for founders, the levels in `tiers`, and how each size of gift is paid
// (Zeffy under $1,000, Stripe by card up to STRIPE_MAX, Luke from $25,000).
const GIFT_CALC = { cost: 7500, weeks: 12, cohort: 10, amounts: [100, 250, 500, 1000, 5000, 10000, 25000, 50000, 100000], levels: tiers.map(([n, a]) => [+a.replace(/\D/g, ''), n]) };
// What a level's amount covers, in the calculator's words, for a line on its card.
const giftCovers = (amount) => describeGift(amount, GIFT_CALC).short;
const giftCalc = (loc, { start = 1000, give = true, ways = 'give.html#ways', model = 'impact.html#model', dark = false } = {}) => {
  const d = describeGift(start, GIFT_CALC);
  const off = (on) => (on ? '' : ' hidden');
  const out = (label, href, key, cls) => `<a class="gcalc__btn${cls}" href="${href}" target="_blank" rel="noopener" data-cta="give" data-cta-location="${loc}-calc-${key}"${key === 'card' ? ' data-stripe' : ''}>${label}<span class="gcalc__sr"> (opens in a new tab)</span></a>`;
  const amt = `<span data-o="amount">${d.text}</span>`;
  return `<div class="gcalc${dark ? ' gcalc--dark' : ''}" data-gift-calc data-cost="${GIFT_CALC.cost}" data-weeks="${GIFT_CALC.weeks}" data-cohort="${GIFT_CALC.cohort}" data-levels="${esc(JSON.stringify(GIFT_CALC.levels))}" data-start="${start}">
  <div class="gcalc__ask"><p class="gcalc__label" id="gcalc-${loc}-q">${give ? 'Choose an amount' : 'Choose the amount you gave'}</p>
    <div class="gcalc__amts" role="group" aria-labelledby="gcalc-${loc}-q">${GIFT_CALC.amounts.map((a) => `<button type="button" class="gcalc__amt" data-amt="${a}" aria-pressed="${a === start}">${giftMoney(a)}${a === GIFT_CALC.amounts[GIFT_CALC.amounts.length - 1] ? '+' : ''}</button>`).join('')}<label class="gcalc__other"><span class="gcalc__sr">Another amount in dollars</span><span aria-hidden="true">$</span><input data-other type="text" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="Other"></label></div></div>
  <p class="gcalc__lead" data-o="lead" aria-live="polite">${d.lead}</p>
  <div class="gcalc__weeks" aria-hidden="true"><ol class="gcalc__bar" data-bar style="--n:${d.fill.length}">${d.fill.map((f, i) => `<li style="--f:${f};--i:${i}"></li>`).join('')}</ol><p class="gcalc__ends"><span data-o="first">${d.unit} 1</span><span data-o="last">${d.unit} ${d.fill.length}</span></p></div>
  <p class="gcalc__week">A week in the accelerator gives a founder team one in-person day in Ventura County, a Lunch &amp; Learn and mentors who know its industry. The founders pay nothing: no tuition, no fees and no equity. The Spring 2027 cohort has 5 to 10 of these places.</p>
  <div class="gcalc__back"><h3 class="gcalc__h">What comes back to you</h3><ul class="gcalc__list"><li>A tax receipt. Startup Ventura is a 501(c)(3) nonprofit, EIN 39-2204612.</li><li>Our report to donors, once a year: founders served, companies launched, jobs created, follow-on capital raised and founders who remain in Ventura County.</li><li>Your name on our <a href="donor-wall.html">donor wall</a>, with every donor to the inaugural cohort.</li>${tiers.map(([n, , , bs]) => `<li data-level="${n}"${off(d.level === n)}><b>${n} recognition</b> in the Founder&rsquo;s Circle.<ul>${bs.map((b) => `<li>${b}</li>`).join('')}</ul></li>`).join('')}<li data-level=""${off(!d.level)}>Founder&rsquo;s Circle recognition starts at ${tiers[0][1]}.</li></ul></div>
  ${give ? `<div class="gcalc__go">
    <div data-route="zeffy"${off(d.route === 'zeffy')}>${out(`Give ${amt}`, ZEFFY, 'zeffy', ' gcalc__btn--give')}<p class="gcalc__note">Opens Zeffy, our donation processor, where you enter the amount. Zeffy charges us nothing, and suggests an optional contribution to itself that you can change.</p></div>
    <div data-route="card"${off(d.route === 'card')}>${out(`Give ${amt} by card`, `${STRIPE_GIVE}?prefilled_amount=${d.route === 'card' ? d.cents : 100000}`, 'card', ' gcalc__btn--give')}<p class="gcalc__note">Opens Stripe with the amount filled in. Stripe keeps 2.2% plus 30 cents of most card gifts. <a href="${ways}" data-cta="give-step" data-cta-location="${loc}-calc-other-ways">Give by bank transfer, check or donor-advised fund</a>.</p></div>
    <div data-route="ways"${off(d.route === 'ways')}><a class="gcalc__btn" href="${ways}" data-cta="give-step" data-cta-location="${loc}-calc-ways">See how to give ${amt}</a><p class="gcalc__note">A gift above ${giftMoney(STRIPE_MAX)} comes by bank transfer, check or donor-advised fund.</p></div>
    <div data-route="talk"${off(d.route === 'talk')}><a class="gcalc__btn" ${talkAttrs('Gift to Startup Ventura')} data-cta="give-step" data-cta-location="${loc}-calc-talk">Talk with Luke about ${amt}${talkNewTab('gcalc__sr')}</a><p class="gcalc__note">A gift this size is above what Zeffy and Stripe take online. Luke Erickson, Executive Director, will set it up with you.${LUKE_BOOKING ? ` The button opens his calendar, where you pick a time for an hour in person. You can also <a href="${lukeMail('Gift to Startup Ventura')}" data-cta="give-step" data-cta-location="${loc}-calc-email">email Luke</a>.` : ''}</p></div>
  </div>` : ''}
  <p class="gcalc__fine">An estimate. It uses ${giftMoney(GIFT_CALC.cost)} for one company&rsquo;s ${GIFT_CALC.weeks} weeks: ${giftMoney(GIFT_CALC.cost * GIFT_CALC.cohort)} for a cohort of up to ${GIFT_CALC.cohort} companies. The Spring 2027 cohort will have 5 to 10. Gifts fund the whole cohort and are not set aside for one company.</p>
</div>`;
};

// Luke's bio was two sentences until 2026-12-14. Every fact in the longer one already appears on
// lukeerickson.html and in the July 1, 2026 announcement on this site; nothing new is claimed.
const board = [
  { n: 'Luke Erickson', r: 'Chairman and Executive Director', p: 'team/luke-erickson.jpg', pos: 'center 22%', li: 'https://www.linkedin.com/in/luke-erickson/', ig: 'https://www.instagram.com/luke_erickson/', site: 'https://lukeerickson.com',
    bio: `Luke Erickson founded Startup Ventura in 2025 and serves as its Chairman and Executive Director. He started it after years of watching Ventura County's talented people leave for San Francisco and Los Angeles to build their companies. Luke came to the work from technology and business development, and he built and exited his own company before founding the nonprofit. He launched Startup Ventura to bring Ventura County a 12-week accelerator, designed with national accelerator brands like Plug and Play, and he leads its programming and partnerships. Since 2025 the organization has earned its 501(c)(3) status and the backing of the City of Ventura's Economic Development department. Its first cohort of founders starts in Spring 2027.` },
  { n: 'Brent Stig-Kraus', videos: ['Lynda.com', 'Mindbody', 'SevenRooms'], r: 'Board Member, Senior Revenue Executive', p: 'team/brent-stig-kraus.jpg', pos: '42% 22%', zoom: 1.5, li: 'https://www.linkedin.com/in/brent-stig-kraus-7958125/',
    bio: `Brent Stig-Kraus is a senior revenue executive with extensive experience scaling SaaS companies through hypergrowth and strategic exits. He most recently served as CRO at SevenRooms, acquired by DoorDash in a $1.2B transaction, and previously held leadership roles at ChowNow and MINDBODY during its $1.9B acquisition by Vista Equity Partners. Earlier in his career, Brent helped drive Lynda.com's growth leading to its $1.5B acquisition by LinkedIn. With a track record of building high-performing teams and driving transformative growth across multiple SaaS verticals, Brent brings deep expertise in enterprise sales, go-to-market strategy, and operational excellence.` },
  { n: 'Brian Gonzalez', videos: ['Curri'], r: 'Board Member, Co-Founder &amp; CTO of Curri', p: 'team/brian-gonzalez.jpg', pos: 'center 30%', li: 'https://www.linkedin.com/in/brianmatthewgonzalez/',
    bio: `Brian Gonzalez is the CTO and co-founder of Curri, a nationwide delivery and logistics platform built for construction wholesalers and distributors. He began his career in startups in 2010 at Dollar Shave Club and has been immersed in the entrepreneurial world ever since. After earning his master's degree in data science, Brian launched Curri in the heart of downtown Ventura, where he continues to lead technology and innovation today. Under his leadership, Curri has raised capital from leading investors including Y Combinator and Bessemer Venture Partners.` },
  // ARCHIVED (2026-07-20, per Luke): removed from the board. Restore by deleting `archived: true`.
  { archived: true, n: 'Stephanie Caldwell', r: 'Board Member, CEO of Ventura Chamber of Commerce', p: 'team/stephanie-caldwell.jpg', pos: 'center 22%', li: 'https://www.linkedin.com/in/stephanie-caldwell-1b02b39/',
    bio: `Stephanie Caldwell has held a senior leadership role at the Ventura Chamber of Commerce since April 2015 and currently serves as a director for the California Chamber of Commerce. With a career spanning sales, operations, and workforce management, she began in the hospitality industry before transitioning into the staffing sector, where she led branch and on-site contingent staffing operations in Silicon Valley supporting major technology companies including Novell and Compaq (now HP). Previously, she served as Chief Operations Officer of the San Jose Silicon Valley Chamber of Commerce and has additional experience in both public service and industry associations, including roles in the district office of a California State Assembly member and as Director of Education and Events for the California Apartment Association's Tri-County Division.` },
  { n: 'Sean Herwaldt', videos: ['Starlink'], r: 'Board Member, Director at Curri, former Global Supply Manager at SpaceX', p: 'team/sean-herwaldt.jpg', pos: 'center 40%', zoom: 1.4, li: 'https://www.linkedin.com/in/seanherwaldt/',
    bio: `Sean Herwaldt is a Director at Curri, the Series B last-mile logistics company, where he leads delivery operations. He started his career at SpaceX, which shaped how he works: first principles, no assumptions, move fast, and never confuse activity with progress. He then joined the longevity company NOVOS to build its operations from scratch, spending four years standing up a supply chain with no playbook, launching products from concept to shelf, rebuilding a customer-experience team with AI that made the team better rather than redundant, and writing his own tools when spreadsheets were no longer enough. Sean is drawn to the craft of taking an idea to something real, then making it repeatable and ready to scale, and he cares as much about the people doing the work as the work itself.` },
];
// Videos on a board member's card (added 2026-12-29, Luke: "add the videos of our board members
// under their board section"). `videos` on a board entry names rows of SCALED_ALL: the companies
// that person founded or worked at. A video shows only once its row has a YouTube id.
const boardVideos = (b) => { const vs = (b.videos || []).map((n) => SCALED_ALL.find((v) => v[0] === n && v[1])).filter(Boolean); return vs.length ? `<div class="board-card__videos"><p class="board-watch__label">Watch what they&rsquo;ve built</p><ul class="board-watch">${vs.map((v) => `<li><a class="board-watch__link" ${scaledLink(v, 'board')} aria-label="Play the video: how ${v[0]} scaled, ${v[4]}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.2l9 5.8-9 5.8z" fill="currentColor"/></svg><span>${v[0]}</span></a></li>`).join('')}</ul></div>` : ''; };
// Layout since 2026-12-29 (Luke: "profile photo with text to the side instead of the drop down"):
// a round profile photo with the name, role and bio beside it, and no "Read bio" toggle or popup.
// full = true (About): one column, the whole bio. full = false (home): two columns, the bio's first
// sentence and a link to the full bios on About.
const boardLead = (bio) => bio.split(/(?<=\.)\s+/)[0];
const boardLinks = (b) => (b.li || b.ig || b.site) ? `<p class="board-card__links">${b.li ? `<a href="${b.li}" target="_blank" rel="noopener">LinkedIn &nearr;</a>` : ''}${b.ig ? `<a href="${b.ig}" target="_blank" rel="noopener">Instagram &nearr;</a>` : ''}${b.site ? `<a href="${b.site}" target="_blank" rel="noopener">${b.site.replace(/^https?:\/\/(www\.)?/, '')} &nearr;</a>` : ''}</p>` : '';
const boardPhoto = (b, h, sizes) => b.p ? `<div class="board-card__media">${pic(`${A}/img/${b.p}`, { cls: 'board-card__photo', w: 600, h, alt: b.n, sizes, style: `${b.pos ? `object-position:${b.pos};` : ''}${b.zoom ? `transform:scale(${b.zoom});transform-origin:${b.pos || 'center'};` : ''}` })}</div>` : '';
// Two layouts (Luke, 2026-12-29). full = About: horizontal panels, round photo, whole bio beside it.
// Otherwise tiles side by side with the photo on top: the home page has "Read bio" (popup, main.js);
// pass `line` (cities page) to show one line of text in place of the toggle.
const boardGrid = (full = false, shown = board.filter(b => !b.archived), line = null) => full
  ? `<div class="board-grid board-grid--full">${shown.map(b => `<article class="board-card">${boardPhoto(b, 600, '(max-width:620px) 72px, 168px')}<div class="board-card__body"><h3 class="board-card__name">${b.n}</h3><p class="board-card__role">${b.r}</p><p class="board-card__bio">${b.bio}</p>${boardVideos(b)}${boardLinks(b)}</div></article>`).join('')}</div>`
  : `<div class="board-grid board-grid--tiles" style="--board-cols:${shown.length}">${shown.map(b => `<article class="board-card">${boardPhoto(b, 720, '(max-width:620px) 92vw, (max-width:1024px) 45vw, 280px')}<div class="board-card__body"><h3 class="board-card__name">${b.n}</h3><p class="board-card__role">${b.r}</p>${line ? `<p class="board-card__bio">${line(b)}</p>` : `<details class="board-card__details"><summary>Read bio</summary><p class="board-card__bio">${b.bio}</p></details>`}${boardVideos(b)}${boardLinks(b)}</div></article>`).join('')}</div>`;

// Testimonials (mirror sv_testimonials(), verbatim) + partner logos (mirror sv_partners()).
const testimonials = [
  ['Sean Herwaldt <span class="testimonial__meta">Annual Benefit guest, November 2025. Now a board member.</span>', 'I was fortunate to attend the first annual Startup Ventura benefit dinner, and the energy in the room was contagious. Operators, founders, and policy makers all came together with one shared mission: expand opportunity in Ventura, attract top talent, and strengthen the community. I firmly believe that building an entrepreneurial culture here will create economic growth and open doors for generations to come. This is only the beginning, and I am excited to play a part in it.'],
  ['Jeff Forestier', 'Throughout my career I have worked with many of the premier venture and private equity firms. Last week I had the privilege to attend an inaugural event for Startup Ventura, meeting an impressive team led by Luke Erickson. It was a pleasure to see a group so focused on benefiting the community, creating new opportunities to support emerging businesses, support entrepreneurs and create jobs in Ventura County.'],
  ['John Will', 'Startup Ventura is building something special. Their remarkable team is not only helping entrepreneurs launch and grow, but also creating the kind of opportunities that allow people to plant real roots here in Ventura. Because of their work, more people can build a life in this community and play an active role in shaping its future.'],
  ['Rob Russel', 'Ventura County has an affordability problem that is also a brain drain problem. People grow up here, get educated here, and then have to leave because there are not enough opportunities to stay. Luke and the team are building something from the ground up by bringing together education, capital, entrepreneurs, and government to create the kind of community where founders can actually succeed, where local innovation drives local jobs and we stop losing our best people to other cities.'],
];
const testimonialGrid = () => `<div class="testimonials">${testimonials.map(([who, q]) => `<figure class="testimonial"><span class="testimonial__mark" aria-hidden="true">&ldquo;</span><blockquote class="testimonial__quote">${q}</blockquote><figcaption class="testimonial__attr">${who}</figcaption></figure>`).join('')}</div>`;
// Each partner: [name, logo in img/, site (optional: the logo links to it), look (optional)].
// Look 'wide' gives a long one-line wordmark more room. Look 'large' (Nu-Line and VCCU, per Luke
// 2026-12-11) shows the logo about one and a half times the size, in a row of its own above the rest. Nu-Line's logo is white on black, so the
// row uses a dark copy on a clear ground (partners/nu-line-partners-dark.png, made from the sponsors
// PNG, which stays as it is for the benefit page and the newsletter). The 2026 Annual Benefit sponsors joined Supporting Partners on
// 2026-12-09: their sponsorship includes a linked logo on the site for a year.
const partnerGroups = [
  ['Supporting partners', [
    ['Nu-Line Partners Inc.', 'partners/nu-line-partners-dark.png', 'https://www.nu-linepartnersinc.com/', 'large'],
    ['Ventura County Credit Union', 'sponsors/ventura-county-credit-union.png', 'https://www.vccuonline.net/', 'large'],
    ['City of Ventura', 'partners/city-of-ventura.png'],
    ['Ventura Chamber of Commerce', 'partners/ventura-chamber-2x.webp'],
    ['The Charitable Foundation', 'partners/charitable-foundation.png'],
    ['Paylocity', 'sponsors/paylocity.webp', 'https://www.paylocity.com/'],
    ['Marsh Agency', 'sponsors/marsh-agency.webp', 'https://www.marshmma.com/', 'wide'],
    ['VensureHR', 'sponsors/vensurehr.webp', 'https://www.vensure.com/'],
  ]],
  ['Educational partners', [
    ['Ventura County Community College District', 'partners/ventura-community-college-2x.png'],
    ['Moorpark College', 'partners/moorpark-college.png'],
    ['Oxnard College', 'partners/oxnard-college.png'],
    ['Ventura College', 'partners/ventura-college.png'],
    ['CSU Channel Islands', 'partners/csu-channel-islands.png'],
    ['Ventura Unified School District', 'partners/ventura-unified.png'],
    ['Oak Park Unified School District', 'partners/oak-park-unified.png'],
    ['California Lutheran University', 'partners/cal-lutheran.png'],
  ]],
  ['Workforce &amp; industry partners', [
    ['Workforce Development Board of Ventura County', 'partners/wdb-ventura-county.png'],
    ['Curri', 'partners/curri.png'],
  ]],
  // Program partners.
  ['Program partners', [
    ['Plug and Play', 'partners/plug-and-play.png'],
    ['gener8tor', 'partners/gener8tor.png'],
  ]],
];
const partnerLogo = ([n, logo, url, look]) => { if (!logo) return `<div class="partner partner--text">${n}</div>`; const img = `<img src="${A}/img/${logo}" height="${look === 'large' ? 100 : 64}" loading="lazy" decoding="async" alt="${n}">`; return `<div class="partner${look ? ` partner--${look}` : ''}">${url ? `<a href="${url}" target="_blank" rel="noopener" data-cta="partner-logo" data-cta-location="partners">${img}</a>` : img}</div>`; };
const partnerRow = () => partnerGroups.map(([label, items]) => { const lead = items.filter((i) => i[3] === 'large'); const rest = items.filter((i) => i[3] !== 'large'); return `<div class="partner-group"><p class="eyebrow partner-group__label">${label}</p>${lead.length ? `<div class="partner-row partner-row--lead">${lead.map(partnerLogo).join('')}</div>` : ''}<div class="partner-row">${rest.map(partnerLogo).join('')}</div></div>`; }).join('');

// Companies founded or headquartered in Ventura County, as a row of logos under "Ventura County
// has built global companies before." (on the home page it sits in the Why Ventura County section,
// without the number cards, per Luke 2026-12-11) (added 2026-12-11, Luke's pick of
// companies): [name, logo in img/, city, look]. The logos came from Wikimedia Commons that day
// (Curri's is the partner logo already here) and are shown as examples: the note under the row
// says they do not imply sponsorship. Keep that note if the row changes.
// [name, logo in img/, city, the file's width, height]. Every logo is drawn at the same area
// (COMPANY_AREA square px, at most 64 px tall), so a long thin wordmark and a compact mark carry
// about the same weight: width = sqrt(area x width / height). A sixth value scales one logo
// up or down when its letters are much heavier or lighter than the rest.
const COUNTY_COMPANIES = [
  ['The Trade Desk', 'companies/the-trade-desk.png', 'Ventura', 480, 59],
  ['Amgen', 'companies/amgen.png', 'Thousand Oaks', 480, 123],
  ['Haas Automation', 'companies/haas-automation.png', 'Oxnard', 229, 200],
  ['Teledyne Technologies', 'companies/teledyne.png', 'Thousand Oaks', 480, 112],
  ['Patagonia', 'companies/patagonia.png', 'Ventura', 480, 89],
  ['Semtech', 'companies/semtech.png', 'Camarillo', 480, 146],
  ['Curri', 'companies/curri.png', 'Ventura', 199, 38, 0.8], // the partner logo with its empty margin trimmed off; a heavy wordmark, so drawn a little smaller
  ['Swarm Aero', 'companies/swarm-aero.png', 'Oxnard', 480, 110], // logo from swarm.aero, 2026-12-11
];
// How They Scaled: one short video a company, on the Startup Ventura YouTube channel (added
// 2026-12-28, Luke's ask; the rest of the companies added 2026-12-29).
// [company, YouTube id, poster in img/scaled/, city, length, one line, group].
// A row with no id is not shown yet. To add a video: put its id here, with posters at
// img/scaled/<poster>-360.webp and -720.webp (4 by 5). main.js section 21 plays it over the page,
// from youtube-nocookie.com, and only on the press, so no page loads anything from YouTube before that.
// Luke, 2026-12-29: "companies not already with a logo should be under the board area or not at all".
// So there are two groups:
// - Rows with no group are companies in the logo row (COUNTY_COMPANIES). They show under "Built here"
//   on /why-ventura-county, and the company's logo on the home page opens the video.
// - Rows marked 'board' are companies a board member worked at. They show only on that board
//   member's card (see `videos` in `board`), never under "Built here".
// GiddyUp and AeroVironment have videos but no logo here and no board member, so they are left out.
const SCALED_ALL = [
  ['Patagonia', 'ACUwK2sBwEI', 'patagonia', 'Ventura', '1:50', 'From climbing hardware in a car trunk to $1.47 billion in sales.'],
  ['Amgen', 'O4U4Usy_cTQ', 'amgen', 'Thousand Oaks', '1:42', 'From a staff of three to about 28,000 people.'],
  ['Haas Automation', '-nCOcKLIi_g', 'haas', 'Oxnard', '1:42', 'From one shop owner\u2019s tool to 200,000 machines.'],
  ['Semtech', 'dc3_HIQKadE', 'semtech', 'Camarillo', '1:45', 'From nearly missing payroll to $1.05 billion in sales.'],
  ['The Trade Desk', 'u0hPSVrLuz0', 'the-trade-desk', 'Ventura', '1:45', 'From a 2009 start in Ventura to $2.9 billion in revenue.'],
  ['Curri', 'GY2r7wuAhmY', 'curri', 'Ventura', '1:47', 'Two friends, a plumbing job and a delivery fleet on demand.'],
  ['Swarm Aero', 'onu5PPKABWQ', 'swarm-aero', 'Oxnard', '1:52', 'Four years old, with an aircraft designed to be built 1,000 times a year.'],
  ['Lynda.com', 'xkd5_PBpVMg', 'lynda', '', '1:33', '', 'board'],
  ['Mindbody', 'nbr9LSUi4qE', 'mindbody', '', '1:15', '', 'board'],
  ['SevenRooms', '4SoTy-8dfes', 'sevenrooms', '', '1:35', '', 'board'],
  ['Starlink', 'agQPri1A5ao', 'starlink', '', '1:14', '', 'board'],
].filter((v) => v[1]);
const SCALED_VIDEOS = SCALED_ALL.filter((v) => !v[6]);
const scaledLink = ([n, id], loc) => `href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" data-film-youtube="${id}" data-film-title="How ${n} scaled, a Startup Ventura video" data-cta="scaled-video" data-cta-location="${loc}"`;
const scaledCards = (loc) => `<ul class="scaled-grid">${SCALED_VIDEOS.map((v) => { const [n, , poster, city, len, line] = v; const src = `${A}/img/scaled/${poster}`; return `<li><a class="scaled-card" ${scaledLink(v, loc)} aria-label="Play the video: how ${n} scaled, ${len}"><span class="scaled-card__pic"><img src="${src}-720.webp" srcset="${src}-360.webp 360w, ${src}-720.webp 720w" sizes="(max-width:640px) 92vw, 340px" width="720" height="900" alt="" loading="lazy" decoding="async"><span class="film-card__play"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.2l9 5.8-9 5.8z" fill="currentColor"/></svg></span><span class="film-card__len" aria-hidden="true">${len}</span></span><span class="scaled-card__city">${city}</span><span class="scaled-card__name">${n}</span><span class="scaled-card__line">${line}</span></a></li>`; }).join('')}</ul>`;
const COMPANY_AREA = 5400;
const companyWidth = (w, h, scale = 1) => Math.round(Math.min(Math.sqrt(COMPANY_AREA * w / h), 64 * w / h) * scale);
// videos: a logo whose company is in SCALED_VIDEOS becomes a link that plays its video (home page).
const companyRow = ({ videos = '' } = {}) => `<div class="company-row">${COUNTY_COMPANIES.map(([n, logo, city, w, h, scale]) => { const v = videos && SCALED_VIDEOS.find((x) => x[0] === n); const img = `<img src="${A}/img/${logo}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${n}">`; return `<figure class="company${v ? ' company--video' : ''}" style="--w:${companyWidth(w, h, scale)}px">${v ? `<a ${scaledLink(v, videos)} aria-label="Play the video: how ${n} scaled, ${v[4]}">${img}<span class="company__city"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3l12 7-12 7z" fill="currentColor"/></svg>${city}</span></a>` : `${img}<figcaption>${city}</figcaption>`}</figure>`; }).join('')}</div>${videos ? `<div class="company-row__cta"><a class="btn btn--blue btn--play" href="why-ventura-county.html#built-here" data-cta="scaled-videos" data-cta-location="${videos}">${reelIcon('<path d="M7 4.5l8 5.5-8 5.5z" fill="currentColor"/>')}<span>Watch how they grew</span></a></div>` : ''}<p class="company-row__note">Founded or headquartered in Ventura County. Logos belong to their owners and do not imply sponsorship.</p>`;

// Proof points for government and funder readers: companies this county has
// already produced, each with a visible source. Replaces the former uncited
// cost-of-living / affordability / jobs-multiplier strip (2026-10-25 audit).
// 2026-10-27: the incubator count gave way to the S&P 500 headquarters count
// (Amgen and Teledyne, Thousand Oaks; verified against the constituent list that
// day). The Trade Desk left the index on 2026-09-21, so its card uses the peak
// market value in the past tense. Re-check membership before each cohort cycle.
// Traction, on /impact and the page for cities: every number on screen at once, no boxes (Luke,
// 2026-12-28; figures approved by Luke the same day). Row: [eyebrow, number, label].
const PROGRESS_STATS = [
  ['Founders', '54', 'founders met so far.'],
  ['Community', '179', 'meetings with local stakeholders.'],
  ['Annual Benefit', '100+', 'guests in December 2026, on a night that raised funding for the inaugural cohort.'],
  ['City of Ventura', '2025', 'The year the City approved funding, through its Economic Development department.'],
  ['The Foundation of VCCU', '$10K', 'community grant, awarded in October 2026.'],
  ['National Science Foundation', '$3M', 'The most our pending ATE grant application could bring. The Ventura County Community College District is the lead applicant.'],
];
const statGrid = (stats) => `<ul class="stat-grid">${stats.map(([e, n, l]) => `<li><p class="stat-fig__eyebrow">${e}</p><p class="stat-fig__num">${n}</p><p class="stat-fig__label">${l}</p></li>`).join('')}</ul>`;
// The case for the county: a carousel of figures, each one a link to its short post in COUNTY_POSTS
// (2026-12-28, in place of the rows of stat boxes). main.js section 11b adds the arrows; without
// JavaScript the row swipes. Row: [post file, eyebrow, number, label]. The Trade Desk left the S&P 500
// on 2026-09-21, so its figure is a past peak. Re-check index membership before each cohort cycle.
// Luke, 2026-12-29: "make tech pay either further up on the partner page on the carosel, or make all 4
// visable, if we keep carosel we need more than 4". Both are done: Tech pay is second, and a row of
// four or fewer shows every figure at once (stat-car--all, no arrows). Five or more stay a carousel.
const COUNTY_STATS = [
  ['the-trade-desk-ventura.html', 'The Trade Desk', '$40B+', 'Peak market value of an ad technology company founded in Ventura.'],
  ['tech-jobs-pay-ventura-county.html', 'Tech pay', '$132,833', 'Average yearly pay in local tech jobs, about twice the private average.'],
  ['curri-ventura.html', 'Curri', '$42M', 'Series B raised by a Ventura delivery startup in 2023.'],
  ['sp-500-companies-ventura-county.html', 'S&amp;P 500', '2', 'Companies with headquarters here: Amgen and Teledyne.'],
  ['ventura-county-population-jobs.html', 'People leaving', '5,027', 'More people moved away than moved in from the rest of the U.S. in 2025.'],
];
const countyCarousel = (stats = COUNTY_STATS) => `<div class="stat-car${stats.length <= 4 ? ' stat-car--all' : ''}" role="region" aria-label="Ventura County in numbers"${stats.length <= 4 ? '' : ' tabindex="0"'}>${stats.map(([f, e, n, l]) => `<a class="stat-car__slide" href="${f}"><span class="stat-fig__eyebrow">${e}</span><span class="stat-fig__num">${n}</span><span class="stat-fig__label">${l}</span><span class="stat-car__more">Read the story &rarr;</span></a>`).join('')}</div>`;
// The proof on its own, without the people leaving: foundations and soft landing.
const PROOF_STATS = COUNTY_STATS.slice(0, 4);
const statBand = () => `<section class="section stat-band">${waveFull}<div class="wrap" style="position:relative;z-index:2"><div class="stat-band__grid"><div class="stat"><div class="stat__num" data-count="75">75</div><div class="stat__label">Attended the first annual benefit</div></div><div class="stat"><div class="stat__num" data-count="17" data-prefix="$" data-suffix="K">$17<span class="unit">K</span></div><div class="stat__label">Raised in one night</div></div><div class="stat"><div class="stat__num" data-count="5">5</div><div class="stat__label">Keynote speakers</div></div></div></div></section>`;
const eventGallery = () => `<div class="event-gallery">${[1, 2, 3, 4, 5, 6].map(n => `<img src="${A}/img/event/benefit-0${n}.jpg" width="900" height="900" loading="lazy" decoding="async" alt="Startup Ventura Annual Benefit, photo ${n}">`).join('')}</div>`;
// LIVE Netlify Forms. Netlify detects each form at deploy time from this static
// HTML (name + data-netlify + hidden form-name input) and captures submissions
// (dashboard + email notifications). The delegated handler injected by page()
// submits via fetch so the branded inline success shows instead of Netlify's
// generic success page. The same form name on two pages (notify) shares one
// submissions bucket on purpose.
const FORM_SUCCESS = {
  contact: 'Thanks, your message is in. Expect a reply within a few days.',
  notify: AP.notify,
  newsletter: 'You are subscribed. Watch your inbox for events and announcements.',
  'partner-government': 'Request received. We will reply within 2 business days to schedule a working session.',
  'partner-foundations': 'Thanks. We will reply within 2 business days.',
  careers: 'Thanks for applying. We review every application and will reach out if there is a fit.',
  connect: 'Thanks. A real person will reach out within a day or two to find a time that works.',
  apply: AP.success,
  mentor: 'Thank you. We got your note and will be in touch.',
  workshop: 'You are on the list. We will email you when the next workshop is scheduled.',
  events: 'You are on the list. Every event invitation will land in your inbox.',
  rsvp: 'RSVP received. Your calendar invite will arrive by email.',
  'soft-landing': 'Thanks. We will reply within a few days with next steps.',
  giving: 'Thank you. We got your note and will be in touch.',
  'legacy-gift': 'Thank you. Luke Erickson will write back to set a time.',
};
const form = (type, submit, org = false, msg = true, opts = {}) => {
  // The subject line of the notification email comes from the CRM table, so a new form
  // has to be added there (which also files it in the CRM) before it can be built.
  if (!FORMS[type]) throw new Error(`form "${type}" is missing from netlify/functions/lib/map-submission.mjs`);
  const phone = !!opts.phone, interest = opts.interest || null, two = !!opts.twoCol;
  const interestLabel = opts.interestLabel || 'Area of interest';
  const linkLabel = opts.linkLabel || null; // optional URL field (e.g. LinkedIn/resume)
  const msgLabel = opts.msgLabel || 'Message';
  // opts.ga = { event, param, field }: one GA4 event on a successful submit, carrying a
  // single parameter read from the named field (a dropdown, never anything typed).
  // NF_SCRIPT fires it; nothing fires on a validation error or a failed submit.
  // With no param the event is sent on its own, with no parameters (the mentor form:
  // every field on it is typed by the visitor, so nothing from it goes to analytics).
  const ga = opts.ga ? ` data-ga-event="${esc(opts.ga.event)}"${opts.ga.param ? ` data-ga-param="${esc(opts.ga.param)}" data-ga-field="${esc(opts.ga.field)}"` : ''}` : '';
  const orgLabel = opts.orgLabel || 'Organization';
  // opts.text = { name, label, required }: one extra short text field, placed before the link field.
  const text = opts.text || null;
  const full = two ? ' field--full' : '';
  // idSuffix keeps ids unique when the same form appears multiple times on one
  // page (e.g. the per-event rsvp forms); hidden adds fixed name/value inputs.
  const id = (f) => `${type}${opts.idSuffix != null ? `-${opts.idSuffix}` : ''}-${f}`;
  return `<form class="form${two ? ' form--grid' : ''}" name="${type}" method="POST" data-netlify="true" data-netlify-honeypot="website"${opts.redirect ? ` action="${opts.redirect}" data-redirect="${opts.redirect}"` : ''} data-success="${FORM_SUCCESS[type] || 'Thanks, we got it.'}"${ga}>
<input type="hidden" name="form-name" value="${type}">
${Object.entries({ subject: FORMS[type].subject, ...opts.hidden }).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('\n')}
${FORM_GUARD_FIELDS}
${(type !== 'notify' && type !== 'newsletter') ? `<div class="field"><label for="${id('name')}">Name <span class="req">*</span></label><input id="${id('name')}" name="name" type="text" autocomplete="name" minlength="2" maxlength="${LIMITS.name}" required></div>` : ''}
${org && !opts.orgOptional ? `<div class="field${full}"><label for="${id('org')}">${orgLabel} <span class="req">*</span></label><input id="${id('org')}" name="organization" type="text" autocomplete="organization" required></div>` : ''}
<div class="field"><label for="${id('email')}">Email <span class="req">*</span></label><input id="${id('email')}" name="email" type="email" autocomplete="email" required></div>
${org && opts.orgOptional ? `<div class="field${full}"><label for="${id('org')}">${orgLabel}</label><input id="${id('org')}" name="organization" type="text" autocomplete="organization"></div>` : ''}
${phone ? `<div class="field"><label for="${id('phone')}">Phone</label><input id="${id('phone')}" name="phone" type="tel" autocomplete="tel"></div>` : ''}
${interest ? `<div class="field"><label for="${id('interest')}">${interestLabel}${opts.interestRequired ? ' <span class="req">*</span>' : ''}</label><select id="${id('interest')}" name="interest"${opts.interestRequired ? ' required' : ''}>${opts.interestRequired ? '<option value="" selected disabled>Choose one</option>' : ''}${interest.map(o => `<option>${o}</option>`).join('')}</select></div>` : ''}
${text ? `<div class="field"><label for="${id(text.name)}">${text.label}${text.required ? ' <span class="req">*</span>' : ''}</label><input id="${id(text.name)}" name="${esc(text.name)}" type="text" maxlength="120"${text.required ? ' required' : ''}></div>` : ''}
${linkLabel ? `<div class="field"><label for="${id('link')}">${linkLabel}</label><input id="${id('link')}" name="link" type="url" placeholder="https://" autocomplete="url"></div>` : ''}
${msg ? `<div class="field${full}"><label for="${id('message')}">${msgLabel}${opts.msgOptional ? '' : ' <span class="req">*</span>'}</label><textarea id="${id('message')}" name="message" rows="6"${opts.msgOptional ? '' : ' required'}></textarea></div>` : ''}
${TURNSTILE_SITE_KEY ? `<div class="field${full} form__turnstile">${turnstileWidget()}</div>` : ''}<div class="form__submit${full}"><button class="btn btn--blue" type="submit">${submitLabel(submit)}</button></div>${opts.note ? `<p class="form__note${full}">${opts.note}</p>` : ''}<p class="form__status${full}" role="status" aria-live="polite"></p></form>`;
};
// Cloudflare Turnstile (added 2026-11-01). The site key is baked into the pages at
// build time; the secret stays in the Netlify environment for
// netlify/functions/submit.mjs, which verifies the token before a submission reaches
// Netlify Forms. With no site key the widget is not rendered and the function skips
// the check (local preview); the build logs one warning. Managed mode widget for
// startupventura.com and www.startupventura.com, separate from the VCIF site's.
const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';
if (!TURNSTILE_SITE_KEY) console.warn('turnstile: TURNSTILE_SITE_KEY is not set, so the forms are unprotected. Fine for local preview only.');
const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
// LAZY 2026-11-18 (perf): the newsletter block puts a form on nearly every page, so
// the script was loading sitewide. It now loads the first time someone focuses or
// taps inside a form that has a widget; window.svTurnstile() is the loader, and the
// submit handler below calls it too and then waits for the token.
// 2026-11-26: apply, contact, board-interest and careers used to load it with the
// page. On a phone that was about 2 MB of the 2.2 MB those pages weighed, paid for by
// every visitor whether or not they touched the form, so they are lazy now as well.
const TURNSTILE_LAZY = `<script>(function(){var done=false;window.svTurnstile=function(){if(done){return;}done=true;var s=document.createElement('script');s.src='${TURNSTILE_SRC}';s.async=true;document.head.appendChild(s);};function on(e){var f=e.target&&e.target.closest&&e.target.closest('form');if(f&&f.querySelector('.cf-turnstile')){window.svTurnstile();document.removeEventListener('focusin',on,true);document.removeEventListener('pointerdown',on,true);}}document.addEventListener('focusin',on,true);document.addEventListener('pointerdown',on,true);})();</script>`;
// The widget sits above the submit button; Turnstile adds the hidden cf-turnstile-response input itself.
const turnstileWidget = (theme = 'light') => TURNSTILE_SITE_KEY ? `<div class="cf-turnstile sv-turnstile" data-sitekey="${TURNSTILE_SITE_KEY}" data-theme="${theme}" data-size="flexible"></div>` : '';
// Every form carries the honeypot (website: real people never see it) and a hidden
// sv-verified field that submit.mjs fills with a signature once the token checks out.
const FORM_GUARD_FIELDS = '<p class="nf-hp" hidden aria-hidden="true"><label>Do not fill this out if you are human: <input name="website" tabindex="-1" autocomplete="off"></label></p>\n<input type="hidden" name="sv-verified" value="">';
// Delegated submit handler for every Netlify form on a page (injected by page()).
// If the form has a Turnstile widget and its token is not there yet (the script is
// lazy on most pages, and a fast typist can submit within a second or two of first
// focus), the handler starts the script if needed and waits up to 30 seconds for the
// token before sending. It never sends without one. A form built with opts.ga also
// fires its own GA4 event here, on success only (see form()).
// Button states (2026-12-14): on submit the button shows "Sending" (data-state="busy") and
// the form carries aria-busy. A form that redirects keeps "Sending" up until the thank-you
// page loads (reset after 8 s, or when the page comes back from the back/forward cache); a
// form that confirms in place shows "Sent" for 1.6 s. An error returns the first label.
// The analytics calls and their order are unchanged.
const NF_SCRIPT = `<script>document.addEventListener('submit',function(e){var f=e.target;if(!f||!f.querySelector||!f.querySelector('input[name="form-name"]'))return;e.preventDefault();var s=f.querySelector('.form__status');var b=f.querySelector('button[type=submit]');var st=function(x){if(!b)return;b.setAttribute('data-state',x);var q=b.querySelectorAll('.swap>span');for(var i=0;i<q.length;i++){q[i].setAttribute('aria-hidden',q[i].getAttribute('data-for')===x?'false':'true');}};var go=false,fin=false;if(b)b.disabled=true;st('busy');f.setAttribute('aria-busy','true');var w=f.querySelector('.cf-turnstile');var rw=function(){try{if(w&&window.turnstile){window.turnstile.reset(w);}}catch(err){}};var tk=function(){var i=f.querySelector('[name="cf-turnstile-response"]');return !!(i&&i.value);};var ready=(!w||tk())?Promise.resolve():new Promise(function(ok,no){if(window.svTurnstile){window.svTurnstile();}if(s){s.className=s.className.replace(' is-err','').replace(' is-ok','');s.textContent='One moment, checking the form.';}var t0=Date.now();var iv=setInterval(function(){if(tk()){clearInterval(iv);if(s){s.textContent='';}ok();}else if(Date.now()-t0>30000){clearInterval(iv);no(new Error('The security check did not finish. Please reload the page and try again.'));}},150);});ready.then(function(){return fetch('/.netlify/functions/submit',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(f)).toString()});}).then(function(r){return r.json().catch(function(){return {};}).then(function(d){if(!r.ok){var e=new Error(r.status);e.message=d&&d.error?d.error:'';throw e;}});}).then(function(){var ge=f.getAttribute('data-ga-event'),gk=f.getAttribute('data-ga-param'),gf=f.querySelector('[name="'+(f.getAttribute('data-ga-field')||'')+'"]'),gp={};if(ge&&gk&&gf){gp[gk]=gf.value;}var tr=function(){try{if(window.dataLayer){dataLayer.push({event:'form_submit',form_name:f.getAttribute('name')});}if(window.gtag){gtag('event','form_submit',{form_name:f.getAttribute('name')});}if(ge&&!f.svGa){f.svGa=true;var o={event:ge};for(var k in gp){o[k]=gp[k];}if(window.dataLayer){dataLayer.push(o);}if(window.gtag){gtag('event',ge,gp);}}}catch(err){}};var rd=f.getAttribute('data-redirect');if(rd){tr();go=true;setTimeout(function(){if(b)b.disabled=false;st('idle');f.removeAttribute('aria-busy');},8000);window.location.href=rd;return;}if(s){s.className=s.className.replace(' is-err','')+' is-ok';s.textContent=f.getAttribute('data-success')||'Thanks, we got it.';}f.reset();rw();tr();fin=true;st('done');setTimeout(function(){st('idle');},1600);}).catch(function(err){rw();if(s){s.className=s.className.replace(' is-ok','')+' is-err';s.textContent=(err&&err.name!=='TypeError'&&err.message)||'Your message did not send. Please try again, or email info@startupventura.com.';}}).finally(function(){if(go)return;if(b)b.disabled=false;if(!fin)st('idle');f.removeAttribute('aria-busy');});});window.addEventListener('pageshow',function(e){if(!e.persisted)return;var bs=document.querySelectorAll('button[data-state]');for(var i=0;i<bs.length;i++){bs[i].disabled=false;bs[i].setAttribute('data-state','idle');var q=bs[i].querySelectorAll('.swap>span');for(var j=0;j<q.length;j++){q[j].setAttribute('aria-hidden',q[j].getAttribute('data-for')==='idle'?'false':'true');}}var fs=document.querySelectorAll('form[aria-busy]');for(var k=0;k<fs.length;k++){fs[k].removeAttribute('aria-busy');}});</script>`;

// Annual Benefit 2026 photos (img/event/benefit-2026-NN.jpg, WebP sizes from
// scripts/benefit-reel-images.mjs), by a short key: [file, alt]. Added across the site on
// 2026-12-11 after a photo audit, and extended on 2026-12-26 with more photos of the same night
// (13 and up; the numbers that are missing were not placed). They are photos of the benefit, so
// every caption says so: on program pages nobody should read them as cohort sessions.
// Rules for this list: name nobody but Luke Erickson and Mayor Doug Halter, and never take a name
// from a badge. No guest's close-up as a page header. No photo twice on a page (page() checks),
// and no two of the same moment: lights and handTalk are the pair in this list.
const EVENT_PHOTOS = {
  laughing: ['benefit-2026-01', 'Guests laughing together at the bar at the Annual Benefit'],
  room: ['benefit-2026-02', 'A speaker holds up a page while addressing guests under string lights'],
  crowd: ['benefit-2026-03', 'Guests in conversation in the crowd, drinks in hand'],
  speakerA: ['benefit-2026-04', 'A speaker with a microphone addresses the room'],
  hug: ['benefit-2026-05', 'Two guests greet each other with a hug'],
  speakerB: ['benefit-2026-06', 'A speaker in a black jacket talks to the audience'],
  speakerC: ['benefit-2026-07', 'Mayor Doug Halter, in a white shirt, holds the microphone'], // named by Luke, 2026-12-14
  bar: ['benefit-2026-08', 'Guests gathered at the bar, two of them looking at a phone'],
  lights: ['benefit-2026-09', 'Three guests talking under string lights'],
  banner: ['benefit-2026-10', 'Luke Erickson and two guests in front of the Startup Ventura banner'],
  wide: ['benefit-2026-11', 'Guests fill the rooftop room under a screen that lists the speakers'],
  listening: ['benefit-2026-12', 'A guest holding a beer listens in conversation'],
  fullRoom: ['benefit-2026-13', 'Guests fill the rooftop room, standing and seated, facing the speaker'],
  smilingCrowd: ['benefit-2026-14', 'Guests at a long table and standing behind it smile toward the speaker'],
  phoneUp: ['benefit-2026-15', 'A guest holds up a phone to film two speakers at the front of the room'],
  stringLightLaugh: ['benefit-2026-16', 'Three guests laugh together under string lights'],
  tableTalk: ['benefit-2026-17', 'Four guests talk over pizza at a table while others mingle behind them'],
  lukeMic: ['benefit-2026-18', 'Luke Erickson speaks into a microphone'],
  whiteShirtMic: ['benefit-2026-19', 'Mayor Doug Halter, in a white shirt, holds the microphone'],
  barWide: ['benefit-2026-20', 'Guests talk in groups along the bar under rows of string lights'],
  pizzaCrowd: ['benefit-2026-21', 'Guests gather by tables of pizza on the rooftop'],
  barGroup: ['benefit-2026-22', 'Guests lean on the bar in conversation'],
  circleTalk: ['benefit-2026-23', 'A group of guests share a conversation, drinks in hand'],
  holidaySweater: ['benefit-2026-24', 'Three guests talk, one in a green holiday sweater'],
  closeTalk: ['benefit-2026-25', 'Two guests in conversation with the crowd behind them'],
  handTalk: ['benefit-2026-26', 'A guest makes a point with a hand gesture while two others listen'],
  barFriends: ['benefit-2026-27', 'Two guests share a laugh by the window'],
  listeningCrowd: ['benefit-2026-31', 'Rows of guests stand listening to a speaker'],
  lukeAndGuest: ['benefit-2026-32', 'Luke Erickson reads from a page beside a smiling guest at the front of the room'],
  lukeWindow: ['benefit-2026-33', 'Luke Erickson speaks into a microphone in front of tall windows'],
  highTable: ['benefit-2026-36', 'Guests stand around a high table by the windows at night'],
  tapWallTalk: ['benefit-2026-38', 'Guests talk in a small group in front of the tap wall'],
  tableGroup: ['benefit-2026-39', 'Guests seated and standing around a table, one smiling'],
  eveningCrowd: ['benefit-2026-40', 'Guests stand in groups on the rooftop at night'],
};
// Pixel size from the file header (JPEG, PNG, WebP), for the feed (email clients such
// as Outlook ignore CSS max-width and need width and height) and for the srcset of event photos.
const imgSize = (file) => {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) }; }
    if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  throw new Error(`cannot read the pixel size of ${file}`);
};
const EVENT_CAPTION = 'Annual Benefit, December 2026';
// The srcset lists every WebP size on disk with its real width. The 1600 file is optional (photo 03
// has none, phoneUp's is 1490 wide). The sizes given here for phones stay a little under the true
// width, so a phone keeps the 1086 file and the 1600 one goes to laptops and larger screens.
const eventSet = (file) => [640, 1086, 1600].map((w) => `${file}-${w}.webp`).filter((f, i) => i < 2 || fs.existsSync(path.join(OUT, A, 'img/event', f))).map((f) => `${A}/img/event/${f} ${imgSize(path.join(OUT, A, 'img/event', f)).w}w`).join(', ');
const eventImg = (key, { cls = '', sizes = '(max-width:900px) 92vw, 560px', eager = false, alt } = {}) => { const [file, a] = EVENT_PHOTOS[key]; const src = `${A}/img/event/${file}`; return `<img${cls ? ` class="${cls}"` : ''} src="${src}-1086.webp" srcset="${eventSet(file)}" sizes="${sizes}" width="1086" height="724" alt="${alt === undefined ? a : alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`; };
// A framed photo with its caption.
const eventPhoto = (key, { cls = '', sizes, caption = EVENT_CAPTION } = {}) => `<figure class="photo-frame${cls ? ' ' + cls : ''}">${eventImg(key, { sizes })}${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
// Three photos in a row, one caption under them.
const eventStrip = (keys, caption = EVENT_CAPTION) => `<div class="photo-strip">${keys.map((k, i) => `<figure class="photo-strip__item">${eventImg(k, { sizes: `(max-width:700px) ${i ? 46 : 92}vw, 360px` })}</figure>`).join('')}</div><p class="photo-strip__caption">${caption}</p>`;
// Page header. opts.photo (a key above) puts a photo on the right that fades into the page
// (a band above the text on narrow screens). opts.dark runs the photo full width under a navy
// gradient with white text. A header with a photo uses the full wrap, whatever narrow says.
// caption: the line over a head photo. It defaults to the event line; pass one to name who is in the photo.
// focus: the CSS object-position the crop holds on to (it is 50% 30% otherwise). tall: a taller
// band on phones, for a photo with people at its top and bottom edges.
const pageHead = (e, h, lede, narrow = false, { photo = '', dark = false, caption = EVENT_CAPTION, focus = '', tall = false } = {}) => `<section class="section section--head${photo ? ` section--head-photo${dark ? ' section--head-dark' : ''}` : ''}">${photo ? `<figure class="page-head-photo${tall ? ' page-head-photo--tall' : ''}"${focus ? ` style="--focus:${focus}"` : ''}>${eventImg(photo, { sizes: dark ? '(max-width:700px) 84vw, 100vw' : '(max-width:860px) 84vw, 52vw', eager: true })}<figcaption>${caption}</figcaption></figure>` : ''}${dark && HOLIDAY ? seasonLights() : ''}<div class="wrap${narrow && !photo ? ' wrap--narrow' : ''}"><header class="page-head"><p class="eyebrow eyebrow--flag">${e}</p><h1 class="display">${h}</h1><p class="lede">${lede}</p></header></div></section>`;
const card = (href, eyebrow, title, text, link) => `<a class="card card--link" href="${href}"><div class="card__body">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h3 class="card__title">${title}</h3><p class="card__text">${text}</p><span class="card__link">${link}</span></div></a>`;

// News data lives above the pages: the homepage "News & Events" section and
// the News pages both render from it, and so does /feed.xml (RSS). A new post
// needs a published time as well as its display date, for example
//   date: 'November 4, 2026', published: '2026-11-04T10:30:00-08:00',
// set to when it goes live (Pacific offset: -07:00 in summer, -08:00 in winter).
// The build stops with a clear message if a post dated 2026-10-28 or later lacks it.
//
// Optional fields (2026-12-26): seoTitle and seoDesc (the <title> and the search description when
// they differ from the headline and the card excerpt), subhead (a line under the headline),
// noHero (no wide photo above the text; img still feeds the cards and the feed), imgTop (cards
// crop img from its top edge, for a picture whose subject sits at the top), shareImg (a 1200 by
// 630 crop for link previews in place of img), figure (a picture placed in the text column after
// the first paragraph; the feed leaves it out when figureIsImg says it repeats img), bandPhoto
// (the EVENT_PHOTOS key behind the closing band, for a post that shows fullRoom itself) and source
// (the publication a reprinted story came from, named in the page's structured data). A paragraph
// that starts with a block tag (h2, figure, div, a list or its own <p>) is written as it is; the
// rest are wrapped in <p>.
const postBlock = (t) => (/^<(h[2-6]|figure|div|ul|ol|p)\b/.test(t) ? t : `<p>${t}</p>`);
const postBody = (p, forFeed = false) => {
  const blocks = p.paras.map(postBlock);
  const fig = forFeed && p.figureIsImg ? '' : p.figure || '';
  if (fig) blocks.splice(1, 0, fig);
  return blocks.join('') + (p.extra || '');
};
// The Ventura Breeze front page: the clean copy Luke supplied (2026-12-26), in place of his photo of
// the paper. The same picture is the post's card and the figure in its text;
// ventura-breeze-front-page-2.jpg in img/og is the top of it (masthead and headline) cut to 1200 by
// 630 for link previews. Files under assets/ are cached for a year, so a new picture needs a new name.
const BREEZE_PHOTO = 'img/news/ventura-breeze-front-page-2';
const BREEZE_ALT = 'Front page of the Ventura Breeze with the headline Startup Ventura Seeks Local Entrepreneurs.';
const breezeFigure = `<figure class="entry-figure">${pic(`${A}/${BREEZE_PHOTO}.jpg`, { alt: BREEZE_ALT, w: 760, h: 759, sizes: '(max-width:600px) 92vw, 520px' })}<figcaption>Ventura Breeze, December 23 to January 5 issue</figcaption></figure>`;
// The recap's gallery, in the order of the evening: arriving and talking, the talks and the people
// listening, then the rooftop afterward. No similar photos sit side by side in rows of three
// (desktop) or two (phones). Its hero is the wide photo, so wide stays out of this list.
const RECAP_GALLERY = [
  'barWide', 'stringLightLaugh', 'pizzaCrowd', 'tableTalk', 'bar', 'hug', 'circleTalk', 'banner', 'holidaySweater', 'closeTalk', 'tapWallTalk', 'barGroup',
  'lukeMic', 'fullRoom', 'whiteShirtMic', 'room', 'speakerA', 'smilingCrowd', 'listeningCrowd', 'lukeAndGuest', 'speakerB', 'tableGroup', 'speakerC', 'crowd',
  'lights', 'barFriends', 'eveningCrowd', 'laughing', 'highTable', 'listening',
];
// Our own photos inside the Ventura Breeze story. They did not run in the paper, so each caption
// names the event, the date and Startup Ventura.
const NIGHT = 'Annual Benefit, December 9, 2026. Photo: Startup Ventura';
const entryPhoto = (key, caption = NIGHT) => `<figure class="entry-figure entry-figure--wide">${eventImg(key, { sizes: '(max-width:780px) 92vw, 720px' })}<figcaption>${caption}</figcaption></figure>`;
const newsPosts = [
  {
    // Mentor applications announcement (Luke, 2026-12-29: "add an announcment to the website for
    // mentor applications being opened optimize the new article for seo"). Every fact here is already
    // on /mentor or in the posts below: opened December 9 at the Annual Benefit, runs in the member
    // portal, four ways to help, unpaid, in person or remote. No closing date is stated because none
    // has been set. The photo is from the benefit, and its caption says so. The last paragraph takes
    // the founder dates from AP, so it reads correctly before and after January 11.
    file: 'news-mentor-applications-ventura-county.html', crumb: 'Mentor applications',
    title: 'Mentor Applications Are Open for the First Startup Ventura Cohort',
    seoTitle: 'Become a Startup Mentor in Ventura County',
    seoDesc: 'Startup Ventura is taking mentor applications for its Spring 2027 accelerator cohort. Volunteer an hour or more, in Ventura County or remotely.',
    subhead: 'Volunteer an hour or more with the founders in our Spring 2027 accelerator, in person in Ventura County or remotely',
    date: 'December 29, 2026', published: '2026-12-29T14:30:00-08:00', img: `${A}/img/news/mentor-applications-open.jpg`,
    alt: 'A guest makes a point with a hand gesture while two others listen at the 2026 Annual Benefit',
    excerpt: 'Startup Ventura is taking applications from mentors for its first accelerator cohort, which starts in Spring 2027. Mentors volunteer in person in Ventura County or remotely.',
    noHero: true, figure: entryPhoto('handTalk'), bandPhoto: 'phoneUp',
    paras: [
      `Startup Ventura is taking applications from mentors for its first accelerator cohort, which starts in Spring 2027. Applications opened at the Annual Benefit on December 9, 2026, and you can <a href="${MENTOR_SIGNUP}" data-cta="mentor-apply" data-cta-location="news-mentor-open-intro">apply to mentor</a> today.`,
      'Startup Ventura is a 501(c)(3) nonprofit startup accelerator in Ventura County, California. The 12-week program is free for founders, takes no equity and will accept 5 to 10 early-stage companies. When one of those founders gets stuck on a problem you solved years ago, we put you in the same room.',
      '<h2>What Startup Ventura mentors do</h2>',
      'Mentors help founders in four ways:',
      '<ul><li>Lead a Lunch &amp; Learn.</li><li>Hold office hours with cohort founders.</li><li>Help a team get ready for Demo Day.</li><li>Take one founder under your wing.</li></ul>',
      'Give what your schedule allows. One good conversation can change a founder\'s direction. Mentors are unpaid volunteers. You can mentor in person in Ventura County or remotely. The <a href="mentor.html">mentor page</a> has a 63-second video on what mentoring looks like.',
      '<h2>How to apply to mentor</h2>',
      `<ol><li>Open the <a href="${MENTOR_SIGNUP}" data-cta="mentor-apply" data-cta-location="news-mentor-open-steps">mentor sign-up</a>, watch the short video and answer five questions.</li><li>Press Send. That is the whole application.</li><li>Create a member portal account if you want to follow it there.</li></ol>`,
      '<h2>What happens after you apply</h2>',
      `${mentorOrder('')}`,
      MENTOR_NO_PROMISE,
      '<h2>Dates for founders</h2>',
      `${AP.founderFaq} The <a href="accelerator.html">accelerator page</a> has the program details.`,
    ],
    extra: `<div class="entry-actions">${mentorApply('news-mentor-open', 'btn--blue')}<a class="entry-actions__link" href="mentor.html" data-cta="mentor" data-cta-location="news-mentor-open">What mentors do &rarr;</a></div>`,
  },
  {
    // The Ventura Breeze story of December 23, 2026, reprinted as it ran (text supplied by Luke,
    // 2026-12-26). Keep the story's paragraphs word for word. The intro, the credit line, the
    // benefit photos between the paragraphs and the closing links are ours. The button takes its label from AP, so it reads "Apply now" from
    // January 11 on. img is the front page photo: cards show its top, the text shows all of it.
    file: 'news-ventura-breeze-front-page.html', crumb: 'Ventura Breeze',
    title: 'Startup Ventura Makes the Front Page as Applications Open January 11',
    seoTitle: 'Startup Ventura on the Front Page of the Ventura Breeze',
    seoDesc: 'The Ventura Breeze covers Startup Ventura\'s free 12-week accelerator. Applications for the first cohort open January 11, 2027.',
    subhead: 'The Ventura Breeze features our free, 12-week accelerator for 5 to 10 early-stage companies',
    date: 'December 23, 2026', published: '2026-12-26T19:45:00-08:00', img: `${A}/${BREEZE_PHOTO}.jpg`,
    alt: BREEZE_ALT, imgTop: true, shareImg: 'og/ventura-breeze-front-page-2.jpg',
    excerpt: 'Startup Ventura is on the front page of the Ventura Breeze&rsquo;s December 23 to January 5 issue. Here is the story as it ran.',
    noHero: true, figure: breezeFigure, figureIsImg: true, bandPhoto: 'phoneUp',
    source: { name: 'Ventura Breeze', url: 'https://venturabreeze.com', headline: 'Startup Ventura Seeks Local Entrepreneurs', article: 'https://venturabreeze.com/startup-ventura-seeks-local-entrepreneurs/' },
    paras: [
      'Startup Ventura is on the front page of the Ventura Breeze&rsquo;s December 23 to January 5 issue. Here is the story as it ran.',
      '<p class="entry-credit">Originally published by the <a href="https://venturabreeze.com" target="_blank" rel="noopener">Ventura Breeze</a>, Vol. 20, No. 7, under the headline &ldquo;Startup Ventura Seeks Local Entrepreneurs.&rdquo; <a href="https://venturabreeze.com/startup-ventura-seeks-local-entrepreneurs/" target="_blank" rel="noopener">Read it on the Ventura Breeze website</a>.</p>',
      'Startup Ventura, a Ventura County nonprofit business accelerator, will open applications January 11, 2027, for its inaugural Spring 2027 cohort. The announcement was made at the organization&rsquo;s Annual Benefit on December 9, where more than 100 founders, mentors, sponsors and community leaders gathered at Transmission Brewing in Ventura.',
      entryPhoto('fullRoom'),
      'Ventura Mayor Doug Halter, Deputy Mayor Ryyn Schumacher and Councilmember Alex Mangone attended the event, one day after the City Council elected Halter and Schumacher to their new leadership roles.',
      entryPhoto('whiteShirtMic', `Mayor Doug Halter at the ${NIGHT}`),
      'The 12-week accelerator is free for accepted participants, with no tuition, fees or equity required. Designed with input from national accelerator organizations such as Plug and Play, the program is supported by donors, community partners and the City of Ventura.',
      'The hybrid program will meet in person one day a week in Ventura County, with remaining sessions held remotely. Between five and 10 companies will be selected. Participants will receive mentorship from experienced business operators, introductions to potential investors, weekly Lunch &amp; Learn sessions and an opportunity to present their businesses at a Demo Day before invited investors, partners and community members.',
      'Early-stage entrepreneurs based in or building businesses in Ventura County are eligible, from those with an initial idea to companies already generating revenue. Startup Ventura expects the first cohort to include businesses in industries with an established presence in the county, including biotechnology, defense, artificial intelligence and software.',
      '&ldquo;Ventura County raises incredible talent, and for too long the best of it has had to leave to build something big,&rdquo; said Luke Erickson, founder and executive director of Startup Ventura. &ldquo;Seeing more than 100 people, including our new mayor and city leaders, show up for these founders tells me this community is ready. On January 11, we start finding the companies that will stay and grow here.&rdquo;',
      entryPhoto('lukeMic', `Luke Erickson at the ${NIGHT}`),
      'Applications open January 11 and close in late February 2027. Founders can join the first-access list to receive the application link at <a href="accelerator.html">startupventura.com/accelerator.html</a>. Mentor applications are also being accepted.',
      'Nu-Line Partners Inc. was the title sponsor of the Annual Benefit. Additional sponsors included Plug and Play, gener8tor, Ventura County Credit Union, Paylocity, Marsh Agency and VensureHR. Ticket sales and sponsorships help fund the inaugural accelerator cohort.',
      'For more information, visit <a href="index.html">startupventura.com</a>.',
      `<div class="entry-strip">${eventStrip(['stringLightLaugh', 'tableTalk', 'smilingCrowd'], NIGHT.replace('. Photo', '. Photos'))}</div>`,
      '<p class="entry-more"><a href="news-annual-benefit-2026-recap.html">See more photos from the night</a></p>',
      '<h2>About Startup Ventura</h2>',
      'Startup Ventura is a 501(c)(3) nonprofit based in Ventura that helps entrepreneurs launch and grow companies in Ventura County. Its free, no-equity accelerator provides local founders with mentorship, connections to capital and business resources.',
    ],
    extra: `<div class="entry-actions"><a class="btn btn--primary" href="accelerator.html" data-cta="apply" data-cta-location="news-ventura-breeze">${AP.btn}</a><a class="entry-actions__link" href="mentor.html" data-cta="mentor" data-cta-location="news-ventura-breeze">Become a mentor &rarr;</a></div>`,
  },
  {
    file: 'news-annual-benefit-2026-recap.html', crumb: 'Annual Benefit',
    title: 'The 2026 Annual Benefit, in Photos',
    date: 'December 11, 2026', published: '2026-12-11T09:00:00-08:00', img: `${A}/img/news/benefit-2026-recap.jpg`,
    alt: EVENT_PHOTOS.wide[1],
    excerpt: 'Founders, mentors and sponsors gathered on the Transmission Brewing rooftop on December 9 for the Startup Ventura Annual Benefit. Here are photos and a short video from the night.',
    paras: [
      `Startup Ventura held its Annual Benefit on Wednesday, December 9, 2026, on the rooftop at Transmission Brewing in ${BENEFIT.city}. Founders, mentors, sponsors and board members spent the evening together, and speakers took the microphone through the night.`,
      '<iframe class="embed-video" src="https://www.youtube-nocookie.com/embed/RGrrrQZvBgk" title="Startup Ventura Annual Benefit 2026 video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>',
      '<a href="https://www.nu-linepartnersinc.com/" target="_blank" rel="noopener">Nu-Line Partners Inc.</a> sponsored the night at the Gold level. <a href="https://www.vccuonline.net/" target="_blank" rel="noopener">Ventura County Credit Union</a>, <a href="https://www.paylocity.com/" target="_blank" rel="noopener">Paylocity</a>, <a href="https://www.marshmma.com/" target="_blank" rel="noopener">Marsh Agency</a> and <a href="https://www.vensure.com/" target="_blank" rel="noopener">VensureHR</a> sponsored it as well. Tickets and sponsorships fund the inaugural Spring 2027 cohort.',
      `Mentor applications are open: <a href="${MENTOR_SIGNUP}">apply to mentor</a>. ${AP.founderFaq}`,
      'If you could not be there, you can still back the first cohort. <a href="give.html">Give to Startup Ventura</a>.',
    ],
    extra: `<div class="entry-gallery entry-gallery--wide">${RECAP_GALLERY.map((k) => eventImg(k, { sizes: '(max-width:700px) 46vw, 240px' })).join('')}</div>`, bandPhoto: 'phoneUp',
  },
  {
    // benefit: true keeps this invitation, now past, off the home page (the hero's News slide and
    // the news cards). It stays on /news and in the feed.
    file: 'news-annual-benefit-2026.html', crumb: 'Annual Benefit', benefit: true,
    title: 'Past Event: The 2026 Startup Ventura Annual Benefit',
    date: 'November 13, 2026', published: '2026-11-13T01:00:00-08:00', img: `${A}/img/news/annual-benefit.jpg`,
    alt: BENEFIT.alt,
    excerpt: 'This event has passed. The Annual Benefit took place on Wednesday, December 9, on the Transmission Brewing rooftop in Ventura. This was the invitation.',
    paras: [
      '<em>Update: the benefit took place on December 9 and ticket sales have closed. Thank you to everyone who came. <a href="benefit.html">See the sponsors who backed the night</a>.</em>',
      'Rooftop. Founders. Executives. Big news.',
      `Startup Ventura will host its Annual Benefit on Wednesday, December 9, 2026, from 6 to 9 PM on the rooftop at Transmission Brewing, ${BENEFIT.street} in ${BENEFIT.city}. Founders, executives, mentors and partners from across Ventura County are invited.`,
      'This is the night we share what comes next. Mentor applications open for anyone who wants to help coach the founders in our first cohort. We will announce new partnerships and introduce the organizations building with us. We will also share what the inaugural Spring 2027 cohort looks like and what happens after it.',
      'Every ticket includes food and an open bar, with the bar open to guests 21 and over. Bring your team. Bring a founder.',
      'Companies that want to put their name on the rooftop can sponsor the night at the Diamond, Gold or Silver level. Every level includes recognition at the event and your logo on startupventura.com for a year.',
      `Questions go to <a href="mailto:${BENEFIT.email}">${BENEFIT.email}</a> or ${BENEFIT.phone}.`,
    ],
  },
  {
    file: 'news-conejo-valley-visionaries.html', crumb: 'Conejo Valley Visionaries',
    title: 'How to Raise Money for Your Business: Luke Erickson on Conejo Valley Visionaries',
    date: 'October 15, 2026', img: `${A}/img/news/visionary-podcast.jpg`,
    alt: 'Luke Erickson on the Conejo Valley Visionaries podcast, Visionary Playbook series',
    excerpt: 'Luke Erickson joined host Cristina Dennstedt on Conejo Valley Visionaries for a conversation on when to raise money, what investors look for, and building with a co-founder.',
    paras: [
      'Founder and Executive Director Luke Erickson is the guest on the latest <a href="https://www.youtube.com/watch?v=du8KrOPdTkY" target="_blank" rel="noopener">Conejo Valley Visionaries</a> episode, the second installment of the show&rsquo;s Visionary Playbook series: business advice from people who have done it. The episode, &ldquo;How to Raise Money for Your Business (What Investors Really Want),&rdquo; was released October 15 and is hosted and produced by Cristina Dennstedt.',
      'The conversation is a founder&rsquo;s field guide to capital. Luke walks through when to raise money at all, including why the best time to approach investors is often when you do not need their money, how the stages of funding differ from friends and family to angel investors to venture capital, what investors look for in an early-stage founder, how to prepare for a pitch, and how to decide whether outside investment is even the right move for your business.',
      'Luke, who went from preparing for medical school to founding and exiting his own company, also explains why he would not build another company alone, what he looks for in a co-founder, and a public speaking trick for investor pitches. The episode closes with what is ahead for Startup Ventura, including the accelerator, and why entrepreneurs should not have to leave Ventura County to build a successful company.',
      '<iframe class="embed-video" src="https://www.youtube-nocookie.com/embed/du8KrOPdTkY" title="How to Raise Money for Your Business (What Investors Really Want) | Conejo Valley Visionaries" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>',
      'Watch the full episode above or <a href="https://www.youtube.com/watch?v=du8KrOPdTkY" target="_blank" rel="noopener">on YouTube</a>, and follow <a href="https://www.youtube.com/@VisionaryPodcasts" target="_blank" rel="noopener">Conejo Valley Visionaries</a> for conversations with the entrepreneurs, creatives, and community leaders shaping Thousand Oaks, Westlake Village, Agoura Hills, and Newbury Park. Our thanks to Cristina Dennstedt for the invitation. If the episode has you thinking about your own company, <a href="apply.html">get first access to the accelerator</a>.',
    ],
  },
  {
    file: 'news-boys-girls-club.html', crumb: 'Boys &amp; Girls Club',
    title: 'Startup Ventura Teaches Entrepreneurship at the Boys &amp; Girls Club of Greater Ventura',
    date: 'October 9, 2026', img: `${A}/img/news/bgclub.jpg`,
    alt: 'Luke Erickson with students after an entrepreneurship class at the Boys and Girls Club of Greater Ventura.',
    excerpt: 'Luke Erickson brought a hands-on hour of entrepreneurship to the Boys &amp; Girls Club of Greater Ventura, where every student left with a problem, a solution, and a business name of their own.',
    paras: [
      'This week, founder and Executive Director <a href="https://lukeerickson.com" target="_blank" rel="noopener">Luke Erickson</a> taught a one-hour entrepreneurship class at the <a href="https://bgclubventura.org/" target="_blank" rel="noopener">Boys &amp; Girls Club of Greater Ventura</a>.',
      'The hour ran in two parts. First, Luke told his own story: starting a company, the setbacks, and the decision to build in Ventura County. Then the students became the founders. Each one picked a real problem they had noticed, designed a solution for it, and named the business they would build around it.',
      'The ideas came fast. Entrepreneurship is a way of looking at problems, and students can learn it here, young.',
      'The founders who will lead Ventura County&rsquo;s companies in 2040 are sitting in classrooms and club rooms now. Our thanks to the Boys &amp; Girls Club of Greater Ventura team for the invitation and for the work they do every day.',
      'Want Startup Ventura in front of your students or your organization? <a href="contact.html">Reach out</a>. And if you want to put your own experience in front of the next generation of founders, <a href="mentor.html">raise your hand as a mentor</a>.',
    ],
  },
  {
    file: 'news-pacific-coast-business-times.html', crumb: 'Business Times',
    title: 'Pacific Coast Business Times: Ventura Pushes the Accelerator Pedal',
    date: 'October 5, 2026', img: `${A}/img/news/pcbt.jpg`,
    alt: 'Pacific Coast Business Times logo',
    excerpt: 'The Pacific Coast Business Times profiled Startup Ventura, from the Trade Desk lineage to the Plug and Play partnership behind the inaugural cohort.',
    paras: [
      'The Pacific Coast Business Times, the business journal of record for the Central Coast, has profiled Startup Ventura. Reporter Jorge Mercado&rsquo;s October 2 feature, <a href="https://www.pacbiztimes.com/2026/10/02/ventura-pushes-the-accelerator-pedal/" target="_blank" rel="noopener">&ldquo;Ventura pushes the accelerator pedal,&rdquo;</a> tells the story of the accelerator from its founding to the inaugural cohort now taking shape.',
      'The piece traces the arc readers of this site will recognize: founder and Executive Director Luke Erickson arrived in Ventura in 2022, built and exited his own company, and founded Startup Ventura in 2025 to give local founders the options they would otherwise leave to find. &ldquo;I thought this was going to be my 10-year passion project for the county, but we had some very serious business professionals join our board and they said, &lsquo;We want to do this now,&rsquo;&rdquo; Erickson told the Business Times.',
      'It also puts our partnership with Plug and Play on the record: Plug and Play&rsquo;s first formal accelerator program in Ventura County and the launch point for its expanded Southern California focus. The inaugural cohort will be selected from the industries where Ventura County already has a foothold: biotech, defense, and AI and software companies.',
      'Board member Sean Herwaldt, who helped build Starlink at SpaceX before joining Curri here in Ventura, put the mission in personal terms: &ldquo;I just had my firstborn son in February and when he gets to be of age to start his career, I want him to have the choice to be able to start that career in Ventura.&rdquo;',
      'The article also reports where the campaign stands and what it will take to run the first cohort. <a href="give.html">Every gift</a> goes toward that.',
      '<a href="https://www.pacbiztimes.com/2026/10/02/ventura-pushes-the-accelerator-pedal/" target="_blank" rel="noopener">Read the full story at the Pacific Coast Business Times</a>. Our thanks to Jorge Mercado and the Business Times for taking Ventura County&rsquo;s founders seriously.',
    ],
  },
  {
    file: 'news-vccu-grant.html', crumb: 'VCCU Grant',
    title: 'The Foundation of VCCU Awards Startup Ventura a $10,000 Grant',
    date: 'October 1, 2026', img: `${A}/img/news/vccu-check.jpg`,
    alt: 'Luke Erickson accepts a $10,000 check from The Foundation of VCCU team at Ventura County Credit Union.',
    excerpt: 'The Foundation of VCCU has awarded Startup Ventura a $10,000 community grant. VCCU is also a supporting partner and an Annual Benefit sponsor.',
    paras: [
      'Startup Ventura has been awarded a $10,000 grant by The Foundation of Ventura County Credit Union, the credit union&rsquo;s philanthropic arm, through its annual community grant program.',
      'The credit union has backed Startup Ventura from the start as a supporting partner and an Annual Benefit sponsor, and its foundation granted $80,000 to 11 local nonprofits in 2025 (VCCU 2025 Annual Report). This grant deepens a relationship we are proud of, with a local financial institution that puts its money where its members live.',
      'The grant pays for free accelerator programming and the founder workshop series. Our accelerator takes no tuition and no equity, and grants like this keep it free for founders.',
      'To the board and team at VCCU and The Foundation of VCCU: thank you for betting on Ventura County founders. To everyone else who wants to see what this community can build, <a href="give.html">join them</a>.',
    ],
  },
  {
    file: 'news-nsf-ate.html', crumb: 'NSF ATE Application',
    title: 'VCCCD and Startup Ventura Apply for an NSF Grant of Up to $3 Million',
    date: 'October 1, 2026', img: `${A}/img/news/nsf-ate-grid.jpg`,
    alt: 'Logos of Startup Ventura, the Ventura County Community College District, gener8tor, and the National Science Foundation',
    excerpt: 'The Ventura County Community College District and Startup Ventura have applied for a National Science Foundation grant of up to $3 million to train technicians and build entrepreneurial skills on real industry problems.',
    paras: [
      'The Ventura County Community College District, Startup Ventura, and gener8tor have submitted an application for a grant of up to $3 million from the National Science Foundation&rsquo;s <a href="https://www.nsf.gov/funding/opportunities/ate-advanced-technological-education/nsf24-584/solicitation" target="_blank" rel="noopener">Advanced Technological Education (ATE) program</a> to build technical education in Ventura County where students learn by working on problems from employers in the county.',
      'ATE is the NSF program dedicated to educating the technicians who power the country&rsquo;s high-technology industries, and it is built around community colleges, which train most of America&rsquo;s science and engineering technicians. The application targets the program&rsquo;s largest project track, Consortia for Innovations in Technician Education, which awards between $1.2 million and $3 million over three to four years to a handful of projects nationwide. Two-year college faculty lead every ATE project, which puts VCCCD and its colleges, Moorpark, Oxnard, and Ventura College, at the center of this one.',
      'Startup Ventura&rsquo;s job in the partnership is the employer side of the equation. We will build and maintain relationships with employers across the county and source the problem statements that students work on: current challenges from companies in the county. Students iterate on those problems the way founders iterate on a product, learning the technology and the craft of solving an actual customer&rsquo;s pain.',
      'Students build entrepreneurial skills by defining a problem, testing solutions, and presenting to the employer who owns it. The ATE program supports entrepreneurial skills development. The county gains a pipeline of skilled technicians for the industries that need them most, including the defense sector anchored by Ventura County&rsquo;s naval installations and the contractors around them.',
      'This is the second major workforce application Startup Ventura and VCCCD have partnered on this year, following the <a href="news-accelerator-14-application.html">Quantum and Fusion Skills Accelerator proposal</a> to the California Workforce Development Board. Our partner on both applications is gener8tor.',
      'Awards have not yet been announced, and we will share the outcome when NSF completes its review.',
    ],
  },
  {
    file: 'news-our-ventura-tv.html', crumb: 'Our Ventura TV',
    title: 'Luke Erickson Talks Startup Ventura on Channel 6&rsquo;s Our Ventura TV',
    date: 'October 1, 2026', img: `${A}/img/news/our-ventura-tv.jpg`,
    alt: 'Luke Erickson on the Our Ventura TV set with host George Alger',
    excerpt: 'Founder and Executive Director Luke Erickson joined host George Alger on Our Ventura TV for a conversation about connecting early-stage founders with mentors and funding.',
    paras: [
      'Founder and Executive Director Luke Erickson joined host George Alger on Our Ventura TV, the community program broadcast on Ventura&rsquo;s Channel 6, for a segment titled <a href="https://ourventura.com/startup-ventura-connecting-early-stage-founders-with-mentors-and-funding/" target="_blank" rel="noopener">&ldquo;Startup Ventura: Connecting Early-Stage Founders with Mentors and Funding,&rdquo;</a> published September 30.',
      'The conversation covers the whole arc of what Startup Ventura is building: a thriving technology ecosystem that attracts, launches, and scales innovative companies in Ventura County, and why that work matters in a region where the cost of living keeps pushing young people away. Luke walks through the accelerator and its partnership with Plug and Play, how founders should think about fundraising, and the qualities that separate the founders who make it.',
      '<iframe class="embed-video" src="https://www.youtube-nocookie.com/embed/4oNIn2sBPoI" title="Startup Ventura: Connecting Early-Stage Founders with Mentors and Funding" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>',
      'Watch the full segment above, <a href="https://www.youtube.com/watch?v=4oNIn2sBPoI" target="_blank" rel="noopener">on YouTube</a>, or at <a href="https://ourventura.com/startup-ventura-connecting-early-stage-founders-with-mentors-and-funding/" target="_blank" rel="noopener">ourventura.com</a>. Our thanks to George Alger and the Channel 6 team for spotlighting the founders of Ventura County.',
    ],
  },
  {
    file: 'news-the-hustle.html', crumb: 'The Hustle Podcast',
    title: 'Luke Erickson on The Hustle: Can Ventura Become California&rsquo;s Next Startup Hub?',
    date: 'September 25, 2026', img: `${A}/img/news/the-hustle.jpg`,
    alt: 'The Hustle podcast, episode one, featuring Luke Erickson of Startup Ventura',
    excerpt: 'Founder and Executive Director Luke Erickson joined VC Locals Only for the debut episode of The Hustle, asking whether Ventura can become California&rsquo;s next startup hub.',
    paras: [
      'Founder and Executive Director Luke Erickson is the guest on the debut episode of The Hustle, the new podcast from <a href="https://www.youtube.com/watch?v=EVHIP8QqFnc" target="_blank" rel="noopener">VC Locals Only</a>, released September 25 and titled &ldquo;Can Ventura become California&rsquo;s next startup hub?&rdquo;',
      'It is the question Startup Ventura was founded to answer. Ventura County raises and educates talented, ambitious people, then watches too many of them leave for Los Angeles or the Bay Area to build. A free accelerator, a founder workshop series, and a community of operators exist to change that, and the inaugural Spring 2027 cohort is where it becomes real.',
      '<iframe class="embed-video" src="https://www.youtube-nocookie.com/embed/EVHIP8QqFnc" title="Can Ventura become California&rsquo;s next startup hub? | The Hustle Ep 1" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>',
      'Watch the full conversation above or <a href="https://www.youtube.com/watch?v=EVHIP8QqFnc" target="_blank" rel="noopener">on YouTube</a>, and follow VC Locals Only for more stories from the people building Ventura County&rsquo;s startup ecosystem. Our thanks to the show for making Startup Ventura part of episode one.',
    ],
  },
    {
    file: 'news-sean-herwaldt-board.html', crumb: 'New Board Member',
    title: 'Senior SpaceX Alum Sean Herwaldt Joins Startup Ventura Board of Directors',
    date: 'September 1, 2026', img: `${A}/img/team/sean-herwaldt.jpg`, alt: 'Sean Herwaldt',
    excerpt: 'Sean Herwaldt, a former SpaceX supply chain leader and now a Director at Curri in Ventura, has joined the Startup Ventura Board of Directors.',
    paras: [
      'Startup Ventura is honored to welcome Sean Herwaldt to our Board of Directors.',
      'Sean joins the board as a former SpaceX operator. He spent more than five years there, rising to Global Supply Manager and playing a pivotal role in some of SpaceX&rsquo;s most ambitious programs, including Falcon Heavy and Starlink, which he helped scale from zero to more than one million terminals worldwide. This past June, the company made history by completing the largest IPO ever, raising $75 billion and vaulting past a $2 trillion market value in its first day of trading. Behind milestones like these stand years of operational discipline: keeping a rocket company supplied means solving hard problems under constant pressure and building the planning systems and supplier relationships that let ambitious teams actually ship. That is exactly the kind of operating experience early founders need in their corner.',
      'His path reflects the kind of hands-on background our board is built on. Before SpaceX, Sean worked in supply chain and operations for major manufacturers including Owens Corning and Caterpillar, learning how real things get built and moved at scale. As head of operations at NOVOS, he led new product development and customer experience and scaled distribution from a single channel to global omnichannel. Today he leads delivery operations as a Director at Curri, the last-mile logistics company headquartered right here in Ventura. He has built global operations on the largest and the smallest of budgets, and he knows what it takes to build something and see it through, from the ground floor up.',
      '&ldquo;I attribute the success I have had in my career to the numerous mentors I have had along the way,&rdquo; Herwaldt said. &ldquo;I am beyond excited for the opportunity to pay that back here in my backyard and contribute to the builders in our community.&rdquo;',
      'What Sean brings to Startup Ventura is more than a resume. He feels strongly about building a strong entrepreneurial ecosystem in Ventura, so founders with big ideas can build them at home instead of leaving to do it somewhere else. That belief is the entire reason we exist.',
      'We could not be more excited to have him help guide what comes next. Welcome, Sean.',
    ],
  },
  {
    file: 'news-launch-press.html', crumb: 'National Press',
    title: 'Startup Ventura Featured in Yahoo Finance, Business Insider, and AP',
    date: 'August 31, 2026', img: `${A}/img/news/launch-press.jpg`,
    alt: 'Yahoo Finance, Business Insider, and Associated Press logos',
    excerpt: 'Startup Ventura&rsquo;s launch announcement is running nationally on Yahoo Finance, Business Insider, and the Associated Press wire, telling the story of a new home for technology founders in Ventura County.',
    paras: [
      'Startup Ventura is national news. The feature, <a href="https://finance.yahoo.com/small-business/articles/luke-erickson-launches-startup-ventura-150200274.html" target="_blank" rel="noopener">&ldquo;Luke Erickson Launches Startup Ventura to Build a New Home for Technology Founders in Ventura County,&rdquo;</a> published August 31 and is running on Yahoo Finance, Business Insider, and the Associated Press wire, putting the case for this county in front of a national audience.',
      'The piece tells the story we have been building toward: a 501(c)(3) nonprofit accelerator founded on the belief that entrepreneurs should not have to leave Ventura County for Los Angeles or Silicon Valley to find the resources to build a high-growth company. It covers the founding investment from the City of Ventura, the partnership with the Ventura County Community College District, and Candid&rsquo;s Platinum Seal of Transparency.',
      'It also introduces the board to a wider audience: operators representing more than $4.5 billion in combined exit value, including Brent Stig-Kraus, who held leadership roles at Lynda.com, MINDBODY, and SevenRooms through their acquisitions, and Brian Gonzalez, Y Combinator-backed co-founder and CTO of Curri, the logistics technology company headquartered in downtown Ventura.',
      'The framing matters as much as the facts. The article places Startup Ventura against the backdrop of a county that has watched jobs and talent drift toward bigger tech hubs for a decade, and argues the moment is right to reverse it: modern tools have made it possible to build a serious company from anywhere, and founders should get to choose home. As Luke puts it in the piece, &ldquo;You can build a serious company and a good life in the same place.&rdquo;',
      '<a href="https://finance.yahoo.com/small-business/articles/luke-erickson-launches-startup-ventura-150200274.html" target="_blank" rel="noopener">Read the full feature on Yahoo Finance</a>. To be part of what it describes, explore <a href="program.html">the program</a>, <a href="give.html">support the mission</a>, or <a href="contact.html">reach out</a>.',
    ],
  },
  {
    file: 'news-accelerator-14-application.html', crumb: 'Accelerator 14 Application',
    title: 'Startup Ventura Applies for State Grant to Build Quantum and Fusion Career Pathways',
    date: 'August 29, 2026', img: `${A}/img/news/accelerator-14.jpg`,
    alt: 'Logos of the partners behind the Quantum and Fusion Skills Accelerator application: Workforce Development Board of Ventura County, City of Ventura, Ventura County Community College District, Moorpark College, Oxnard College, Ventura College, CSU Channel Islands, Ventura Unified, Oak Park Unified, and Curri.',
    excerpt: 'Startup Ventura has submitted an application to the California Workforce Development Board&rsquo;s Accelerator 14 program to design quantum and fusion career pathways with schools, colleges, and industry across Ventura County. Update: the application was not funded.',
    paras: [
      '<em>Update, December 2026: the state did not select this application for funding. The post below is as published in August.</em>',
      'Startup Ventura has submitted an application to the California Workforce Development Board&rsquo;s <a href="https://cwdb.ca.gov/cwdb-home/grant-information/accelerator-14/" target="_blank" rel="noopener">Workforce Accelerator Fund 14</a> (Accelerator 14) program. The proposal, the Quantum and Fusion Skills Accelerator, is a planning and development project to build career pathways that prepare Ventura County students and workers for jobs in quantum computing and fusion energy.',
      'California has made up to $3 million available through Accelerator 14 to fund partnerships that develop scalable, replicable career pathway programs in the quantum and fusion sectors, two technologies the state has identified as engines of its next generation of high-wage jobs. Funded projects run from January 2027 through March 2029.',
      'Our proposal brings local industry to the same table as educators at every level. Working alongside gener8tor&rsquo;s Skills Accelerator team, the partnership would research and design curriculum for quantum and fusion occupations, develop industry-recognized credentials with employers, and map a pathway that carries a student from a Ventura County high school classroom through community college and university coursework and into a career, without leaving the region. The planning period also includes piloting and testing the program and building a sustainability plan so the work continues beyond the grant.',
      'The coalition behind the application reflects how seriously this region takes the opportunity: the Workforce Development Board of Ventura County, the Ventura County Community College District and its three colleges, Moorpark College, Oxnard College, and Ventura College, CSU Channel Islands, Ventura Unified School District, Oak Park Unified School District, and Curri, the Ventura-headquartered logistics technology company.',
      'Emerging industries do not wait for regions to get ready. Quantum computing and fusion energy will need technicians, engineers, and operators within the decade, and the communities that train that workforce first will be the communities where those industries put down roots. This application is a bet that Ventura County can be one of them.',
      'The state has since completed its review, and this application was not funded. The partnerships formed through this application are exactly the coalition Startup Ventura was built to convene, and this is only the first project we intend to pursue together.',
    ],
  },
  {
    file: 'news-joe-knows-ventura.html', crumb: 'Joe Knows Ventura',
    title: 'A Vision Everyone Can Get Behind: Luke Erickson on Joe Knows Ventura',
    date: 'August 7, 2026', img: `${A}/img/news/joe-knows-ventura.jpg`, portrait: true,
    alt: 'Podcast out now with Luke Erickson, on Joe Knows Ventura',
    excerpt: 'Founder and Executive Director Luke Erickson joined the Joe Knows Ventura podcast to ask a big question: is Ventura becoming the next Silicon Valley, and what would it take to get there?',
    paras: [
      'Startup Ventura founder and Executive Director Luke Erickson recently sat down with Joe Knows Ventura, the podcast that spotlights the people shaping our city, for a 23-minute conversation titled <a href="https://open.spotify.com/episode/2ukvJkEWd2yvsWrbD0j6oQ" target="_blank" rel="noopener">&ldquo;Is Ventura Becoming The Next Silicon Valley?&rdquo;</a>',
      '<iframe class="embed-video" style="border-radius:12px" src="https://open.spotify.com/embed/episode/2ukvJkEWd2yvsWrbD0j6oQ/video?utm_source=generator&theme=0" title="Joe Knows Ventura: Is Ventura Becoming The Next Silicon Valley?" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>',
      'The heart of the conversation is an argument Luke has been making since the day Startup Ventura was founded: keeping high-paying tech jobs in Ventura is not just good for the people who hold them. It benefits everyone. Business owners gain customers, families gain the option to build a life here without a brutal commute, and the local economy keeps the spending, the energy, and the tax base that leave town every time a talented founder does.',
      'The story is familiar to anyone who has watched a friend pack for San Francisco or Los Angeles. Ventura County raises ambitious, talented people, educates them at strong local universities, and then loses them, because there has been nowhere here to build a high-growth company. Startup Ventura exists to change that.',
      'The plan is already in motion: a free founder <a href="workshops.html">workshop series</a> launching soon, followed by a 12-week accelerator cohort launching Spring 2027 with mentorship from experienced operators, capital connections, and a Demo Day in front of invited investors. All of it free for founders. No tuition, no equity.',
      'And what makes it a vision everyone can get behind is who is already behind it. The City of Ventura backs it through its Economic Development department. The board includes operators behind companies like Curri and SevenRooms. The community showed up 75 strong at our first Annual Benefit. Cities win jobs, colleges win pathways for their graduates, employers win a deeper talent pool, and founders win a reason to stay.',
      '&ldquo;After I exited my first business, I made a conscious decision that I was going to have an outsized impact on this city and county, and turn it into a place that ambitious, innovative people want to call home,&rdquo; Erickson said. &ldquo;That is the whole reason Startup Ventura exists. We are just getting started.&rdquo;',
      '<a href="https://open.spotify.com/episode/2ukvJkEWd2yvsWrbD0j6oQ" target="_blank" rel="noopener">Listen to the full episode on Spotify</a>, and follow Joe Knows Ventura for more of the people building this city. Our thanks to Joe for having us, and for telling Ventura&rsquo;s stories.',
    ],
  },
  {
    // Custom single page generated separately (full SEO head + Person schema).
    file: 'luke-erickson-executive-director.html', crumb: 'Executive Director', custom: true,
    title: 'Luke Erickson Steps Into the Role of Executive Director at Startup Ventura',
    date: 'July 1, 2026', img: `${A}/img/news/luke-erickson-portrait.jpg`,
    alt: 'Luke Erickson, Founder and Executive Director of Startup Ventura.',
    excerpt: 'Luke Erickson, founder of Startup Ventura, steps into the role of Executive Director, leading the Ventura County accelerator he built to keep local talent home.',
  },
  {
    file: 'news-candid-platinum-seal.html', crumb: 'Platinum Seal',
    title: 'Startup Ventura Earns Candid\'s Platinum Seal of Transparency',
    date: 'June 24, 2026', img: `${A}/img/news/candid-platinum-seal.jpg?v=2`, alt: 'Startup Ventura earns the Candid 2026 Platinum Seal of Transparency',
    excerpt: 'Startup Ventura has earned the 2026 Platinum Seal of Transparency, the highest level Candid awards, giving donors and funders a complete, verified view of how we operate.',
    paras: [
      '<strong>Fewer than 1% of U.S. nonprofits hold Candid&rsquo;s Platinum Seal of Transparency. Startup Ventura is now one of them.</strong>',
      'We earned the 2026 Platinum Seal from Candid, the organization formed by the merger of GuideStar and Foundation Center, whose database funders, foundations, and donors across the country use to research nonprofits. Platinum is the highest of four levels. Earning it means we have published our financials, our governance and board, our mission and programs, and the specific goals and impact metrics we hold ourselves to.',
      'For a young organization asking the community to invest in its first cohort of founders, this matters. We are asking people and institutions to put real money behind local entrepreneurs. They deserve complete visibility into how that money is managed and what it produces. The Platinum Seal is independent, third-party proof that we operate that way.',
      'It also pairs with our 501(c)(3) status to give funders confidence at a glance. Many foundations and corporate and institutional funders now look for a Candid Seal, often at the Gold or Platinum level, before they give. We are starting at the top.',
      'Transparency is how we intend to run this organization, starting now. You can see <a href="https://app.candid.org/profile/16385291/startup-ventura/?pkId=266ecad1-f625-40ab-acfb-c736d5b97833&amp;isActive=true" target="_blank" rel="noopener">our full profile on Candid</a>.',
    ],
  },
  {
    // ARCHIVED (2026-07-20, per Luke): removed with her board departure.
    archived: true,
    file: 'news-stephanie-board.html', crumb: 'New Board Member',
    title: 'Stephanie Caldwell Joins the Startup Ventura Board of Directors',
    date: 'February 28, 2026', img: `${A}/img/team/stephanie-caldwell.jpg`, alt: 'Stephanie Caldwell',
    excerpt: 'Stephanie Caldwell, a longtime champion of Ventura business and a leader at the Ventura Chamber of Commerce, has joined our Board of Directors.',
    paras: [
      'Startup Ventura is honored to welcome Stephanie Caldwell to our Board of Directors.',
      'Few people have spent more of their career advocating for Ventura business than Stephanie. As President and CEO at the Ventura Chamber of Commerce since 2015, she has built a reputation as a tireless champion for local employers, workforce development, and economic opportunity across the region. She also serves as a director for the California Chamber of Commerce, which gives her a statewide view of what helps businesses grow and what holds them back.',
      'Her path here reflects the kind of operating experience our board is built on. Before Ventura, Stephanie led contingent staffing operations in Silicon Valley supporting major technology companies, and served as Chief Operations Officer of the San Jose Silicon Valley Chamber of Commerce. Her career spans sales, operations, workforce management, public service, and industry associations. She knows how businesses actually get built and supported, from the ground floor up.',
      'What she brings to Startup Ventura is more than a resume. It is a genuine, long-running commitment to seeing Ventura County businesses thrive. That is the entire reason we exist, and Stephanie has been living it for years.',
      'We could not be more excited to have her help guide what comes next. Welcome, Stephanie.',
    ],
  },
  {
    file: 'news-annual-benefit.html', crumb: 'Annual Benefit',
    title: 'Startup Ventura Annual Benefit: A Night to Remember',
    date: 'November 17, 2025', img: `${A}/img/event/annual-benefit-venue.jpg`, alt: 'The Annual Benefit venue at dusk',
    excerpt: 'Founders, officials, and supporters braved the storm and helped raise $17,000 to fuel entrepreneurship in Ventura.',
    paras: [
      'On Friday, November 14th, we hosted our first-ever Startup Ventura Annual Benefit, bringing together an incredible cross-section of our community. Founders, Ventura Community College leadership, Chamber board members, city and county officials, and supporters all showed up despite the stormy weather to rally behind the future of entrepreneurship in Ventura.',
      'With signature cocktails crafted by the Ventura Chamber of Commerce, a full buffet from Santa Cruz Market, and keynote remarks from Startup Ventura leadership and local officials, the evening carried a sense of purpose and momentum. Most importantly, our community helped raise $17,000 to fuel Startup Ventura’s mission.',
      'We heard from Luke Erickson, Deputy Mayor Doug Halter, Brent Stig-Kraus, Brian Gonzalez, and John Will III, each helping spotlight the vision for an incubator launching in early 2026.',
      '<em>Update, October 2026: the program is an accelerator, and the inaugural cohort is scheduled for Spring 2027.</em>',
      'Conversations throughout the night centered on Ventura’s entrepreneurial potential, and the role local leaders will play in shaping a thriving startup ecosystem.',
      'A massive thank-you to our sponsors: Ventura Chamber of Commerce, Ventura County Credit Union, and Santa Cruz Market.',
      'And we are grateful to Doug and Randy for opening their beautiful space for the evening.',
    ],
    extra: `<div class="entry-gallery">${[1, 2, 3, 4, 5, 6].map(n => `<img src="${A}/img/event/benefit-0${n}-480.webp" width="480" height="${n === 2 ? 360 : 640}" alt="Startup Ventura Annual Benefit photo ${n}" loading="lazy" decoding="async">`).join('')}</div>`,
  },
  {
    file: 'news-city-investment.html', crumb: 'City of Ventura',
    title: 'The City of Ventura Backs Startup Ventura',
    date: 'November 1, 2025', img: `${A}/img/ventura-pier.jpg`, alt: 'Aerial view of downtown Ventura and the pier',
    excerpt: 'The City of Ventura’s Economic Development department has approved funding for Startup Ventura, backing local founders and the companies they will build here.',
    paras: [
      'The City of Ventura has approved funding for Startup Ventura through its Economic Development department, a significant vote of confidence in our mission and our model.',
      'This is what a real public-private partnership looks like. The city is not simply endorsing the idea of a stronger entrepreneurial economy. It is backing it. The funding directly supports our accelerator and the founders who come through it, and it is built to come home to local founders.',
      'The logic is straightforward. High-growth companies create jobs, payroll, and economic activity that ripple across the entire community. By investing early in the founders who build those companies, the City of Ventura is investing in its own future tax base, its own job market, and its own long-term resilience.',
      'We are grateful to the City of Ventura’s Economic Development team for their leadership and their belief in what Ventura County founders can build. This is a model we intend to grow.',
    ],
  },
  {
    file: 'news-board-gonzalez-kraus.html', crumb: 'New Board Members',
    title: 'Brian Gonzalez and Brent Stig-Kraus Join the Startup Ventura Board',
    date: 'July 10, 2025', img: `${A}/img/news/board-gonzalez-kraus.jpg`, alt: 'Brian Gonzalez and Brent Stig-Kraus',
    excerpt: 'Two proven operators, Curri co-founder Brian Gonzalez and SaaS revenue leader Brent Stig-Kraus, have joined the Startup Ventura Board of Directors.',
    paras: [
      'Startup Ventura is proud to welcome two accomplished operators to our Board of Directors: Brian Gonzalez and Brent Stig-Kraus.',
      'Brian Gonzalez is the co-founder and CTO of Curri, the nationwide delivery and logistics platform he launched in downtown Ventura. He has been building in startups since 2010, when he started his career at Dollar Shave Club, and Curri has since raised capital from leading investors including Y Combinator and Bessemer Venture Partners. Brian is proof of exactly what we are trying to make ordinary in Ventura County: a high-growth company, founded and headquartered right here.',
      'Brent Stig-Kraus brings two decades of experience scaling SaaS companies through hypergrowth and major exits. He most recently served as Chief Revenue Officer at SevenRooms, acquired by DoorDash in a $1.2 billion deal, and previously held leadership roles at MINDBODY and Lynda.com through their respective billion-dollar acquisitions. His expertise in go-to-market strategy and building high-performing teams is exactly the kind of guidance our founders need.',
      'Together, Brian and Brent strengthen a board built around people who have actually done the work: founded companies, scaled them, and created jobs. Their experience will directly shape how we prepare Ventura County founders to do the same. Welcome to the team.',
    ],
  },
  {
    file: 'news-501c3.html', crumb: '501(c)(3) Status',
    title: 'Startup Ventura Is Now a 501(c)(3) Nonprofit',
    date: 'May 14, 2025', img: `${A}/img/hero-960.webp`, alt: 'Ventura, California',
    excerpt: 'The IRS has granted Startup Ventura 501(c)(3) status, making every gift tax-deductible and laying the legal foundation for our work across Ventura County.',
    paras: [
      'Startup Ventura is officially a 501(c)(3) nonprofit. The IRS granted our tax-exempt status on May 14, 2025, a foundational step for everything we are building in Ventura County.',
      'Here is what that means in practical terms. Every gift to Startup Ventura is now tax-deductible to the extent allowed by law. We can pursue grants, accept foundation and corporate support, and operate with the governance and transparency that serious philanthropy requires. Our EIN is 39-2204612.',
      'What it means for the mission is bigger. Startup Ventura exists to help founders start and grow companies that stay in Ventura County. 501(c)(3) status turns that mission into an organization that people and institutions can invest in with confidence.',
      'This is the starting line, not the finish. With the legal foundation in place, our focus turns to the work itself: the partnerships, the funding, and the program that will put Ventura County founders in a position to succeed. Thank you to everyone who helped us get here. The best is ahead.',
    ],
  },
];

// Mentor wall cards: mentors.html and the homepage strip (first eight by Order,
// then name). Static grid, no carousel. No headshot -> initials on navy.
const initialsOf = (n) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const mentorCard = (m) => `<article class="mentor-card" data-role="${m.role.toLowerCase()}"><div class="mentor-card__media">${m.img ? `<img src="${A}/img/${m.img}" width="400" height="400" alt="${esc(m.name)}" loading="lazy" decoding="async">` : `<div class="mentor-card__initials" aria-hidden="true">${initialsOf(m.name)}</div>`}</div><h3 class="mentor-card__name">${m.link ? `<a href="${esc(m.link)}" target="_blank" rel="noopener">${esc(m.name)}</a>` : esc(m.name)}</h3>${m.credential ? `<p class="mentor-card__cred">${esc(m.credential)}</p>` : ''}<p class="mentor-card__tags"><span class="mentor-tag">${esc(m.role)}</span>${m.affiliation && m.affiliation !== 'Startup Ventura' ? `<span class="mentor-tag">${esc(m.affiliation)}</span>` : ''}</p></article>`;
const mentorStrip = () => `<section class="section"><div class="wrap">${headC('Who is in the room', 'Mentors, speakers and advisors.', 'Operators, founders and investors who mentor, speak and advise in the program.')}<div class="mentor-grid">${[...MENTORS].sort(byOrderThenName).slice(0, 8).map(mentorCard).join('')}</div><div class="btn-row" style="margin-top:32px"><a class="btn btn--outline" href="mentors.html">Meet the mentors</a><a class="btn btn--outline" href="about.html#board">Meet the board</a></div></div></section>`;

// Annual Benefit 2026 highlight reel (added 2026-12-11): thirteen photos from the night that
// play like a reel (main.js section 20 fades from one to the next, fills the bars along the
// top and runs the pause and arrow buttons), beside a Give button. It sits under the mission
// line on the home page and on /benefit. Without JavaScript the first photo shows by itself.
// Only the first photo loads with the page; the script fetches each next one just ahead of
// its turn. Photos: startup-ventura/assets/img/event/benefit-2026-NN.jpg, WebP sizes built by
// scripts/benefit-reel-images.mjs. To add a photo: add the file, run that script, add it to
// EVENT_PHOTOS (by pageHead) and put its key in the list below. The wide photo is left out: the
// recap's card on the home page uses it, and fullRoom shows the same room.
const BENEFIT_REEL = ['laughing', 'room', 'crowd', 'stringLightLaugh', 'speakerA', 'hug', 'fullRoom', 'lukeMic', 'bar', 'speakerB', 'tableTalk', 'listening', 'speakerC'].map((k) => EVENT_PHOTOS[k]);
// The benefit video (YouTube, 23 seconds, added 2026-12-11). The "Watch the video" button in the
// reel is a plain link to YouTube; with JavaScript, main.js section 20 plays it in the frame
// instead, from youtube-nocookie.com, and creates the player only on that press, so no page
// loads anything from YouTube until someone asks for the video. Change the id and length here.
const BENEFIT_VIDEO = { id: 'RGrrrQZvBgk', length: '0:23', title: 'Startup Ventura Annual Benefit 2026 video' };
const reelIcon = (d) => `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// loc: the page, for click tracking. sponsors: add the "See the sponsors" link to /benefit.
const benefitReel = (loc, { sponsors = true } = {}) => `<section class="section reel-band" aria-labelledby="reel-h">${HOLIDAY_DECOR ? seasonLights() : ''}<div class="wrap reel-band__grid">
  <div class="reel-band__media"><div class="reel" data-reel role="group" aria-roledescription="carousel" aria-label="Photos from the 2026 Annual Benefit">
    ${BENEFIT_REEL.map(([file, alt], i) => { const src = `${A}/img/event/${file}`; const set = `${src}-640.webp 640w, ${src}-1086.webp 1086w`; return `<figure class="reel__slide${i ? '' : ' is-active'}"><img ${i ? `data-src="${src}-1086.webp" data-srcset="${set}"` : `src="${src}-1086.webp" srcset="${set}"`} sizes="(max-width:900px) 92vw, 620px" width="1086" height="724" alt="${alt}" loading="lazy" decoding="async"></figure>`; }).join('')}
    <div class="reel__bars" aria-hidden="true">${BENEFIT_REEL.map((_, i) => `<span${i ? '' : ' class="is-on"'}><i></i></span>`).join('')}</div>
    <a class="reel__watch" href="https://youtu.be/${BENEFIT_VIDEO.id}" target="_blank" rel="noopener" data-reel-video="https://www.youtube-nocookie.com/embed/${BENEFIT_VIDEO.id}?autoplay=1&amp;rel=0&amp;playsinline=1" data-reel-video-title="${BENEFIT_VIDEO.title}" data-cta="benefit-video" data-cta-location="${loc}-reel">${reelIcon('<path d="M7 4.5l8 5.5-8 5.5z" fill="currentColor"/>')}<span>Watch the video</span><small>${BENEFIT_VIDEO.length}</small></a>
    <p class="reel__tag">Annual Benefit &middot; Dec 9, 2026</p>
    <div class="reel__controls" hidden><button class="reel__btn" type="button" aria-label="Pause the photos" data-reel-pause><span class="reel__pause">${reelIcon('<path d="M7 4.5v11M13 4.5v11"/>')}</span><span class="reel__play">${reelIcon('<path d="M7 4.5l8 5.5-8 5.5z" fill="currentColor"/>')}</span></button><button class="reel__btn" type="button" aria-label="Previous photo" data-reel-step="-1">${reelIcon('<path d="M12.5 4l-6 6 6 6"/>')}</button><button class="reel__btn" type="button" aria-label="Next photo" data-reel-step="1">${reelIcon('<path d="M7.5 4l6 6-6 6"/>')}</button></div>
    <p class="sr-only" role="status" data-reel-status></p>
    <div class="reel__video" hidden></div>
  </div><button class="reel-back" type="button" data-reel-back hidden>${reelIcon('<path d="M12.5 4l-6 6 6 6"/>')}<span>Back to the photos</span></button></div>
  <div class="reel-band__copy"><p class="eyebrow eyebrow--flag">Annual Benefit 2026</p><h2 class="reel-band__title" id="reel-h">The night on the rooftop.</h2><p class="reel-band__text">Founders, mentors and sponsors gathered at Transmission Brewing on December 9 to back the first cohort. The cohort starts in Spring 2027, and gifts fund it.</p><div class="reel-band__actions">${give(`${loc}-reel`, 'btn--lg')}${sponsors ? `<a class="btn btn--ghost btn--lg" href="benefit.html" data-cta="benefit-details" data-cta-location="${loc}-reel">See the sponsors</a>` : ''}</div><p class="reel-band__note">${BAND_NOTE_GIVE}</p></div>
</div></section>`;

// The explainer video (69 seconds, version 2, added 2026-12-14). The site hosts the file itself:
// a 720p copy, 9.9 MB, made from the 1080p master. Every link to it is a plain link to the file.
// With JavaScript, main.js section 21 plays it in a player over the page instead, and creates
// that player only on the press, so no page fetches any of the video until someone asks for it.
// Assets are cached for a year (netlify.toml), so a new cut needs a new file name here.
// scripts/encode-video.swift made the 720p copy (this Mac has no ffmpeg); the poster is the
// frame at 61.2 seconds, saved as WebP at 640 and 1280 wide in img/film/.
const FILM = { file: `${A}/video/startup-ventura-explainer-v2-720p.mp4`, poster: `${A}/img/film/explainer-poster`, tall: `${A}/video/startup-ventura-explainer-v2-vertical-720p.mp4`, length: '1:09', spoken: '1 minute 9 seconds', title: 'Startup Ventura explainer video' };
// The founder's twelve weeks (66 seconds, version 2, added 2026-12-14): week one to Demo Day from
// the founder's side. It plays on /apply, above the first-access form. Hosted and played the same
// way as FILM: a 720p copy (9.4 MB) from the 1080p master, made with scripts/encode-video.swift.
// The poster is the frame at 49 seconds. A new cut needs a new file name.
const FILM_FOUNDER = { file: `${A}/video/startup-ventura-founder-twelve-weeks-v2-720p.mp4`, poster: `${A}/img/film/founder-weeks-poster`, tall: `${A}/video/startup-ventura-founder-twelve-weeks-v2-vertical-720p.mp4`, length: '1:06', spoken: '1 minute 6 seconds', title: 'The founder&rsquo;s twelve weeks, a Startup Ventura video' };
// Three questions (68 seconds, version 2, added 2026-12-14): the three questions to ask a city about
// its startups (choose, deliver, count) and how Startup Ventura answers them. It plays on the page
// for cities and the County, where it took the place of FILM. Same hosting and player; a 9.7 MB
// 720p copy; the poster is the frame at 31 seconds. A new cut needs a new file name.
const FILM_CITY = { file: `${A}/video/startup-ventura-three-questions-v2-720p.mp4`, poster: `${A}/img/film/three-questions-poster`, tall: `${A}/video/startup-ventura-three-questions-v2-vertical-720p.mp4`, length: '1:08', spoken: '1 minute 8 seconds', title: 'Three questions to ask your city, a Startup Ventura video' };
// The mentor video (63 seconds, version 2, added 2026-12-14): a founder stuck on a problem a mentor
// solved years ago, and the ways a mentor helps. It plays on /mentor, under the Apply to mentor
// block. Same hosting and player; an 8.9 MB 720p copy; the poster is the frame at 8.8 seconds.
const FILM_MENTOR = { file: `${A}/video/startup-ventura-mentor-v2-720p.mp4`, poster: `${A}/img/film/mentor-poster`, tall: `${A}/video/startup-ventura-mentor-v2-vertical-720p.mp4`, length: '1:03', spoken: '1 minute 3 seconds', title: 'Mentoring founders, a Startup Ventura video' };
// The commuter video (70 seconds, version 2, added 2026-12-15): how many people leave the county for
// work, and why companies that grow here can change that. It plays on /why-ventura-county. Its
// figures are the Census Bureau's 2016 to 2020 commuting flows, published by California EDD. The
// posters are the frames at 4.4 seconds. A new cut needs a new file name.
const FILM_COMMUTER = { file: `${A}/video/startup-ventura-commuter-v2-720p.mp4`, poster: `${A}/img/film/commuter-poster`, tall: `${A}/video/startup-ventura-commuter-v2-vertical-720p.mp4`, length: '1:10', spoken: '1 minute 10 seconds', title: 'Where Ventura County goes to work, a Startup Ventura video' };
const filmPosterSet = (film) => `${film.poster}-640.webp 640w, ${film.poster}-1280.webp 1280w`;
// loc: the page and place, for click tracking (cta_click, cta_type explainer-video).
// film: which video (FILM unless one is passed). A film with a vertical cut (film.tall, a 720 by
// 1280 copy, with its poster at <poster>-tall-720.webp) names it in data-film-tall, and the player
// in main.js plays that one on a phone held upright. The link itself still points at the wide file.
const filmLink = (loc, film = FILM) => `href="${film.file}" data-film="${film.file}" data-film-poster="${film.poster}-1280.webp"${film.tall ? ` data-film-tall="${film.tall}" data-film-tall-poster="${film.poster}-tall-720.webp"` : ''} data-film-title="${film.title}" data-cta="explainer-video" data-cta-location="${loc}"`;
const filmPlay = '<span class="film-card__play"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.2l9 5.8-9 5.8z" fill="currentColor"/></svg></span>';
// The poster as a card with a play button.
const filmCard = (loc, film = FILM) => `<a class="film-card" ${filmLink(loc, film)} aria-label="Play the video, ${film.spoken}"><img src="${film.poster}-1280.webp" srcset="${filmPosterSet(film)}" sizes="(max-width:900px) 92vw, 600px" width="1280" height="720" alt="" loading="lazy" decoding="async">${filmPlay}<span class="film-card__len" aria-hidden="true">${film.length}</span></a>`;
const filmButton = (loc, cls = 'btn--blue', film = FILM) => `<a class="btn ${cls} btn--play" ${filmLink(loc, film)}>${reelIcon('<path d="M7 4.5l8 5.5-8 5.5z" fill="currentColor"/>')}<span>Watch the video</span><small>${film.length}</small></a>`;
// A navy band for inner pages: the card beside a heading and a few lines.
const filmBand = (loc, eyebrow, title, text, film = FILM) => `<section class="section film-band" aria-labelledby="film-h"><div class="wrap film-band__grid">
  <div class="film-band__media">${filmCard(`${loc}-film-card`, film)}</div>
  <div class="film-band__copy"><p class="eyebrow eyebrow--flag">${eyebrow}</p><h2 class="film-band__title" id="film-h">${title}</h2><p class="film-band__text">${text}</p><div class="film-band__actions">${filmButton(`${loc}-film`, 'btn--blue', film)}</div></div>
</div></section>`;

/* ---------------- pages ---------------- */

// HOME HERO: a carousel. Slides in order: the Annual Benefit while BENEFIT_LIVE,
// Founders (always there), the explainer video (FILM above), Mentors behind
// HERO_MENTOR_TAB (top of this file) and the latest news posts. Each slide is a background (.hero-bg: photo, scrim, shade)
// and a panel of copy; main.js section 19 slides both sideways together, runs the
// labelled tab list, the arrows and the pause button, and advances by itself.
// The first slide is the page as it loads: its photo is the eager, preloaded one
// and its heading is the page's H1. Later slides' photos are hidden <img> tags
// with data-src only, loaded by section 19 after the page and drawn on a canvas.
// Without JavaScript only the first slide shows and the controls stay hidden.
// Headings and lines on later slides are built from short unbroken pieces, each
// its own inline block with its space inside it. The words read and wrap as usual,
// but no single block of text on a later slide is big enough for the browser to
// take it, seconds after load, as the page's largest contentful paint.
const heroPieces = (pieces) => pieces.map((t, i) => `<span>${t}${i < pieces.length - 1 ? ' ' : ''}</span>`).join('');
const heroWords = (text) => heroPieces(text.split(' '));
const HERO_FOUNDERS_SET = `${A}/img/hero-960.webp 960w, ${A}/img/hero-1600.webp 1600w`;
const HERO_BENEFIT_SET = [640, 960, 1600, 2400].map((w) => `${BENEFIT.photo}-${w}.webp ${w}w`).join(', ');
const heroLazy = (key, src, set, extra = '') => `<img hidden data-hero-photo="${key}" data-src="${src}" data-srcset="${set}" sizes="100vw" alt="" decoding="async"${extra}>`;
// The three latest posts, passing over the Annual Benefit announcement: the event has a slide of its
// own until it is over, and after that an invitation is old news.
const heroNewsPosts = newsPosts.filter((p) => !p.archived && !p.benefit).slice(0, 3);
// News slide: the posts as a fan of cards (picture, date, title), each a link to its post.
const heroNewsFan = () => `<div class="hero-fan">${heroNewsPosts.map((p, i) => {
  const img = p.img.replace(/\.jpg(\?.*)?$/, '');
  return `<a class="hero-fan__card" href="${p.file}" data-cta="news-post" data-cta-location="home-hero-news-card-${i + 1}"><span class="hero-fan__pic${p.imgTop ? ' hero-fan__pic--top' : ''}">${heroLazy('news', `${img}-760.webp`, `${img}-360.webp 360w, ${img}-760.webp 760w`, ' data-hero-fit="card"')}</span><span class="hero-fan__date">${p.date}</span><span class="hero-fan__title">${p.title}</span></a>`;
}).join('')}</div>`;
// first: this slide is the one the page loads with.
const HERO_SLIDES = [
  ...(BENEFIT_LIVE ? [{ key: 'benefit', label: `${BENEFIT_DAY_SHORT} benefit`, until: BENEFIT_END_MS, shade: true, preload: HERO_BENEFIT_SET,
    photo: (first) => first ? benefitPhoto({ cls: 'hero-bg-img', eager: true }) : heroLazy('benefit', `${BENEFIT.photo}-960.webp`, HERO_BENEFIT_SET),
    copy: (first) => `<p class="eyebrow">${BENEFIT.name}</p><div class="hero-h-wrap">${benefitHeadline(first ? 'h1' : 'h2', '', 'display hero-h').replace(/<\/span> <span/g, ' </span><span')}${benefitSticker('hero-sticker')}</div><p class="sub">${heroPieces([`${BENEFIT_DAY} &middot;`, `${BENEFIT_HOURS} &middot;`, BENEFIT_PLACE])}</p><div class="cta-row">${benefitRsvp('home-hero-benefit')}<a class="btn btn--ghost" href="benefit.html" data-cta="benefit-details" data-cta-location="home-hero-benefit">Event details</a></div>` }] : []),
  { key: 'founders', label: 'Founders', preload: HERO_FOUNDERS_SET,
    photo: (first) => first ? pic(`${A}/img/hero.jpg`, { cls: 'hero-bg-img', w: 1600, h: 1060, alt: 'Ventura, California', sizes: '100vw', eager: true }) : heroLazy('founders', `${A}/img/hero-960.webp`, HERO_FOUNDERS_SET),
    copy: (first) => `<p class="eyebrow hero-when">Spring 2027 cohort &middot; ${AP.eyebrow}</p>${first ? '<h1 class="display">Great founders grow up <span class="coral">here.</span></h1><p class="sub">A 12-week accelerator for Ventura County founders. Free, no equity. One in-person day a week, the rest remote.</p>' : `<h2 class="display hero-h">${heroPieces(['Great', 'founders', 'grow', 'up', '<span class="coral">here.</span>'])}</h2><p class="sub">${heroWords('A 12-week accelerator for Ventura County founders. Free, no equity. One in-person day a week, the rest remote.')}</p>`}<div class="cta-row">${apply(AP.btn, 'btn--primary', 'home-hero-founders')}<a class="btn btn--ghost" href="contact.html" data-gi-open data-cta="get-involved" data-cta-location="home-hero-founders">Get involved</a></div>` },
  { key: 'film', label: 'Our approach', plain: true,
    // No photo: a navy backdrop, with the video's poster as a card beside the copy (under it on narrower
    // screens). The card repeats the button, so it is kept out of the tab order and away from screen readers.
    photo: () => '',
    copy: () => `<p class="eyebrow">Our approach &middot; ${FILM.length} video</p><h2 class="display hero-h">${heroWords('Measure a region by the companies that stay.')}</h2><p class="sub">${heroWords('In 69 seconds: how we select founders and help each company grow and hire in Ventura County.')}</p><div class="cta-row">${filmButton('home-hero-film')}</div><a class="film-card hero-film" ${filmLink('home-hero-film-card')} tabindex="-1" aria-hidden="true"><span class="film-card__pic">${heroLazy('film', `${FILM.poster}-1280.webp`, filmPosterSet(FILM), ' data-hero-fit="card" data-hero-need="600"')}</span>${filmPlay}<span class="film-card__len">${FILM.length}</span></a>` },
  ...(HERO_MENTOR_TAB ? [{ key: 'mentors', label: 'Mentors', shade: HERO_MENTOR_PHOTO, plain: !HERO_MENTOR_PHOTO,
    photo: () => HERO_MENTOR_PHOTO ? heroLazy('mentors', `${A}/img/hero-mentor-960.webp`, `${A}/img/hero-mentor-960.webp 960w, ${A}/img/hero-mentor-1600.webp 1600w`) : '',
    copy: () => `<p class="eyebrow">Mentor applications are open</p><h2 class="display hero-h">${heroWords('Lend your skills to a founder.')}</h2><p class="sub">${heroWords('Coach the founders in our first cohort. Give what your schedule allows.')}</p><div class="cta-row">${mentorApply('home-hero-mentors')}<a class="btn btn--ghost" href="mentor.html" data-cta="mentor" data-cta-location="home-hero-mentors">What mentors do</a></div>` }] : []),
  { key: 'news', label: 'News', plain: true,
    // No photo: a navy backdrop, with the fan of posts beside the copy (under it on narrow screens).
    photo: () => '',
    copy: () => `<p class="eyebrow">Latest news</p><h2 class="display hero-h">${heroWords('The latest from Startup Ventura.')}</h2><p class="sub">${heroWords('Announcements and press coverage.')}</p><div class="cta-row"><a class="btn btn--blue" href="news.html" data-cta="news" data-cta-location="home-hero-news">All news</a></div>${heroNewsFan()}` },
];
const HERO_PRELOAD = HERO_SLIDES[0].preload;
const heroIcon = (d) => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const homeHero = () => {
  if (HERO_SLIDES.length < 2) return `<section class="hero">${HERO_SLIDES[0].photo(true)}<div class="hero-scrim"></div>
  <div class="hero-inner">${HERO_SLIDES[0].copy(true)}</div>${waveFull}</section>`;
  const until = (t) => t.until ? ` data-benefit-until="${t.until}"` : '';
  const dated = HERO_SLIDES.filter((t) => t.until);
  return `<section class="hero hero--slides" data-hero-slides aria-roledescription="carousel" aria-label="Featured">
  <div class="hero-bgs">${HERO_SLIDES.map((t, i) => `<div class="hero-bg${t.plain ? ' hero-bg--plain' : ''}${t.shade ? ' hero-bg--shade' : ''}${i ? '' : ' is-active'}" data-hero-bg="${t.key}"${until(t)}>${t.photo(i === 0)}${t.plain ? '' : '<div class="hero-scrim"></div>'}${t.shade ? '<div class="hero-shade"></div><div class="hero-cap"></div>' : ''}</div>`).join('')}</div>
  <div class="hero-inner">
    <div class="hero-nav" hidden><div class="hero-tabs" role="tablist" aria-label="Slides">${HERO_SLIDES.map((t, i) => `<button class="hero-tab" type="button" role="tab" id="hero-tab-${t.key}" aria-controls="hero-panel-${t.key}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''} data-hero-key="${t.key}"${until(t)} data-cta="hero-tab" data-cta-location="home-hero-${t.key}">${t.label}</button>`).join('')}</div><button class="hero-pause" type="button" aria-label="Pause the slides" data-hero-pause><span class="hero-pause__pause">${heroIcon('<path d="M7 4.5v11M13 4.5v11"/>')}</span><span class="hero-pause__play">${heroIcon('<path d="M7 4.5l8 5.5-8 5.5z" fill="currentColor"/>')}</span></button></div>
    <div class="hero-panels">${HERO_SLIDES.map((t, i) => `<div class="hero-panel${i ? '' : ' is-active'}" id="hero-panel-${t.key}"${until(t)}${i ? ' inert' : ''}>${t.copy(i === 0)}</div>`).join('')}</div>
  </div>
  <button class="hero-arrow hero-arrow--prev" type="button" aria-label="Previous slide" data-hero-step="-1" hidden>${heroIcon('<path d="M12.5 4l-6 6 6 6"/>')}</button><button class="hero-arrow hero-arrow--next" type="button" aria-label="Next slide" data-hero-step="1" hidden>${heroIcon('<path d="M7.5 4l6 6-6 6"/>')}</button>
  ${waveFull}<p class="sr-only" role="status" data-hero-status></p></section>${dated.length ? `<script>(function(){var h=document.currentScript.previousElementSibling,n=Date.now();if(!h||n<${Math.min(...dated.map((t) => t.until))}){return;}[].slice.call(h.querySelectorAll('[data-benefit-until]')).forEach(function(e){if(n>=+e.getAttribute('data-benefit-until')){e.parentNode.removeChild(e);}});var b=h.querySelector('.hero-bg'),p=h.querySelector('.hero-panel'),t=h.querySelector('.hero-tab'),i=b&&b.querySelector('img[data-src]');if(b&&p&&!b.classList.contains('is-active')){b.classList.add('is-active');p.classList.add('is-active');p.removeAttribute('inert');if(t){t.setAttribute('aria-selected','true');t.removeAttribute('tabindex');}if(i&&!i.getAttribute('data-hero-fit')){i.className='hero-bg-img';i.srcset=i.getAttribute('data-srcset');i.src=i.getAttribute('data-src');i.removeAttribute('data-src');i.removeAttribute('hidden');}}})();</script>` : ''}`;
};

// HOME
page('index.html', {
  title: 'Home', titleExact: 'Startup Ventura | Ventura County Startup Accelerator', overHero: true,
  body: `${homeHero()}
  <section class="section mission-strip"><div class="wrap"><p class="eyebrow eyebrow--flag">Our mission</p><p class="mission">We help founders start and grow companies that stay in Ventura County.</p><p class="mission-strip__sub">Startup Ventura backs local founders with the mentorship, capital connections, and community to build high-growth companies right here in Ventura County.</p>${seasonNote()}</div></section>
  ${benefitReel('home')}
  <section class="section section--pale grain"><div class="wrap">${headC('The program', 'The on-ramp founders need.', 'Everything entrepreneurs would leave town to find: a true accelerator with a pathway to raising venture capital.')}<div class="card-grid card-grid--2">${card('accelerator.html', 'Spring 2027', '12-Week Accelerator', 'Twelve weeks of mentorship, investor introductions and workshops, ending in a Demo Day.', 'Explore the accelerator')}${card('workshops.html', 'Pre-accelerator', 'Workshop Series', 'Free sessions for early-stage founders and small businesses. Open to anyone.', 'Explore the workshops')}</div><div class="center" style="margin-top:32px">${apply(AP.btn, 'btn--outline btn--lg')}</div></div></section>
  <section class="section"><div class="wrap"><header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">News &amp; events</p><h2 class="section-head__title display">Recent announcements.</h2></header>
  <div class="post-grid">${newsPosts.filter((p) => !p.archived && !p.benefit).slice(0, 6).map((p) => `<article class="post-card"><a href="${p.file}" tabindex="-1" aria-hidden="true">${pic(p.img, { cls: `post-card__thumb${p.imgTop ? ' post-card__thumb--top' : ''}`, alt: '', sizes: '(max-width:640px) 92vw, 360px' })}</a><div class="post-card__body"><p class="post-card__date">${p.date}</p><h2 class="post-card__title"><a href="${p.file}">${p.title}</a></h2><p class="post-card__excerpt">${p.excerpt}</p><a class="post-card__more" href="${p.file}">Read more &rarr;</a></div></article>`).join('')}</div>
  <div class="btn-row" style="margin-top:30px"><a class="btn btn--blue" href="news.html">More news</a><a class="btn btn--outline" href="press.html">Press kit</a></div>
  </div></section>
  <section class="section"><div class="wrap"><header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">In the room</p><h2 class="section-head__title display">Guests and supporters, in their words.</h2></header>${testimonialGrid()}</div></section>
  <section class="section section--pale section--tight"><div class="wrap"><header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">Backed by the community</p><h2 class="section-head__title display">Partners &amp; supporters.</h2></header>${partnerRow()}</div></section>
  ${MENTOR_WALL_LIVE ? mentorStrip() : `<section class="section"><div class="wrap"><header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">Who we are</p><h2 class="section-head__title display">A board that has built and scaled companies.</h2></header>${boardGrid()}<div class="center" style="margin-top:32px"><a class="btn btn--outline" href="about.html">Meet the full board</a></div></div></section>`}
  ${waveDivider}
  <section class="section section--pale"><div class="wrap">${headC('Why Ventura County', 'Great talent grows up here. Too much of it leaves.')}<p class="lede">People grow up and study here, then leave over housing costs and a lack of opportunity. High-growth companies create the jobs that let them stay.</p>${companyRow({ videos: 'home-companies' })}<div class="center" style="margin-top:28px;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 32px"><a class="card__link" href="why-ventura-county.html" style="font-size:1.05rem">Read the full case</a><a class="card__link" href="ecosystem.html" style="font-size:1.05rem">Explore the ecosystem guide</a></div></div></section>
  ${ctaBand('Apply with your idea.', 'founder', { note: AP.sentence, photo: 'smilingCrowd' })}`,
});

// PROGRAM
page('program.html', {
  title: 'The Program', crumbsTrail: [['Home', 'index.html'], ['The Program', '']],
  body: pageHead('The program', 'The on-ramp founders need.', 'Everything entrepreneurs would leave town to find: a true accelerator with a pathway to raising venture capital.', true, { photo: 'room' }) +
    `<section class="section"><div class="wrap wrap--narrow"><div class="entry-content">
    <p>Ventura County raises talented, ambitious people and then loses them to San Francisco and Los Angeles, because building a high-growth company here has meant doing it alone. Startup Ventura gives local founders mentors, investor introductions and a cohort of peers, at no cost: no tuition and no equity. Funding comes from donors, community partners, and the City of Ventura through its Economic Development department.</p>
    <p>The program runs in two stages. The <a href="workshops.html">workshop series</a> comes first: free sessions on starting and growing a business. We are setting the first dates now. The <a href="accelerator.html">12-week accelerator</a> follows in Spring 2027, designed with national accelerator brands like Plug and Play. Founders get mentorship from operators who have built and scaled companies, weekly Lunch &amp; Learns, investor introductions, and a Demo Day in front of invited investors.</p>
    </div></div></section>
    <section class="section section--pale"><div class="wrap">${headC('Two stages', 'Workshops first, then the accelerator.')}<div class="card-grid card-grid--2">${card('accelerator.html', 'Spring 2027', '12-Week Accelerator', 'The flagship: a 12-week accelerator designed with national accelerator brands like Plug and Play, with mentorship, capital connections, workshops, and a Demo Day.', 'Explore the accelerator')}${card('workshops.html', 'Pre-accelerator', 'Workshop Series', 'Free sessions on starting and growing a business. The on-ramp to the accelerator.', 'Explore the workshops')}</div></div></section>` +
    ctaBand(AP.band, 'founder', { photo: 'smilingCrowd' }),
});

// ACCELERATOR
page('accelerator.html', {
  title: '12-Week Accelerator', crumbsTrail: [['Home', 'index.html'], ['The Program', 'program.html'], ['12-Week Accelerator', '']],
  body: pageHead('12-week accelerator', 'A 12-week accelerator for Ventura County founders.', 'A 12-week accelerator program designed with national accelerator brands like Plug and Play, delivered by Startup Ventura and free for accepted founders: no tuition, no fees, and no equity taken. Backed by donors, community partners, and the City of Ventura. Inaugural cohort: Spring 2027.', false, { photo: 'speakerB' }) +
    `<section class="section section--tight" style="padding-top:0"><div class="wrap"><dl class="facts"><div class="facts__item"><dt class="facts__k">Format</dt><dd class="facts__v">Hybrid: one in-person day a week in Ventura County, the rest remote.</dd></div><div class="facts__item"><dt class="facts__k">Cost</dt><dd class="facts__v">None. No tuition, no fees, no equity.</dd></div><div class="facts__item"><dt class="facts__k">Cohort</dt><dd class="facts__v">5 to 10 companies, Spring 2027.</dd></div><div class="facts__item"><dt class="facts__k">Time</dt><dd class="facts__v">8 to 12 hours a week.</dd></div><div class="facts__item"><dt class="facts__k">Applications</dt><dd class="facts__v">${AP.facts} <a href="apply.html">${AP.btn}</a>.</dd></div></dl><div class="center" style="margin-top:28px"><a class="btn btn--blue btn--lg" href="apply.html" data-cta="apply">${AP.btn}</a></div></div></section>
    <section class="section section--pale grain"><div class="wrap">${headC('Who can apply', 'Founders building here.')}<div class="entry-content" style="margin-top:0;max-width:72ch"><p>Early-stage founders based in or building in Ventura County, from idea stage to early revenue. Apply as the founder or a co-founder. You need to be able to attend the weekly in-person day in Ventura County and give the company 8 to 12 hours a week during the program.</p><p>Founders from outside the area can apply if they commit to building here: base the company in the county and attend the in-person day. Founders moving from out of the area or from outside the United States should read the <a href="soft-landing.html">soft-landing page</a> first. You do not need to be incorporated to apply, but accepted companies should be incorporated by kickoff.</p><p>We expect the inaugural cohort to come from industries where Ventura County already has a foothold, including biotech, defense, and AI and software, and we read every application on the strength of the founder.</p></div></div></section>
    <section class="section"><div class="wrap">${headC('What you get', 'Twelve weeks of mentors, investors and a Demo Day.')}<div class="card-grid card-grid--4"><div class="card"><div class="card__body"><h3 class="card__title">${MENTOR_WALL_LIVE ? '<a href="mentors.html">Mentorship</a>' : 'Mentorship'}</h3><p class="card__text">Operators who have built and scaled companies. Mentor speed dating early in the program, open office hours throughout, and industry-specific mentors matched to your company.</p></div></div><div class="card"><div class="card__body"><h3 class="card__title">Capital connections</h3><p class="card__text">Warm introductions to investors throughout the 12 weeks. We do not invest; we introduce you to investors who do.</p></div></div><div class="card"><div class="card__body"><h3 class="card__title">Weekly Lunch &amp; Learns</h3><p class="card__text">Working sessions with operators on the problems in front of you this week.</p></div></div><div class="card"><div class="card__body"><h3 class="card__title">A Demo Day</h3><p class="card__text">A stage in front of invited investors, partners, and the community.</p></div></div></div></div></section>
    ${filmBand('accelerator', `Your twelve weeks &middot; ${FILM_FOUNDER.length} video`, 'See the twelve weeks from a founder&rsquo;s side.', 'In 66 seconds: mentor meetings in short rounds, one day a week with the whole cohort, a weekly Lunch &amp; Learn, introductions to investors, and a stage in Ventura on Demo Day.', FILM_FOUNDER)}
    <section class="section section--pale"><div class="wrap wrap--narrow">${head('Program design', 'Built with national accelerator brands.')}<div class="entry-content" style="margin-top:0"><p>The 12-week program is designed with national accelerator brands like Plug and Play, adapted for Ventura County founders and delivered here by Startup Ventura.</p><p>Plug and Play operates 60+ locations across five continents, works with 550+ Fortune 1000 corporate partners, and accelerates 2,500+ startups a year (Plug and Play announcements, January 29 and March 26, 2026).</p></div></div></section>
    <section class="section"><div class="wrap">${headC('How we select', 'We pick founders, not decks.', 'A great founder with an early idea beats a polished deck and a mediocre team.')}<div class="steps"><div class="step"><div class="step__num">01</div><div class="step__content"><h3 class="step__title">Application</h3><p class="step__body">We weight the founder over the idea.</p></div></div><div class="step"><div class="step__num">02</div><div class="step__content"><h3 class="step__title">Screening Call</h3><p class="step__body">We listen for clarity, drive, and commitment.</p></div></div><div class="step"><div class="step__num">03</div><div class="step__content"><h3 class="step__title">Founder Deep-Dive</h3><p class="step__body">The core interview, where founder quality shows.</p></div></div></div><div class="entry-content" style="margin-top:28px;max-width:72ch"><p>We look for commitment to building in Ventura County, clarity about the problem and the customer, how fast you have executed so far, and how you take feedback. We prefer two or more founders with complementary skills. Traction helps, but it is not required.</p><p>Every applicant hears back. Decisions take four to six weeks from a complete application.</p></div></div></section>
    <section class="section section--pale"><div class="wrap wrap--narrow">${head('After Demo Day', 'After Demo Day, the introductions continue.')}<div class="entry-content" style="margin-top:0"><p>Demo Day closes the 12 weeks: founders present in Ventura, roughly June or July 2027, to invited investors, partners, and City and County guests. We set the exact date with the program calendar. Presenting is part of the program; whether and when you raise is your call.</p><p>After Demo Day, your mentor relationships continue, you stay in the Startup Ventura founder community, and we keep making investor introductions.</p></div></div></section>
    <section class="section" id="applications"><div class="wrap wrap--narrow">${head('Applications', AP.head, AP.programSub)}<div class="btn-row" style="margin-top:8px;justify-content:flex-start"><a class="btn btn--blue btn--lg" href="apply.html" data-cta="apply">${AP.btn}</a><a class="btn btn--outline btn--lg" href="workshops.html">See the workshops</a></div></div></section>` +
    ctaBand(AP.band, 'founder', { photo: 'smilingCrowd' }),
});

// WORKSHOPS
page('workshops.html', {
  title: 'Workshop Series', crumbsTrail: [['Home', 'index.html'], ['The Program', 'program.html'], ['Workshop Series', '']],
  body: pageHead('Workshop series', 'Free workshops for founders and small businesses.', 'Free, practical workshops for Ventura County small businesses and early-stage founders. No pitch deck required, no cost to attend, and open to anyone, whether or not you ever apply to the accelerator.', true, { photo: 'smilingCrowd', focus: '0% 50%' }) +
    `<section class="section section--pale"><div class="wrap wrap--narrow"><div class="entry-content">
    <p>The workshop series is where Startup Ventura programming begins. We are setting session dates now. Each session covers one part of starting and growing a company, taught for Ventura County. Come with an idea, a side project, or a business that is already running; every session stands on its own, so you can attend one or work through the whole series.</p>
    <p>Workshops are free to attend, paid for by donors and community partners. The City of Ventura backs the program through its Economic Development department. Seats are limited and invitations go out by email first. The series is separate from the accelerator and has no bearing on selection. Many founders use it to get ready for the Spring 2027 accelerator cohort, which adds mentorship from experienced operators, capital connections, weekly Lunch &amp; Learns, and a Demo Day in front of invited investors.</p>
    </div></div></section>
    <section class="section"><div class="wrap wrap--narrow">${headC('The lineup', 'Ten sessions. Dates announced soon.', 'Sign up below and we will email you each date as it is set.')}
    <ol class="event-list">${workshopEvents.filter((e) => e.kind === 'workshop').map((e) => `<li class="event-row${e.status === 'cancelled' ? ' event-row--off' : ''}">${eventDate(e)}<div><h3 class="event-row__title">${esc(e.title)}</h3>${e.at ? `<p class="event-row__when">${eventWhen(e)}</p>` : ''}${e.desc ? `<p class="event-row__desc">${esc(e.desc)}</p>` : ''}</div>${e.tag ? `<span class="event-tag">${esc(e.tag)}</span>` : ''}</li>`).join('')}</ol>
    <div class="center" style="margin-top:28px"><a class="btn btn--blue" href="workshop.html" data-cta="apply" data-cta-location="workshops">Get workshop invitations</a></div>
    <p class="center" style="margin-top:14px"><a href="events.html#calendar">Add the workshops to your calendar</a></p>
    </div></section>` +
    ctaBand('Come to a workshop. Then build the company here.', 'founder', { photo: 'phoneUp' }),
});

// FOUNDER RESOURCES — evergreen guides, one per workshop topic. Original
// educational content: each guide is the written companion to a fall session
// and doubles as an ad-campaign landing page for its keyword group. Add a
// guide = add an entry here; the index page and sitemap follow.
const guides = [
  {
    file: 'guide-google-business-profile.html',
    title: 'Get Your Business on Google Search and Maps',
    workshopDate: 'TBD', workshopTitle: 'Get Your Local Business on Google Search and Maps',
    summary: 'The free profile that decides whether local customers find you. How to claim it, complete it, and keep it working.',
    desc: 'A practical guide for Ventura County small businesses: claim and optimize your free Google Business Profile so customers find you on Search and Maps.',
    lede: 'When someone nearby searches for what you sell, Google decides who shows up. This free profile is how you get on that list, and most local businesses leave half of it blank.',
    body: `<h2>Why your Business Profile matters more than your website</h2>
<p>Before a local customer ever sees your website, they see the map. Search for &ldquo;coffee near me&rdquo; or &ldquo;bookkeeper in Ventura&rdquo; and the top of the page is a map with three businesses under it. That box is powered by Google Business Profiles, and the businesses in it win the click far more often than anything below. The profile is free, it takes an afternoon to set up properly, and it is the single highest-leverage marketing task for a local business.</p>
<h2>Claim and verify your profile</h2>
<p>Go to google.com/business and search for your business name. If a profile already exists, claim it; if not, create one. Google will verify that you run the business, usually by video, phone, or a postcard to your address. Do not skip or rush verification: an unverified profile does not appear in results. If your business is service-based and you work from home, you can hide your address and set a service area instead.</p>
<h2>Complete every field, not just the easy ones</h2>
<p>Google rewards complete profiles. Work through all of it: primary category (be specific; &ldquo;Mexican restaurant&rdquo; beats &ldquo;restaurant&rdquo;), secondary categories, hours including holidays, phone, website, services or menu, a plain-language business description, and attributes like wheelchair access or outdoor seating. The categories matter most: they decide which searches you can appear for at all.</p>
<h2>Add photos</h2>
<p>Profiles with real photos get dramatically more requests for directions and website clicks. Upload the storefront (so people recognize it from the street), the interior, your products or work, and your team. Add new photos monthly; a profile that has not changed in a year signals a business that might not be open.</p>
<h2>Reviews: ask early, answer everything</h2>
<p>Reviews are the strongest local ranking signal you can influence. Build the habit: ask every happy customer, make it easy with the direct review link Google gives you, and respond to every review, good and bad. A calm, helpful reply to a bad review often earns more trust than the five-star reviews around it. Never buy reviews or review your own business; Google removes them and can suspend the profile.</p>
<h2>Common mistakes</h2>
<p>The usual suspects: a wrong phone number or old address after a move, hours that do not match reality (nothing earns a one-star review faster than a locked door during posted hours), a duplicate profile splitting your reviews, and treating the profile as done. Google now also lets customers message you and ask questions directly from the profile; if you turn messaging on, answer it.</p>`,
  },
  {
    file: 'guide-google-ads-basics.html',
    title: 'Google Ads for Small Businesses: Start Without Wasting Money',
    workshopDate: 'TBD', workshopTitle: 'Learn the Basics of Google Ads',
    summary: 'How search ads work, what to set up before you spend a dollar, and the five beginner mistakes that burn budgets.',
    desc: 'A practical Google Ads primer for Ventura County small businesses: how the auction works, campaign structure, keywords, budgets, and the beginner mistakes to avoid.',
    lede: 'Google Ads can put your business in front of someone at the exact moment they are searching for what you sell. It can also spend your budget on clicks that were never going to buy. Setup decides which.',
    body: `<h2>How search ads work</h2>
<p>Every time someone searches, Google runs an instant auction among advertisers who chose keywords matching that search. Your ad&rsquo;s position depends on your bid and your quality: how relevant your ad and landing page are to the search. That second part is the small-business advantage. A tightly relevant ad from a small shop routinely beats a bigger budget with lazy targeting, because Google discounts the price of relevant ads.</p>
<h2>Before you spend a dollar</h2>
<p>Three things first. Decide the one action a click should lead to: a call, a form, a booking. Send clicks to a page built for that action, not your homepage; the fewer choices on the page, the better it converts. And set up conversion tracking so Google knows which clicks turned into that action. Skipping tracking is the most common and most expensive beginner mistake, because without it neither you nor Google can tell what is working.</p>
<h2>The anatomy of a campaign</h2>
<p>A campaign holds your budget and settings, like the geographic area you serve. Inside it, ad groups each cover one tight theme with their own keywords and ads. A plumber might run ad groups for &ldquo;water heater repair,&rdquo; &ldquo;drain cleaning,&rdquo; and &ldquo;emergency plumber&rdquo; rather than one pile of everything. Tight themes keep the ad matched to the search, which raises quality and lowers cost.</p>
<h2>Keywords, match types, and the negative list</h2>
<p>Start with phrase and exact match, which keep your ads on searches close to what you wrote. Broad match trades control for reach and tends to punish beginners. Just as important is the negative keyword list, the searches you refuse to pay for: &ldquo;free,&rdquo; &ldquo;jobs,&rdquo; &ldquo;DIY,&rdquo; and whatever else attracts clicks that will never become customers. Review the search terms report weekly at first; it shows the real searches that triggered your ads and is the fastest education in the entire platform.</p>
<h2>Budgets without fear</h2>
<p>You set a daily budget and can stop any time; there is no contract. A sensible small-business start is a modest daily amount focused on one campaign, one goal, and your actual service area, then scale what proves itself. Expect the first two weeks to be learning, not profit.</p>
<h2>Five mistakes that burn budgets</h2>
<p>Sending clicks to the homepage. Running broad match with no negative keywords. Skipping conversion tracking. Targeting a wider map than you serve. And set-and-forget: ten minutes a week reviewing search terms and pausing what does not work beats any amount of setup cleverness.</p>`,
  },
  {
    file: 'guide-small-business-cybersecurity.html',
    title: 'Cybersecurity for Small Businesses: Five Habits That Prevent Most Attacks',
    workshopDate: 'TBD', workshopTitle: 'Cybersecurity and Your Small Business',
    summary: 'Five inexpensive habits that block the most common attacks on small businesses.',
    desc: 'A practical cybersecurity checklist for Ventura County small businesses: password managers, two-factor authentication, updates, phishing defense, and backups.',
    lede: 'Attackers target small businesses for their size: valuable data, bank accounts, and usually nobody in charge of security. Five habits close most of the gap.',
    body: `<h2>Why you, specifically</h2>
<p>Most attacks on small businesses are not sophisticated or personal. They are automated and opportunistic: software scanning for reused passwords, unpatched systems, and anyone who will click a convincing email. That is good news, in a way. You do not need enterprise security; you need to stop being the easy target on the block.</p>
<h2>1. Use a password manager, everywhere</h2>
<p>The single most common breach path is a password reused across services: one site leaks, and attackers try that email-password pair on your bank, your email, your point of sale. A password manager generates and remembers a different strong password for every account, so one leak stays one leak. Roll it out to every employee and make the shared-spreadsheet-of-passwords a fireable offense.</p>
<h2>2. Turn on two-factor authentication</h2>
<p>Two-factor authentication means a stolen password alone is not enough to get in. Turn it on for email first (whoever controls your email can reset everything else), then banking, payroll, social accounts, and your website admin. An authenticator app is stronger than text-message codes, but any second factor beats none.</p>
<h2>3. Let things update</h2>
<p>Updates are mostly security patches for holes attackers already know about. Turn on automatic updates for operating systems, browsers, phones, and any software touching money or customer data, and retire anything so old it no longer receives updates. Unpatched systems are how automated attacks get in without anyone being tricked.</p>
<h2>4. Train the phishing reflex</h2>
<p>Nearly every serious small-business incident starts with an email. The tells are consistent: urgency, a request involving money, credentials, or gift cards, and a sender address that is almost right. Build one team habit: any unexpected request involving money or logins gets verified through a second channel, like calling the person at a number you already have. No legitimate vendor or bank will resent the check.</p>
<h2>5. Back up like you mean it</h2>
<p>Ransomware only works when your only copy is the one it encrypted. Keep automatic backups of anything you cannot afford to lose, keep at least one copy somewhere your main systems cannot touch, and test a restore twice a year. A backup you have never restored is a hope, not a plan.</p>
<h2>If something goes wrong</h2>
<p>Move fast and in order: change the affected passwords from a clean device, revoke active sessions, tell your bank if money is involved, and write down what happened while it is fresh. Speed limits damage far more than perfection does.</p>`,
  },
];

// Guides index
page('resources.html', {
  title: 'Founder Resources',
  desc: 'Free practical guides for Ventura County founders and small businesses: getting found on Google, running your first ads, protecting your business, and more.',
  canonical: `${SITE}/resources`,
  crumbsTrail: [['Home', 'index.html'], ['The Program', 'program.html'], ['Founder Resources', '']],
  body: pageHead('Founder resources', 'Practical guides for building here.', 'Free guides written for Ventura County founders and small businesses. Each pairs with a session in our workshop series: read the essentials now, then go deeper in the room.') +
    `<section class="section section--pale"><div class="wrap">${headC('The guides', 'Start with any of these.')}<div class="card-grid card-grid--3">${guides.map((g) => card(g.file, 'Founder guide', g.title, g.summary, 'Read the guide')).join('')}</div>
    <p class="center muted" style="margin-top:30px">More guides publish as the workshop series runs. <a href="events.html">RSVP to a session</a> or <a href="contact.html">tell us what you want covered</a>.</p></div></section>` +
    ctaBand('Help keep founder education free.', 'none', { note: 'Gifts fund the workshops, the guides and the Spring 2027 cohort. EIN 39-2204612.', photo: 'smilingCrowd' }),
});

// Individual guide pages (Article schema; workshop CTA at the end)
guides.forEach((g) => page(g.file, {
  title: g.title,
  desc: g.desc,
  crumbsTrail: [['Home', 'index.html'], ['Founder Resources', 'resources.html'], [g.title.split(':')[0], '']],
  jsonld: {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: g.title, description: g.desc, datePublished: '2026-07-21',
    author: { '@type': 'Organization', name: 'Startup Ventura', url: `${SITE}/` },
    publisher: { '@type': 'Organization', name: 'Startup Ventura', logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/logo-mark.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}/${g.file}` },
  },
  body: pageHead('Founder guide', g.title, g.lede, true) +
    `<section class="section"><div class="wrap wrap--narrow"><div class="entry-content">${g.body}</div>
    <div class="contact-card" style="margin-top:38px"><h3>Go deeper in person</h3><p>This guide pairs with &ldquo;${g.workshopTitle},&rdquo; a free Startup Ventura workshop. We are setting dates now. RSVP and we will email your invitation once the date is set.</p><p style="margin-top:14px"><a class="btn btn--blue" href="events.html">RSVP free</a> <a class="btn btn--outline" href="resources.html">More guides</a></p></div>
    </div></section>` +
    ctaBand('Help keep founder education free.', 'none', { note: 'Gifts fund the workshops, the guides and the Spring 2027 cohort. EIN 39-2204612.', photo: 'smilingCrowd' }),
}));

// WHY VENTURA COUNTY
// ---------------------------------------------------------------------------
// /ecosystem — the Ventura County Startup Ecosystem guide. Evergreen civic
// directory + verified history; the county's answer to "Ventura County
// startups". EVERY entry and history fact was source-verified 2026-08-29
// (workflow: press archives, city records, live org sites). Editing rules:
//   - ONE data structure below (ECOSYSTEM); add {name, url, desc, cats} rows.
//   - Descriptions stay neutral and factual; no rankings, no "best of".
//   - Never list an org Luke has not approved. Update ECO_REVIEWED (and the
//     ISO twin) at every 6-month review; a stale guide is worse than none.
const ECO_REVIEWED = 'August 2026';
const ECO_REVIEWED_ISO = '2026-08-29';
const ECO_CATS = [
  // Starting minimal by design (Luke, 2026-08-29): 'capital' and 'services' are
  // reserved category keys — add the row here and entries below as Luke meets and
  // approves more organizations. 'communities' came into use on 2026-12-14.
  ['accelerators', 'Accelerators &amp; Incubators'],
  ['education', 'Education &amp; Talent'],
  ['government', 'Government &amp; Economic Development'],
  ['coworking', 'Coworking &amp; Spaces'],
  ['communities', 'Founder Communities'],
];
const ECOSYSTEM = [
  { name: 'Startup Ventura', url: 'program.html', ours: true, cats: ['accelerators'],
    desc: 'Our 501(c)(3) nonprofit accelerator: a free 12-week program for Ventura County founders with mentorship, workshops, and a Demo Day. No tuition, no equity.' },
  { name: 'Hub101', url: 'https://www.hub101.org/', cats: ['accelerators', 'coworking'],
    desc: 'California Lutheran University&rsquo;s startup incubator and coworking community, home of the 14-week IdeaToDo accelerator program.' },
  { name: 'FATHOMWERX', url: 'https://www.fathomwerx.com/', cats: ['accelerators'],
    desc: 'Public-private innovation lab at the Port of Hueneme where companies prototype and test maritime, port, and defense technology.' },
  // Added 2026-12-14 (Luke asked for both). Each has a long profile page: see ECO_PROFILES.
  { name: 'HIVE Autonomous Innovation Center', url: 'https://hive.venturacounty.gov/', cats: ['government', 'coworking'], profile: 'hive-ventura-county.html', profileLabel: 'Read our profile of the HIVE', added: 'December 2026',
    desc: 'The County of Ventura&rsquo;s center for autonomous systems: a coworking and event space at Camarillo Airport and Area 805, a 500-square-mile test range for drones and electric air taxis.' },
  { name: '805 Startups (Startmada)', url: 'https://www.805startups.com/', cats: ['communities'], profile: '805-startups.html', profileLabel: 'Read our profile of 805 Startups', added: 'December 2026',
    desc: 'A founder community that has met since 2016 and now uses the name Startmada: a monthly VIP Lunch in the Conejo Valley, mentor office hours and an online community, with Meetup groups for Ventura, Thousand Oaks and Santa Barbara.' },


  { name: 'Martin V. Smith School of Business &amp; Economics, CSU Channel Islands', url: 'https://business.csuci.edu/', cats: ['education'],
    desc: 'The business school at CSU Channel Islands in Camarillo, with undergraduate business and economics programs and entrepreneurship coursework.' },
  { name: 'Entrepreneurship &amp; Small Business Institute, CSU Channel Islands', url: 'https://www.csuci.edu/esbi/', cats: ['education'],
    desc: 'CSUCI institute offering student mentorship, business competitions, and an annual Startup Day for entrepreneurs.' },
  { name: 'California Lutheran University School of Management', url: 'https://www.callutheran.edu/management/', cats: ['education'],
    desc: 'Cal Lutheran&rsquo;s business school in Thousand Oaks, offering undergraduate and graduate programs including an MBA.' },
  { name: 'Ventura County Community College District', url: 'https://www.vcccd.edu/', cats: ['education'],
    desc: 'Public community college district operating Moorpark College, Oxnard College, and Ventura College across the county.' },
  { name: 'Moorpark College', url: 'https://www.moorparkcollege.edu/', cats: ['education'],
    desc: 'Community college in Moorpark offering career technical education and the district&rsquo;s first bachelor&rsquo;s degree, in Biomanufacturing.' },
  { name: 'Oxnard College', url: 'https://www.oxnardcollege.edu/', cats: ['education'],
    desc: 'Community college in Oxnard offering career technical education programs and a campus career center.' },
  { name: 'Ventura College', url: 'https://www.venturacollege.edu/', cats: ['education'],
    desc: 'Community college in Ventura offering a Small Business Management associate degree and business administration transfer pathways.' },
  { name: 'Workforce Development Board of Ventura County', url: 'https://workforce.venturacounty.gov/', cats: ['education'],
    desc: 'Oversees federal workforce development funding and services for Ventura County businesses, workers, and job seekers.' },

  { name: 'City of Ventura Economic Development Division', url: 'https://www.cityofventura.ca.gov/913/Economic-Development-Division', cats: ['government'],
    desc: 'City division providing business startup, retention, and growth assistance, ombudsman help with city processes, and the Small Business Studio.' },
  { name: 'Economic Development Collaborative', url: 'https://edcollaborative.com/', cats: ['government'],
    desc: 'Camarillo-based nonprofit founded in 1996, providing no-cost business consulting, workshops, and small business lending for the region.' },
  { name: 'Small Business Development Center Serving Ventura County', url: 'https://edcsbdc.org/', cats: ['government'],
    desc: 'Free one-on-one business advising and workshops, funded by the SBA and hosted by the Economic Development Collaborative.' },
  { name: 'County of Ventura Business Services', url: 'https://venturacounty.gov/business-services/business-assistance-and-resources/', cats: ['government'],
    desc: 'County hub offering Permit Navigator help, Green Business certification, and referrals to regional business assistance programs.' },
  { name: 'Business Forward Ventura County', url: 'https://businessforward.venturacounty.gov/', cats: ['government'],
    desc: 'Countywide initiative and resource hub connecting businesses to advising, capital, and incentives across all ten cities.' },
  { name: 'Choose Camarillo', url: 'https://choosecamarillo.com/', cats: ['government'],
    desc: 'The City of Camarillo&rsquo;s economic development office, with concierge services, site selection help, and a small business resource directory.' },
  { name: 'City of Oxnard Economic Development Division', url: 'https://www.oxnard.gov/economic-development', cats: ['government'],
    desc: 'City division assisting with opening a business, licensing, site selection, workshops, and the Oxnard Employee Pipeline workforce program.' },
  { name: 'City of Thousand Oaks Economic Development', url: 'https://toaks.gov/doingbusiness', cats: ['government'],
    desc: 'City economic development office offering a business concierge, a monthly newsletter, and the Business Recognition Program.' },

  { name: 'Coastal Coworking', url: 'https://www.coastalcoworkingvta.com/', cats: ['coworking'],
    desc: 'Coworking space on Thompson Boulevard in Ventura with day passes, dedicated desks, and phone booths.' },
  { name: 'Circle Hub Ventura', url: 'https://circlehub.net/ventura-location/', cats: ['coworking'],
    desc: 'Coworking campus on Eastman Avenue in Ventura with private offices, hot desks, conference rooms, an event space, and 24/7 access.' },
  { name: 'officeLOCALE', url: 'https://officelocale.com/', cats: ['coworking'],
    desc: 'Coworking and business center in Thousand Oaks and Newbury Park, operating since 2002, with flex desks, private offices, and meeting rooms.' },
  { name: 'The IDEA Center Makerspace', url: 'https://www.ideacentervta.com/', cats: ['coworking'],
    desc: 'Nonprofit makerspace on Ventura Avenue with 3D printers, laser cutters, and CNC tools, offering memberships and classes.' },

];
const ecoAbs = (u) => u.startsWith('http') ? u : `${SITE}/${u.replace(/\.html$/, '') === 'program' ? 'program' : u}`;
const ecoUnique = ECOSYSTEM.filter((e, i) => ECOSYSTEM.findIndex((x) => x.name === e.name) === i);
const ECO_URL = `${SITE}/ecosystem`;
const ecoJsonld = [
  { '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${ECO_URL}#webpage`, url: ECO_URL,
    name: 'Ventura County Startup Ecosystem: The Founder&rsquo;s Guide'.replace('&rsquo;', '’'),
    description: 'A verified guide to the Ventura County startup ecosystem: accelerators, coworking, education, and economic development for founders.',
    dateModified: ECO_REVIEWED_ISO, isPartOf: { '@type': 'WebSite', url: SITE, name: 'Startup Ventura' } },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: 'Ecosystem Guide', item: ECO_URL } ] },
  { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Ventura County startup ecosystem directory',
    numberOfItems: ecoUnique.length,
    itemListElement: ecoUnique.map((e, i) => ({ '@type': 'ListItem', position: i + 1,
      item: { '@type': 'Organization', name: e.name.replace(/&amp;/g, '&').replace(/&rsquo;/g, '’'), url: ecoAbs(e.url) } })) },
];
const ecoHistory = `<section class="section section--pale grain"><div class="wrap wrap--narrow">${head('The history', 'This county has done it before.')}<div class="entry-content">
<p>Ventura County has already produced a global technology company, and it happened because the City of Ventura tried something almost no city was trying. In December 2008, with the economy in freefall, the City announced a high-tech incubator on the third floor of 505 Poli Street, the five-story building directly behind City Hall. The Ventura Ventures Technology Center opened to tenants in early 2009: seventy-six workstations renting for a couple hundred dollars a month, with conference rooms, internet, and free parking included. The City also put $3 million into the venture fund DFJ Frontier, reportedly the first time an American municipality had invested in a venture capital fund, and startups had to be based in Ventura to qualify for its checks.</p>
<p>Among the roughly ten startups working out of the incubator in its first year was a quiet one, still in stealth mode, called The Trade Desk. Jeff Green and Dave Pickles founded it in Ventura in 2009 to change how advertising is bought. The company outgrew the incubator floor, leased three thousand square feet upstairs in the same city-owned building in 2011, and kept climbing: a $20 million round in 2014 that the Pacific Coast Business Times called &ldquo;likely the biggest funding round ever for a Ventura-based tech company,&rdquo; a Nasdaq IPO in September 2016, and entry into the S&amp;P 500 in 2025, with $2.9 billion in revenue that fiscal year. The Trade Desk is still headquartered in downtown Ventura.</p>
<p>The City&rsquo;s own history also credits the incubator with graduating MomentFeed, Connexity, and GiddyUp, and GiddyUp still operates from Ventura today.</p>
<p>The program itself did not last. The City ended its venture capital relationship in early 2014, then handed daily management of the incubator to a private operator that December. The operator resigned two years later. By 2017 the upper floors of 505 Poli sat vacant, the remaining tenants had been consolidated onto a single floor, and the City Council was openly debating what to do with the building. A city report from that year still pointed to The Trade Desk as &ldquo;an excellent example of the potential success and ROI of an incubator program,&rdquo; but the incubator wound down, and the City had no program left for the next founder.</p>
<p>Regional organizations, universities, and community groups have been rebuilding since. The directory below lists them. Startup Ventura exists to rebuild the accelerator itself: a 501(c)(3) nonprofit bringing structured, no-cost accelerator programming back to the county, with backing from the City of Ventura through its Economic Development department to help launch it. The next Trade Desk should not have to leave to be built.</p>
</div></div></section>`;
const ecoPlugIn = `<section class="section section--pale"><div class="wrap">${head('How to plug in', 'Four first steps that work.', 'Each step is free or cheap and open now.')}<div class="card-grid card-grid--2">
${card('https://edcsbdc.org/', 'Step 1', 'Book free advising', 'The Small Business Development Center offers no-cost one-on-one advising for Ventura County businesses, funded by the SBA.', 'Visit the SBDC')}
${card('events.html', 'Step 2', 'Show up to one thing', 'Our events calendar lists free workshops and community events where the county&rsquo;s builders meet.', 'See upcoming events')}
${card('ecosystem.html#coworking', 'Step 3', 'Work near other builders', 'Day passes at the coworking spaces in the directory cost less than lunch, and the person at the next desk is the point.', 'Find a space')}
${card('apply.html', 'Step 4', 'Raise your hand', AP.ecoCard, AP.btn)}
</div></div></section>`;
page('ecosystem.html', {
  title: 'Ventura County Startup Ecosystem: The Founder&rsquo;s Guide',
  canonical: ECO_URL,
  desc: 'A verified guide to the Ventura County startup ecosystem: accelerators, coworking, education, and economic development for founders building here.',
  jsonld: ecoJsonld,
  crumbsTrail: [['Home', 'index.html'], ['Ecosystem Guide', '']],
  body: pageHead('The guide', 'The Ventura County Startup Ecosystem', 'A guide for founders building in Ventura County: the organizations here and four first steps.') +
    `<section class="section" style="padding-top:0"><div class="wrap"><p class="eco-reviewed">Last reviewed: ${ECO_REVIEWED} &middot; Reviewed twice a year &middot; <a href="#directory">Jump to the directory</a> &middot; <a href="mailto:info@startupventura.com?subject=Ecosystem%20guide%20suggestion">Suggest an addition</a></p></div></section>` +
    ecoHistory +
    `<section class="section" id="directory"><div class="wrap">${head('The ecosystem today', 'The directory.', 'Every organization below was active and verified as of the review date above. Filter by category, or link straight to a section.')}
    <div id="eco-directory">
    <nav class="eco-toc" aria-label="Directory categories"><a class="eco-pill is-active" href="#directory" data-cat="all" aria-current="true">All</a>${ECO_CATS.map(([k, label]) => `<a class="eco-pill" href="#${k}" data-cat="${k}">${label}</a>`).join('')}</nav>
    ${ECO_CATS.map(([k, label]) => `<section class="eco-cat" id="${k}"><h2 class="eco-cat__title">${label}</h2><div class="eco-list">${ECOSYSTEM.filter((e) => e.cats.includes(k)).map((e) => `<div class="eco-item"><h3><a href="${e.url}"${e.url.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${e.name}</a>${e.ours ? '<span class="eco-ours">Our program</span>' : ''}</h3><p>${e.desc}</p>${e.profile ? `<p class="eco-item__more"><a href="${e.profile}">${e.profileLabel}</a>${e.added ? ` <span class="eco-added">Added and verified ${e.added}</span>` : ''}</p>` : ''}</div>`).join('')}</div></section>`).join('')}
    </div>
    <p style="margin-top:36px" class="eco-reviewed">Missing an organization that belongs here? <a href="mailto:info@startupventura.com?subject=Ecosystem%20guide%20suggestion">Suggest an addition</a> and we will review it.</p>
    </div></section>` +
    ecoPlugIn +
    `<section class="section"><div class="wrap">${headC('Building here?', 'Start with Startup Ventura.', 'A free accelerator, a workshop series, and a community built to keep Ventura County founders home.')}<div class="btn-row" style="margin-top:8px">${apply(AP.btn, 'btn--outline btn--lg')}<a class="btn btn--blue btn--lg" href="program.html">Explore the program</a></div></div></section>`,
});

// ECOSYSTEM PROFILES (added 2026-12-14, at Luke's ask): one long page for an organization in
// the guide that people search for by name. Each is a profile written by Startup Ventura, never
// a stand-in for the organization's own site, and says so under its heading. Editing rules:
//   - Every statement comes from the organization's own pages or a named, dated source, and the
//     page lists those sources. Where sources disagree or say nothing, the page says that.
//   - Prices, member counts and dates carry the month they were read. Re-read them at each
//     review and update `reviewed`.
//   - Nothing here claims a partnership with Startup Ventura. Add one only on Luke's word.
//   - A new profile = an entry here, a `profile:` field on its ECOSYSTEM row, and a pretty
//     route in netlify.toml.
const ECO_PROFILES = [
  {
    file: 'hive-ventura-county.html', slug: 'hive-ventura-county', crumb: 'The HIVE',
    orgName: 'HIVE Autonomous Innovation Center', site: 'https://hive.venturacounty.gov/',
    sameAs: ['https://hive.venturacounty.gov/'],
    title: 'The HIVE: Ventura County&rsquo;s Autonomous Innovation Center',
    desc: 'The HIVE Autonomous Innovation Center in Ventura County: coworking at Camarillo Airport, the Area 805 flight test range and Take Flight Fridays.',
    h1: 'The HIVE Autonomous Innovation Center',
    lede: 'The County of Ventura&rsquo;s center for autonomous systems: a coworking and event space at Camarillo Airport and Area 805, a 500-square-mile flight test range.',
    reviewed: 'December 2026', reviewedIso: '2026-12-14',
    note: 'Startup Ventura wrote this profile for founders. It is not the HIVE&rsquo;s own page, and the HIVE did not review it. The County of Ventura runs the HIVE at <a href="https://hive.venturacounty.gov/" target="_blank" rel="noopener">hive.venturacounty.gov</a>.',
    facts: [
      ['Name', 'HIVE Autonomous Innovation Center. The County also writes &ldquo;the HIVE&rdquo; and &ldquo;AIC.&rdquo;'],
      ['Run by', 'County of Ventura: the Economic Vitality Unit and the Department of Airports'],
      ['Place', 'Camarillo Airport, Camarillo, California'],
      ['Focus', 'Autonomous systems, drones, electric air taxis, dual-use and farm technology'],
      ['For', 'Startups and companies, defense and government partners, schools and workforce groups'],
      ['Weekly event', 'Take Flight Fridays, a networking series'],
      ['Website', '<a href="https://hive.venturacounty.gov/" target="_blank" rel="noopener">hive.venturacounty.gov</a>'],
    ],
    body: `<h2>The HIVE in brief</h2>
<p>The HIVE Autonomous Innovation Center is Ventura County&rsquo;s public center for companies that build autonomous systems. The County calls it the county&rsquo;s flagship public-private innovation infrastructure. It connects private companies, defense partners, schools and public agencies so they can develop, test and sell autonomous and dual-use technology.</p>
<p>The HIVE has two parts. One is a coworking and event space at Camarillo Airport. The other is Area 805, a block of airspace the Federal Aviation Administration (FAA) has authorized for test flights.</p>
<p>The County states the HIVE&rsquo;s mission as making Ventura County California&rsquo;s leading place for autonomous systems work. The County writes the name in capital letters, and its site does not say what the letters stand for.</p>
<h2>The coworking and event space</h2>
<p>The HIVE&rsquo;s workspace is at Camarillo Airport. The County describes it as a shared space for local entrepreneurs and a gathering point for the industry. Networking events, industry workshops and meetups for the defense sector take place there.</p>
<p>The HIVE&rsquo;s site does not list a street address, hours or desk prices. To ask about working from the space, booking it for an event or partnering with the center, use the contact form on the HIVE&rsquo;s site. The form covers coworking, events, partnerships and Area 805.</p>
<h2>Area 805, the flight test range</h2>
<p>Area 805 is 500 square miles of FAA-authorized airspace over Camarillo, Oxnard and the Ventura County coastline. Companies use it to test electric vertical takeoff and landing aircraft, known as eVTOL and planned for air taxi services, and uncrewed aircraft, which most people call drones.</p>
<p>The Ventura County Department of Airports operates the range through a partnership with the University of Alaska Fairbanks. The HIVE&rsquo;s site gives three steps for a company that wants to fly there:</p>
<ol>
<li>Send the County a Concept of Operations, a written plan for the flights. The Area 805 page lists the contacts.</li>
<li>Once that plan is approved, complete the Certificate of Authorization questionnaire and the Area 805 lease document.</li>
<li>The County sends the forms to the University of Alaska Fairbanks for final review and approval.</li>
</ol>
<p>The site says an FAA Certificate of Authorization for the range took effect on May 6 and gives fall 2026 as the date for full operation. It expects one to three autonomous flights a day. The County&rsquo;s April 2025 announcement put test flights at about 5 percent of daily activity at the airports.</p>
<h2>Take Flight Fridays and other events</h2>
<p>Take Flight Fridays is the HIVE&rsquo;s weekly networking series. The HIVE also hosts industry workshops and defense-sector meetups. Its events page says the calendar suits a startup looking for investors as well as an engineer looking for a community.</p>
<p>The events page on the HIVE&rsquo;s site carries the current calendar and the registration links. The site also has a form for HIVE news and event updates.</p>
<h2>Naval Base Ventura County and the defense link</h2>
<p>The HIVE&rsquo;s site ties the center to Naval Base Ventura County, which it describes as the only Navy installation in the world with three warfare centers. Part of the HIVE&rsquo;s role is to let the Navy present specific problems to industry, so a company can build for a need the Navy has named.</p>
<p>The County&rsquo;s April 2025 announcement named FutureLabs/Fathomwerx as the liaison for technology transfer between private companies and the base. FATHOMWERX, the innovation lab at the Port of Hueneme, has its own entry in <a href="ecosystem.html#accelerators">our guide</a>.</p>
<h2>Background and funding</h2>
<p>In April 2025 the County of Ventura announced a $550,000 Catalyst grant from Uplift Central Coast to plan an Advanced Air Mobility Innovation Center at the Camarillo and Oxnard airports, with a 500-square-mile flight test corridor. The grant came from Uplift Central Coast&rsquo;s $9 million Catalyst Predevelopment Funding Program. The County&rsquo;s Economic Vitality Unit received it with the Department of Airports.</p>
<p>Under that plan, the Economic Vitality Unit manages the center&rsquo;s programming. The Department of Airports provides the facilities and manages airspace testing. The Ventura County Community College District develops career pathways and workforce training. The HIVE&rsquo;s site describes the same pieces today: the workspace at Camarillo Airport and the Area 805 range.</p>
<p>The site names farming as a use for autonomous technology here and cites a $2.1 billion agricultural industry that covers nearly a quarter of the county&rsquo;s land. It lists the 2026 World Cup, the 2027 Super Bowl and the 2028 Los Angeles Olympics as events that will raise demand for this technology, and notes that Archer Aviation is the official air taxi provider for the 2028 Games.</p>
<h2>For a founder: four first steps</h2>
<ul>
<li><strong>Go to a Take Flight Friday.</strong> You meet the people who run the center and the companies around it. The events page has the next date.</li>
<li><strong>Ask about the workspace.</strong> Use the contact form to ask about coworking or to book the event space.</li>
<li><strong>Plan a test flight.</strong> If your company builds aircraft or drones, read the Area 805 page and start your Concept of Operations.</li>
<li><strong>Sign up for HIVE news.</strong> The form is on the HIVE&rsquo;s site.</li>
</ul>
<h2>The HIVE and Startup Ventura</h2>
<p>The HIVE and Startup Ventura are separate organizations. The County of Ventura runs the HIVE. Startup Ventura is a 501(c)(3) nonprofit that runs a free 12-week accelerator for Ventura County founders, with mentorship, workshops and a Demo Day, and it takes no tuition and no equity.</p>
<p>A founder who builds autonomous or dual-use technology can use both: the HIVE for workspace, the test range and the defense community, and <a href="program.html">Startup Ventura&rsquo;s program</a> for the accelerator. The first Startup Ventura cohort starts in Spring 2027, and ${AP.clause}.</p>`,
    faq: [
      ['What is the HIVE in Ventura County?', 'The HIVE Autonomous Innovation Center is the County of Ventura&rsquo;s center for companies that build autonomous systems. It has a coworking and event space at Camarillo Airport and a 500-square-mile flight test range called Area 805.'],
      ['Where is the HIVE Autonomous Innovation Center?', 'The coworking and event space is at Camarillo Airport in Camarillo, California. The HIVE&rsquo;s site does not list a street address or hours, so use the contact form on hive.venturacounty.gov before you visit.'],
      ['Who runs the HIVE?', 'The County of Ventura. Under the plan the County announced in April 2025, its Economic Vitality Unit manages the programming and its Department of Airports provides the facilities and manages airspace testing.'],
      ['What is Area 805?', 'Area 805 is 500 square miles of FAA-authorized airspace over Camarillo, Oxnard and the Ventura County coastline, used to test electric air taxis and drones. The Ventura County Department of Airports operates it through a partnership with the University of Alaska Fairbanks.'],
      ['How does a company get access to the Area 805 test range?', 'Send the County a Concept of Operations, a written plan for the flights. Once it is approved, complete the Certificate of Authorization questionnaire and the Area 805 lease document. The County then sends the forms to the University of Alaska Fairbanks for final approval. The Area 805 page on the HIVE&rsquo;s site has the forms and contacts.'],
      ['What are Take Flight Fridays?', 'Take Flight Fridays is the HIVE&rsquo;s weekly networking series at its space at Camarillo Airport. The events page on the HIVE&rsquo;s site lists the dates and registration links.'],
      ['Does the HIVE offer coworking?', 'Yes. The HIVE has a coworking and event space at Camarillo Airport. Its site does not publish prices or hours, so ask through the contact form.'],
      ['Is the HIVE part of Startup Ventura?', 'No. The County of Ventura runs the HIVE. Startup Ventura is a separate 501(c)(3) nonprofit that runs a free 12-week accelerator for Ventura County founders.'],
    ],
    sources: [
      ['HIVE Autonomous Innovation Center, home page', 'https://hive.venturacounty.gov/'],
      ['HIVE, About', 'https://hive.venturacounty.gov/about/'],
      ['HIVE, Area 805 test range', 'https://hive.venturacounty.gov/area-805-test-range/'],
      ['HIVE, Events', 'https://hive.venturacounty.gov/events-2/'],
      ['KEYT News, April 9, 2025: report on the $550,000 Catalyst grant', 'https://keyt.com/news/ventura-county/2025/04/09/ventura-county-secures-550000-grant-to-establish-advanced-air-mobility-innovation-center/'],
      ['County of Ventura Public Information Office release, in Vertical Magazine, April 14, 2025', 'https://verticalmag.com/press-releases/county-of-ventura-awarded-550000-catalyst-grant-to-establish-advanced-air-mobility-innovation-center/'],
    ],
    other: ['805-startups.html', '805 Startups, now Startmada'],
  },
  {
    file: '805-startups.html', slug: '805-startups', crumb: '805 Startups',
    orgName: 'Startmada (805 Startups)', site: 'https://www.805startups.com/',
    sameAs: ['https://www.805startups.com/', 'https://www.meetup.com/pro/startmada', 'https://www.linkedin.com/company/805startups'],
    title: '805 Startups (Now Startmada): Events and Membership',
    desc: '805 Startups, the founder community for Ventura and Santa Barbara counties, now runs as Startmada: VIP Lunch, mentor office hours, Meetup groups, membership.',
    h1: '805 Startups, now Startmada',
    lede: 'A founder community that has met in the 805 since 2016. It now uses the name Startmada, and its lunches, Meetup groups and website still carry the name 805 Startups.',
    reviewed: 'December 2026', reviewedIso: '2026-12-14',
    note: 'Startup Ventura wrote this profile for founders. It is not the group&rsquo;s own page, and the group did not review it. Its own site is <a href="https://www.805startups.com/" target="_blank" rel="noopener">805startups.com</a>.',
    facts: [
      ['Name', 'Startmada, formerly 805 Startups. Both names are in use.'],
      ['Since', '2016, according to its site'],
      ['Office', 'Westlake Village, inside Hub101'],
      ['Meets', 'Conejo Valley, Ventura, Santa Barbara and the San Fernando Valley, and online'],
      ['Monthly event', 'The VIP Lunch, on the third Friday'],
      ['Organizer', 'Gary Livingston'],
      ['Website', '<a href="https://www.805startups.com/" target="_blank" rel="noopener">805startups.com</a>'],
    ],
    body: `<h2>805 Startups in brief</h2>
<p>805 Startups is a community for founders, mentors, investors and the people who work with them. The name comes from 805, the telephone area code that Ventura and Santa Barbara counties share. Its site says it has run since 2016.</p>
<p>The group describes itself as a professional community that offers in-person and online support and connects peers and mentors across Southern California.</p>
<h2>Two names: 805 Startups and Startmada</h2>
<p>The group now calls itself Startmada. Its Meetup network page gives the reason in one line: 805 Startups rebranded to reflect its growth beyond the 805 region. None of the pages we read gives a date for the change.</p>
<p>Both names are in use. The website is still 805startups.com. The monthly lunch is still listed as the 805 Startups VIP Lunch. The Meetup groups carry both names, as in &ldquo;Startmada - Ventura Region (805 Startups).&rdquo; A search for either name leads to the same organization.</p>
<h2>Events</h2>
<p>The VIP Lunch takes place once a month, on the third Friday, and includes food and drinks. The count had reached 88 by November 2026: lunch number 88 took place on Friday, November 20, at noon in Westlake Village.</p>
<p>The group&rsquo;s calendar also lists:</p>
<ul>
<li>Office hours with mentors, online and in person</li>
<li>Tech Thirsty Tuesday, an evening meetup at The Stonehaus in Westlake Village</li>
<li>Workshops, speaker panels and fireside chats</li>
<li>Weekend incubators and innovation and growth fairs</li>
</ul>
<p>Its site says in-person events run across Santa Barbara, Ventura and Los Angeles counties. The Meetup pages also list events run by other organizers, which the group marks as third-party events.</p>
<h2>Meetup groups</h2>
<p>Startmada&rsquo;s Meetup network page shows 11 groups. These four showed the following member counts on December 14, 2026:</p>
<ul>
<li>Thousand Oaks and Simi Valley: 2,265 members</li>
<li>San Fernando Valley: 1,833 members</li>
<li>Santa Barbara: 1,463 members</li>
<li>Ventura: 1,244 members</li>
</ul>
<h2>The online community</h2>
<p>The group holds its online events on its own community site. Its home page lists a mentorship program, virtual workshops and office hours, a member directory, a space where members promote their work, and help with fundraising and deal flow.</p>
<h2>Membership</h2>
<p>Membership is paid and comes in two kinds. Online memberships give discounts on event tickets. Lunch Club memberships include tickets to the monthly VIP Lunch.</p>
<p>In December 2026 the group&rsquo;s membership page listed online plans at $5 and $10 a month and Lunch Club plans from $35 a month. Its Meetup pages mention a 60-day free trial for supporters and a lower starting price, so check the membership page for the current plans.</p>
<h2>Mentors, sponsors and partners</h2>
<p>Mentors volunteer. The group&rsquo;s home page asks a mentor for 90 minutes a quarter, and its mentor page lists a workshop, a group office hour and a peer support meeting each quarter.</p>
<p>The Meetup pages name four sponsors: Stradling Law, California Lutheran University, Hub101 and SoCal IP. A company can sponsor the VIP Lunch or the online events as an industry partner.</p>
<h2>People and place</h2>
<p>Gary Livingston organizes the Meetup groups. A testimonial on the group&rsquo;s site credits Alon Goren and Gary Livingston with founding it.</p>
<p>The group lists its office at 31416 Agoura Road, #105, in Westlake Village, inside Hub101. Hub101 is California Lutheran University&rsquo;s startup incubator and has its own entry in <a href="ecosystem.html#accelerators">our guide</a>.</p>
<h2>For a founder: four first steps</h2>
<ul>
<li><strong>Join the Meetup group nearest you.</strong> That puts the calendar in front of you.</li>
<li><strong>Go to a VIP Lunch.</strong> It is on the third Friday of the month in the Conejo Valley.</li>
<li><strong>Book an office hour.</strong> Mentors hold them online and in person.</li>
<li><strong>Offer your time.</strong> The site has a page for mentors and a page for industry partners.</li>
</ul>
<h2>805 Startups and Startup Ventura</h2>
<p>805 Startups and Startup Ventura are separate organizations. 805 Startups, now Startmada, is a membership community that holds events through the year and connects founders with peers and mentors.</p>
<p>Startup Ventura is a 501(c)(3) nonprofit that runs a free 12-week accelerator for Ventura County founders, with mentorship, workshops and a Demo Day, and it takes no tuition and no equity. A founder can use both. The first <a href="program.html">Startup Ventura cohort</a> starts in Spring 2027, and ${AP.clause}.</p>`,
    faq: [
      ['Is 805 Startups now Startmada?', 'Yes. The group&rsquo;s Meetup network page says 805 Startups rebranded as Startmada to reflect its growth beyond the 805 region. Both names are still in use: the website is 805startups.com and the monthly lunch is listed as the 805 Startups VIP Lunch.'],
      ['What is 805 Startups?', '805 Startups is a community for founders and mentors that has run since 2016, according to its site. It holds a monthly VIP Lunch, mentor office hours, workshops and online events, and it now uses the name Startmada.'],
      ['When is the 805 Startups VIP Lunch?', 'Once a month, on the third Friday, in the Conejo Valley. Lunch number 88 took place on Friday, November 20, 2026, at noon in Westlake Village. The group&rsquo;s Meetup and Eventbrite pages list the next date and tickets.'],
      ['Where is 805 Startups based?', 'The group lists its office at 31416 Agoura Road, #105, in Westlake Village, inside Hub101. Its events run across Santa Barbara, Ventura and Los Angeles counties and online.'],
      ['How much does 805 Startups membership cost?', 'In December 2026 the group&rsquo;s membership page listed online plans at $5 and $10 a month and Lunch Club plans from $35 a month. Its Meetup pages mention a 60-day free trial and a lower starting price, so check the membership page for current plans.'],
      ['Does 805 Startups have a group in Ventura?', 'Yes. The Meetup group &ldquo;Startmada - Ventura Region (805 Startups)&rdquo; showed 1,244 members on December 14, 2026. There are also groups for Thousand Oaks and Simi Valley, Santa Barbara and the San Fernando Valley.'],
      ['How do I become a mentor with 805 Startups?', 'The group&rsquo;s site has a mentor page. Its home page asks a mentor for 90 minutes a quarter, and the mentor page lists a workshop, a group office hour and a peer support meeting each quarter.'],
      ['Is 805 Startups part of Startup Ventura?', 'No. They are separate organizations. 805 Startups, now Startmada, is a membership community. Startup Ventura is a 501(c)(3) nonprofit that runs a free 12-week accelerator for Ventura County founders.'],
    ],
    sources: [
      ['805 Startups, home page', 'https://www.805startups.com/'],
      ['805 Startups, membership packages', 'https://www.805startups.com/membership-packages/'],
      ['805 Startups, mentor page', 'https://www.805startups.com/beamentor'],
      ['805 Startups, industry partner page', 'https://www.805startups.com/beapartner/'],
      ['Startmada network on Meetup', 'https://www.meetup.com/pro/startmada'],
      ['Meetup: Startmada - TO &amp; Simi Valley Region (805 Startups)', 'https://www.meetup.com/805-startups/'],
      ['Meetup: Startmada - Ventura Region (805 Startups)', 'https://www.meetup.com/startmadaventura/'],
      ['Meetup: Startmada - Santa Barbara Region (805 Startups)', 'https://www.meetup.com/startmadasb'],
      ['Meetup: Startmada - San Fernando Valley Region (805 Startups)', 'https://www.meetup.com/startmadasfv/'],
      ['Eventbrite: Startmada (formerly 805 Startups)', 'https://www.eventbrite.com/o/805-startups-9235202035'],
    ],
    other: ['hive-ventura-county.html', 'The HIVE Autonomous Innovation Center'],
  },
];
const ecoPlain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&amp;/g, '&').replace(/&nearr;/g, '').replace(/\s+/g, ' ').trim();
ECO_PROFILES.forEach((p) => page(p.file, {
  title: p.title,
  desc: p.desc,
  canonical: `${SITE}/${p.slug}`,
  ogType: 'article',
  crumbsTrail: [['Home', 'index.html'], ['Ecosystem Guide', 'ecosystem.html'], [p.crumb, '']],
  jsonld: [
    { '@context': 'https://schema.org', '@type': 'Article', headline: ecoPlain(p.title), description: ecoPlain(p.desc),
      datePublished: '2026-12-14', dateModified: p.reviewedIso,
      about: { '@type': 'Organization', name: p.orgName, url: p.site, sameAs: p.sameAs },
      author: { '@type': 'Organization', name: 'Startup Ventura', url: `${SITE}/` },
      publisher: { '@type': 'Organization', name: 'Startup Ventura', logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/logo-mark.png` } },
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}/${p.slug}` },
      isPartOf: { '@type': 'WebPage', '@id': `${ECO_URL}#webpage` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'Ecosystem Guide', item: ECO_URL },
      { '@type': 'ListItem', position: 3, name: p.crumb, item: `${SITE}/${p.slug}` } ] },
    { '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: ecoPlain(q), acceptedAnswer: { '@type': 'Answer', text: ecoPlain(a) } })) },
  ],
  body: pageHead('Ecosystem guide', p.h1, p.lede, true) +
    `<section class="section" style="padding-top:0"><div class="wrap wrap--narrow"><div class="eco-profile">
    <p class="eco-reviewed">Reviewed: ${p.reviewed} &middot; <a href="ecosystem.html#directory">Back to the guide</a> &middot; <a href="${p.site}" target="_blank" rel="noopener">Official site &nearr;</a></p>
    <p class="eco-note">${p.note}</p>
    <dl class="eco-facts">${p.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <div class="entry-content">${p.body}
<h2 id="questions">Questions people ask</h2>
<div class="faq">${p.faq.map(([q, a]) => `<details class="faq__item"><summary class="faq__q">${q}</summary><div class="faq__a"><p>${a}</p></div></details>`).join('')}</div>
<h2 id="sources">Sources</h2>
<p>We read these pages in ${p.reviewed}. Each statement above comes from one of them.</p>
<ul class="eco-sources">${p.sources.map(([label, url]) => `<li><a href="${url}" target="_blank" rel="noopener">${label}</a></li>`).join('')}</ul>
<p class="eco-reviewed">Something out of date? <a href="mailto:info@startupventura.com?subject=Ecosystem%20guide%20correction">Send a correction</a>. Also in the guide: <a href="${p.other[0]}">${p.other[1]}</a>.</p>
    </div>
    </div></div></section>` +
    `<section class="section section--pale"><div class="wrap">${headC('Building here?', 'Start with Startup Ventura.', 'A free accelerator, a workshop series, and a community built to keep Ventura County founders home.')}<div class="btn-row" style="margin-top:8px">${apply(AP.btn, 'btn--outline btn--lg')}<a class="btn btn--blue btn--lg" href="ecosystem.html">See the full guide</a></div></div></section>`,
}));

// ---------------------------------------------------------------------------
// COUNTY_POSTS: the short post behind each figure in COUNTY_STATS (Luke, 2026-12-28: "when people
// click into each of these we can have a blurb blog post that we can index as well on google").
// Indexed and in the sitemap, linked from the carousels and from each other, kept out of News.
// Every figure has a source at the foot of its post. Pay: BLS Quarterly Census of Employment and
// Wages, 2024 annual averages, private employers (approved by Luke, 2026-12-28). Tech is NAICS 3254,
// 334, 3364, 3391, 5132, 517, 518, 519, 5413, 5415 and 5417. Amgen is not in it: BLS files its
// campus as a corporate headquarters.
const COUNTY_POSTS = [
  {
    file: 'the-trade-desk-ventura.html', crumb: 'The Trade Desk',
    title: 'The Trade Desk: How a Global Ad Company Started in Ventura',
    desc: 'The Trade Desk was founded in Ventura in 2009, worked out of a city-run incubator, and grew to $2.9 billion in yearly revenue.',
    lede: 'It started in 2009 in an incubator behind City Hall. Fifteen years later investors valued it at more than $40 billion.',
    facts: [['Founded', '2009, by Jeff Green and Dave Pickles'], ['Headquarters', 'Ventura, California'], ['Revenue', '$2.9 billion in 2025'], ['Market value', '$58 billion at the end of 2024; $7.1 billion on December 8, 2026']],
    body: `<h2>What it does</h2>
<p>When you open a web page, companies often bid for the ad space while the page loads. The auction takes about a tenth of a second. The Trade Desk makes the software advertisers use to choose an ad and set a price. It works for the buyers of ads and leaves the sellers to others.</p>
<h2>How it started here</h2>
<p>The City of Ventura opened a startup incubator in early 2009 at 505 Poli Street, behind City Hall. The Trade Desk was one of about ten startups there in the first year. It raised about $2.5 million in 2010 and leased more space upstairs in the same city-owned building in 2011.</p>
<p>Revenue reached $44.5 million in 2014 and $113.8 million in 2015. The company went public on the Nasdaq in September 2016. In 2021 revenue passed $1 billion.</p>
<h2>Where it stands now</h2>
<p>The last two years have been harder. The market valued the company at about $58 billion at the end of 2024 and about $7 billion in December 2026. It joined the S&amp;P 500 in July 2025 and left in September 2026, the same month it cut about 575 jobs worldwide. Revenue in the third quarter of 2026 was $736 million, against $739 million a year earlier. Its headquarters is still in Ventura.</p>
<h2>What it shows founders</h2>
<p>The City gave a few startups cheap desks and a place to meet, and one of them became a company with billions in revenue. The incubator has since closed. You can read its history in our <a href="ecosystem.html">guide to the Ventura County startup ecosystem</a>.</p>`,
    sources: [
      ['The Trade Desk, third quarter 2026 results', 'https://www.thetradedesk.com/press-room/the-trade-desk-reports-third-quarter-2026-financial-results'],
      ['The Trade Desk, 2025 results (Business Wire, February 25, 2026)', 'https://www.businesswire.com/news/home/20260225420796/en/'],
      ['The Trade Desk, IPO prospectus, September 2016 (sec.gov)', ''],
      ['Market value by year (StockAnalysis)', 'https://stockanalysis.com/stocks/ttd/market-cap'],
      ['S&amp;P 500 membership and job cuts (PPC Land)', 'https://ppc.land/trade-desk-loses-s-p-500-seat-the-same-day-575-jobs-end/'],
      ['Interview with Jeff Green (socaltech, March 29, 2010)', ''],
    ],
  },
  {
    file: 'curri-ventura.html', crumb: 'Curri',
    title: 'Curri: The Ventura Startup That Delivers Construction Supplies',
    desc: 'Curri started in Ventura in 2018 after a two-hour talk with a plumber. It raised a $42 million Series B in 2023 and delivers in all 50 states.',
    lede: 'Two friends asked a plumber how delivery worked in his trade. He talked for two hours, and they built a company on his answer.',
    facts: [['Founded', '2018, by Matt Lafferty and Brian Gonzalez'], ['Headquarters', 'Ventura, California'], ['Series B', '$42 million, June 2023, led by Bessemer Venture Partners'], ['Team', '191 people, 41 of them in Ventura (March 2026)']],
    body: `<h2>What it does</h2>
<p>Curri delivers pipe, wire and other building supplies to job sites. Suppliers book a car, truck or flatbed when they need one, so they pay for fewer trucks of their own to sit idle.</p>
<h2>The plumber named Mike</h2>
<p>In 2018 a plumber named Mike was working on a bathroom at Brian Gonzalez&rsquo;s house. The founders asked him about delivery. He made $80 an hour, he said, and wanted to spend it finishing the job, not driving around for parts. Other tradespeople told them the same thing.</p>
<h2>How it grew</h2>
<p>Curri went through Y Combinator in the summer of 2019 and tested the service in Southern California. In May 2020 it opened in all 50 states. It raised $6 million in 2021 and $42 million in 2023, when it had 110 people. By March 2026 it had 191.</p>
<h2>Its tie to Startup Ventura</h2>
<p>Brian Gonzalez, Curri&rsquo;s co-founder and CTO, sits on the Startup Ventura board. So does Sean Herwaldt, a director at Curri. You can meet both on our <a href="about.html#board">board page</a>.</p>`,
    sources: [
      ['Curri raises $42 million (TechCrunch, June 6, 2023)', 'https://techcrunch.com/2023/06/06/curri-nabs-42m-for-its-construction-focused-last-mile-logistics-platform/'],
      ['Curri, Series B announcement', 'https://www.curri.com/article/expanding-logistics-platform-for-the-industrial-supply-chain'],
      ['Curri opens nationwide (TechCrunch, May 14, 2020)', 'https://techcrunch.com/2020/05/14/curri-rolls-out-nationwide-delivery-service-for-construction-materials-industry'],
      ['Longtime friends find niche in logistics (Pacific Coast Business Times, March 2, 2026)', 'https://www.pacbiztimes.com/2026/03/02/ccia-2026-longtime-friends-find-niche-in-logistics/'],
      ['Curri, About us page', ''],
      ['Curri raises $6 million (FreightWaves, April 2, 2021)', ''],
    ],
  },
  {
    file: 'sp-500-companies-ventura-county.html', crumb: 'S&amp;P 500 companies',
    title: 'S&amp;P 500 Companies in Ventura County: Amgen and Teledyne',
    desc: 'Two S&P 500 companies have headquarters in Ventura County: Amgen and Teledyne Technologies, both in Thousand Oaks. How each one got here.',
    lede: 'Two of the largest public companies in the country have their headquarters in Thousand Oaks. One of them started there with a staff of three.',
    facts: [['Amgen', 'Medicines. Thousand Oaks. $36.8 billion in 2025 revenue'], ['Teledyne', 'Sensors, cameras and instruments. Thousand Oaks. $6.1 billion in 2025 sales']],
    body: `<h2>Amgen</h2>
<p>Amgen opened in Thousand Oaks in 1980 with three people in a shared building. Its scientists tried many things: oil from shale, faster-growing chickens, a dye made by bacteria. Then the company chose medicine.</p>
<p>In 1983 a team led by Fu-Kuen Lin found the gene that tells the body to make red blood cells. That work led to Epogen, which the FDA approved in 1989 for kidney patients with anemia. Amgen now employs about 28,000 people around the world, and you can <a href="why-ventura-county.html#built-here">watch our short video on how it grew</a>.</p>
<h2>Teledyne Technologies</h2>
<p>Teledyne makes digital cameras and sensors, marine and environmental instruments, test equipment and defense electronics. It has been an independent public company since November 1999. Its head office is on Camino Dos Rios in Thousand Oaks.</p>
<h2>And The Trade Desk</h2>
<p>For 14 months the county had a third. <a href="the-trade-desk-ventura.html">The Trade Desk</a>, based in Ventura, joined the index in July 2025 and left it in September 2026.</p>`,
    sources: [
      ['Amgen history', 'https://www.amgen.com/about/amgen-history'],
      ['45 years of Amgen (April 2025)', 'https://www.amgen.com/stories/2025/04/45-years-of-amgen'],
      ['Amgen, 2025 results release, February 3, 2026', ''],
      ['Teledyne, 2025 annual report (PDF)', 'https://www.teledyne.com/en-us/investors/Documents/2025%20Teledyne%20Annual%20Report.pdf'],
      ['List of S&amp;P 500 companies (Wikipedia)', 'https://en.wikipedia.org/wiki/List_of_S%26P_500_companies'],
    ],
  },
  {
    file: 'tech-jobs-pay-ventura-county.html', crumb: 'Tech pay',
    title: 'What Tech Jobs Pay in Ventura County',
    desc: 'Tech jobs in Ventura County paid $132,833 on average in 2024, about twice the $67,707 average for all private jobs. What counts, and why it matters.',
    lede: 'The average tech job here paid $132,833 in 2024. The average private job paid $67,707.',
    facts: [['Tech jobs', '$132,833 average yearly pay'], ['All private jobs', '$67,707 average yearly pay'], ['Difference', 'About two to one'], ['Data', 'Federal payroll records for 2024, private employers']],
    body: `<h2>What counts as a tech job</h2>
<p>We added up the industries that design and build technology: drug makers, electronics, aerospace, medical devices, software, telecom, data services, engineering, computer systems design and research. The figures cover everyone on the payroll at those companies, from engineers to office staff.</p>
<p>Amgen is missing from the total. The federal data files its Thousand Oaks campus as a corporate headquarters, so its pay sits in another category.</p>
<h2>Why it matters here</h2>
<p>The median home in the county costs $975,000, and 19 percent of households can afford one (California Association of Realtors, second quarter of 2026). A job at the private average leaves most families far short of that.</p>
<p>Economist Enrico Moretti estimates that each new high-tech job supports about five more local jobs, from teachers to restaurant staff. A startup that hires ten people in Ventura can help many more stay.</p>
<h2>How we got the numbers</h2>
<p>The pay figures are our own analysis of the Quarterly Census of Employment and Wages from the U.S. Bureau of Labor Statistics. We divided total 2024 wages by average employment. An average runs higher than what a typical worker earns, because a few large salaries pull it up.</p>`,
    sources: [
      ['Quarterly Census of Employment and Wages (U.S. Bureau of Labor Statistics)', 'https://www.bls.gov/cew/'],
      ['California Association of Realtors, housing affordability, second quarter of 2026', ''],
      ['Enrico Moretti, The New Geography of Jobs, 2012', ''],
    ],
  },
  {
    file: 'ventura-county-population-jobs.html', crumb: 'People and jobs',
    title: 'Why People Are Leaving Ventura County, in Numbers',
    desc: 'In 2025, 5,027 more people left Ventura County for the rest of the U.S. than moved in, and job growth was zero. What the 2026 forecast says.',
    lede: 'In 2025, 5,027 more people left the county for other parts of the country than moved in. The number of jobs did not grow.',
    facts: [['Net moves out', '5,027 in 2025, up 17 percent from 2024'], ['Job growth', '0.0 percent in 2025 (early estimate)'], ['Population', 'About 828,500, below the 2016 peak'], ['Forecast', 'Jobs up 0.3 percent in 2026 and 0.9 percent in 2027']],
    body: `<h2>People</h2>
<p>Ventura County&rsquo;s population peaked in 2016 at about 850,000. It is now about 828,500. The gap between people moving out and people moving in from the rest of the country grew from 4,284 in 2024 to 5,027 in 2025. Economists at California Lutheran University expect the population to keep falling in 2026 and 2027.</p>
<h2>Jobs</h2>
<p>The county had 340,317 jobs in 2025. Education and health care held 59,908 of them, and without that one sector the county would have had its most jobs back in 2007.</p>
<h2>Housing</h2>
<p>The economists point to housing costs and a lack of opportunity. The median home price averaged $940,960 in 2025, and they expect it to pass $1 million in 2028.</p>
<h2>What could change it</h2>
<p>Pay has to catch up with housing, and <a href="tech-jobs-pay-ventura-county.html">tech jobs here pay about twice the private average</a>. Startup Ventura runs a free 12-week accelerator so founders can build those companies in Ventura County. The first cohort starts in Spring 2027. See <a href="accelerator.html">how the accelerator works</a>.</p>`,
    sources: [
      ['Ventura County Outlook and Forecast, February 2026 (Cal Lutheran Center for Economic Research and Forecasting)', 'https://clucerf.org/forecasts/'],
      ['Ventura County growth again forecast to be sluggish (Pacific Coast Business Times, February 24, 2026)', 'https://www.pacbiztimes.com/2026/02/24/ventura-county-growth-again-forecast-to-be-sluggish/'],
    ],
  },
];
COUNTY_POSTS.forEach((p) => page(p.file, {
  title: p.title, desc: p.desc, ogType: 'article',
  article: { published: '2026-12-28', author: 'Startup Ventura', section: 'Ventura County' },
  crumbsTrail: [['Home', 'index.html'], ['Why Ventura County', 'why-ventura-county.html'], [p.crumb, '']],
  jsonld: { '@context': 'https://schema.org', '@type': 'Article', headline: ecoPlain(p.title), description: ecoPlain(p.desc),
    datePublished: '2026-12-28', dateModified: '2026-12-28',
    author: { '@type': 'Organization', name: 'Startup Ventura', url: `${SITE}/` },
    publisher: { '@type': 'Organization', name: 'Startup Ventura', logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/logo-mark.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}/${p.file}` } },
  body: pageHead('Ventura County in numbers', p.title, p.lede, true) +
    `<section class="section" style="padding-top:0"><div class="wrap wrap--narrow"><div class="eco-profile">
    <dl class="eco-facts">${p.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <div class="entry-content">${p.body}
<h2 id="sources">Sources</h2>
<ul class="eco-sources">${p.sources.map(([label, url]) => `<li>${url ? `<a href="${url}" target="_blank" rel="noopener">${label}</a>` : label}</li>`).join('')}</ul>
<p class="eco-reviewed">Checked in December 2026. Company names belong to their owners and do not imply sponsorship.</p>
    </div></div></div></section>
    <section class="section section--pale"><div class="wrap">${headC('More on the county', 'Ventura County in numbers.')}${countyCarousel(COUNTY_STATS.filter(([f]) => f !== p.file))}</div></section>` +
    ctaBand('Give Ventura County&rsquo;s founders a reason to stay.', 'partner', { photo: 'phoneUp' }),
}));

page('why-ventura-county.html', {
  title: 'Why Ventura County', crumbsTrail: [['Home', 'index.html'], ['Why Ventura County', '']],
  body: pageHead('Why Ventura County', 'We raise and educate great people. Then we lose them.', 'Ventura County\'s affordability problem and its brain drain are one problem. High-growth companies fix both.') +
    `<section class="section section--pale grain"><div class="wrap">${head('The stakes', 'The case in three facts.')}<div class="stakes">
    <div class="stakes__beat"><div class="stakes__index" aria-hidden="true"></div><div><p class="stakes__sub">It is getting too expensive to stay.</p><p class="stakes__text">The median home costs <span class="fig">$975,000</span>. Only <span class="fig">19 percent</span> of households can afford it. <span class="stakes__src">C.A.R., Q2 2026</span></p></div></div>
    <div class="stakes__beat"><div class="stakes__index" aria-hidden="true"></div><div><p class="stakes__sub">So we are losing people, and getting older.</p><p class="stakes__text">The population is down <span class="fig">3.6 percent</span> since 2016. In 2025, <span class="fig">5,027</span> more people left than arrived. <span class="stakes__src">Cal Lutheran CERF, 2026</span></p></div></div>
    <div class="stakes__beat"><div class="stakes__index" aria-hidden="true"></div><div><p class="stakes__sub">High-growth companies are the fix.</p><p class="stakes__text">Each new high-tech job supports about <span class="fig">five</span> more local jobs. <span class="stakes__src">Moretti, 2012</span></p></div></div></div></div></section>
    ${filmBand('why', `The commute &middot; ${FILM_COMMUTER.length} video`, '82,461 people leave Ventura County to go to work.', 'That is one in five of the workers who live here, and 66,180 of them work in Los Angeles County. Companies hire where they grow. In 70 seconds: how founders who build here can bring some of those jobs closer to home. <span class="film-band__src">U.S. Census Bureau, American Community Survey, 2016 to 2020, via California EDD</span>', FILM_COMMUTER)}
    <section class="section"><div class="wrap">${headC('The forecast', 'Cal Lutheran\'s economists see slow growth and more departures.')}<div class="entry-content" style="margin-top:0;max-width:72ch"><p>Health care is the only sector that has added jobs since 2007, and it pays 21 percent below the county average. The people leaving are mostly under 40 with incomes of $50,000 to $150,000; the people arriving are mostly over 65. Housing is the constraint. <span class="stakes__src">Cal Lutheran CERF, February 2026; KCLU</span></p><p><a class="card__link" href="ventura-county-population-jobs.html">See the numbers on people and jobs</a></p></div></div></section>
    <section class="section section--pale" id="built-here"><div class="wrap">${headC('Built here', 'Companies that grew up in Ventura County.', 'Each started small and grew here. These short videos show how.')}${scaledCards('why-built-here')}<p class="company-row__note">Videos by Startup Ventura. They do not imply sponsorship by the companies.</p></div></section>
    <section class="section"><div class="wrap">${headC('The opportunity', 'We can keep our best people here.')}${eventPhoto('fullRoom', { cls: 'why-photo', sizes: '(max-width:1200px) 92vw, 1048px' })}<figure class="testimonial testimonial--feature"><span class="testimonial__mark" aria-hidden="true">&ldquo;</span><blockquote class="testimonial__quote">Luke and the team are building something from the ground up by bringing together education, capital, entrepreneurs, and government to create the kind of community where founders can actually succeed, where local innovation drives local jobs and we stop losing our best people to other cities.</blockquote><figcaption class="testimonial__attr">Rob Russel</figcaption></figure></div></section>` +
    ctaBand('Give Ventura County&rsquo;s founders a reason to stay.', 'partner', { photo: 'phoneUp' }),
});

// IMPACT
page('impact.html', {
  title: 'Impact', crumbsTrail: [['Home', 'index.html'], ['Impact', '']],
  body: pageHead('Impact', 'Funding to date, and the outcomes we will report.', 'Funding to date, the outcomes we will publish for every cohort, and what your gift covers.') +
    visionTimeline(A) +
    `<section class="section section--pale"><div class="wrap">${headC('Traction to date', 'Funding and support so far.')}${statGrid(PROGRESS_STATS)}
    <div class="impact-photos">${eventStrip(['listeningCrowd', 'tableTalk', 'closeTalk'])}</div>
    <div class="entry-content" style="margin-top:32px;max-width:72ch"><p>The first Annual Benefit, in November 2025, brought 75 supporters and raised $17,000. A year later more than 100 people came.</p><p>Candid awarded Startup Ventura its 2026 Platinum Seal of Transparency, the highest seal it grants. Programming is free for founders: no tuition and no equity. Contributions pay for the workshop series, the Spring 2027 cohort, and the mentors, events and investor introductions around them.</p></div></div></section>
    <section class="section"><div class="wrap wrap--narrow">${head('What we will report, and when', 'Five numbers for every cohort, once a year.')}<div class="entry-content" style="margin-top:0"><p>Starting with the Spring 2027 cohort, this page will publish actual outcomes: founders served, companies launched in Ventura County, jobs created at graduation and at 12 months, follow-on capital raised, and founders who remain in Ventura County. Reports go to every public and philanthropic partner once a year.</p><p></p></div></div></section>
    <section class="section section--pale" id="gift"><div class="wrap">${headC('Your gift', 'See what your gift does.', 'Choose an amount. The bar shows what it covers in the 12-week accelerator.')}${giftCalc('impact')}</div></section>
    <section class="section" id="model"><div class="wrap wrap--narrow">${head('Planning model (projection)', 'The long view, for funders who want the full model.')}<div class="entry-content" style="margin-top:0"><p>Our planning model projects program cost, companies, jobs and revenue over the years ahead. It is a model, not a report. Its figures follow from the assumptions you set, and they are not results or guarantees.</p><p><a class="btn btn--outline" href="${A}/impact-calculator.html" target="_blank" rel="noopener" data-cta="impact-model" data-cta-location="impact-model">Open the planning model</a></p></div></div></section>` +
    ctaBand('Give Ventura County&rsquo;s founders a reason to stay.', 'partner', { photo: 'phoneUp' }),
});

// GIVE: the guided page (2026-12-15). A dark stage with one question a screen, in the keynote look;
// Luke picked the version with the benefit photo. It has its own stylesheet and script
// (give-stage.css, give-stage.js) and its own shell (page() with stage: true): no site header,
// footer, newsletter or pop-up. Each screen is a section with its own address, /give#ways and so on.
// Without JavaScript every screen shows in order. Rules for editing it:
//   - Coral (gs-btn--give, gs-tile--give) is for giving money, and nothing else.
//   - Two choices at most before a donation form. That is why the two card buttons sit on #ways.
//   - Real donation links carry data-cta="give". Steps inside the page carry data-cta="give-step",
//     so the count of clicks to a donation form stays what it was.
//   - The levels come from `tiers`, as on /partner-foundations. Legacy has no form button: $25,000 is
//     above the limits of both Zeffy and Stripe.
const gsArrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const gsTile = (t, d, href, loc, cls = '') => `<li><a class="gs-tile${cls}" href="${href}" data-cta="give-step" data-cta-location="${loc}"><b>${t}</b><span>${d}</span>${gsArrow}</a></li>`;
const gsOut = (label, href, loc, cls = 'gs-btn gs-btn--give') => `<a class="${cls}" href="${href}" target="_blank" rel="noopener" data-cta="give" data-cta-location="${loc}">${label}<span class="gs-sr"> (opens in a new tab)</span></a>`;
const gsNow = (loc) => `<a class="gs-btn gs-btn--give" href="#ways" data-cta="give-step" data-cta-location="${loc}">Give now</a>`;
const gsLuke = '<a href="mailto:luke@startupventura.com">luke@startupventura.com</a>';
const GS_ZEFFY_NOTE = 'Opens Zeffy, our donation processor, in a new tab. Zeffy suggests an optional contribution to itself at checkout, which you can change.';
// One benefit photo a screen, never the same one twice (page() checks). kind is where it sits on a
// wide window: tall (beside the heading, tiles under it), short (above a long screen) or side (down
// the right, beside a panel). focus and phone are the CSS object-position the crop holds on to.
// width and top move the photo on a wide window, to keep faces clear of the heading and the caption.
// give-stage.js shows a screen's photo with its screen, and loads it then and not before.
const GS_PHOTOS = {
  welcome: { key: 'laughing', kind: 'tall', focus: '66% 22%', phone: '58% 0' },
  ways: { key: 'stringLightLaugh', kind: 'short', focus: '30% 0', phone: '60% 30%', width: '42%', top: '34px' },
  fund: { key: 'closeTalk', kind: 'side', focus: '11% 50%', phone: '40% 30%' },
  check: { key: 'tableGroup', kind: 'side', focus: '92% 50%', phone: '80% 20%', top: '44px' },
  other: { key: 'lukeWindow', kind: 'side', focus: '40% 50%', phone: '50% 30%' },
  levels: { key: 'tableTalk', kind: 'tall', focus: '50% 30%', phone: '50% 30%' },
  'for-me': { key: 'smilingCrowd', kind: 'short', focus: '50% 36%', phone: '45% 40%', top: '44px' },
  'for-business': { key: 'listeningCrowd', kind: 'short', focus: '50% 30%', phone: '60% 40%', top: '56px' },
  learn: { key: 'pizzaCrowd', kind: 'tall', focus: '60% 40%', phone: '55% 30%' },
  gift: { key: 'fullRoom', kind: 'side', focus: '55% 50%', phone: '45% 40%', width: '43%' },
  measure: { key: 'barWide', kind: 'short', focus: '50% 40%', phone: '50% 40%', top: '44px' },
};
const gsPhoto = (id, photos = GS_PHOTOS) => { const { key, kind, focus, phone, width, top } = photos[id]; const first = id === 'welcome'; return `<figure class="gs-photo gs-photo--${kind}${first ? ' is-on' : ''}" data-for="${id}" style="--focus:${focus};--focus-phone:${phone}${width ? `;--w:${width}` : ''}${top ? `;--top:${top}` : ''}"${first ? '' : ' hidden'}>${eventImg(key, { sizes: `(max-width:820px) 84vw, ${kind === 'side' ? 75 : 64}vw`, eager: first })}<figcaption>${EVENT_CAPTION}</figcaption></figure>`; };
// id: its address. up: the screen Back falls back to when there is no earlier screen in this visit.
const gsScreen = (id, up, title, inner, { lead = '', long = false, h = 2 } = {}) => `<section class="gs-screen${long ? ' gs-screen--long' : ''}" id="${id}" data-screen="${id}" data-up="${up}" data-photo="${GS_PHOTOS[id].kind}" aria-labelledby="gs-${id}">
  <div class="gs-head"><h${h} class="gs-h${h === 2 ? ' gs-h--q' : ''}" id="gs-${id}" tabindex="-1">${title}</h${h}>${lead ? `<p class="gs-lead">${lead}</p>` : ''}</div>
  ${inner}
</section>`;
const gsLevels = (who) => `<div class="gs-levels">${tiers.map(([n, a, legacy, bs]) => { const key = `tier-${n.toLowerCase()}${who === 'business' ? '-business' : ''}`; return `<article class="gs-level${legacy === true ? ' gs-level--top' : ''}"><h3>${n}</h3><p class="gs-amount">${a}</p><p class="gs-covers">${giftCovers(+a.replace(/\D/g, ''))}</p><ul>${bs.map((b) => `<li${b.startsWith('Everything') ? ' class="is-all"' : ''}>${b}</li>`).join('')}</ul><div class="gs-level__go">${legacy ? `<a class="gs-btn gs-btn--quiet" ${talkAttrs(`${n} gift to Startup Ventura`)} data-cta="give-step" data-cta-location="${key}-talk">Talk with Luke about this level${talkNewTab('gs-sr')}</a>${LUKE_BOOKING ? `<a class="gs-link" href="${lukeMail(`${n} gift to Startup Ventura`)}" data-cta="give-step" data-cta-location="${key}-email">Or email Luke</a>` : ''}` : `${gsOut('Give at this level', ZEFFY, key)}${gsOut(`Give ${a} by card`, STRIPE_GIVE, `${key}-card`, 'gs-link')}`}</div></article>`; }).join('')}</div>
  <div class="gs-notes"><p><strong>Paying by card?</strong> &ldquo;Give at this level&rdquo; opens Zeffy, which takes gifts of $1,000 and more by bank transfer, check or donor-advised fund. It suggests an optional contribution to itself, which you can change. The card link opens our Stripe donation page, where you type the amount.</p><p><strong>Fees.</strong> Zeffy charges us nothing. Stripe keeps 2.2% plus 30 cents of most card gifts, its nonprofit rate: $22.30 of a $1,000 gift. You receive a tax receipt either way.</p>${who === 'business' ? `<p><strong>For organizations.</strong> Read <a href="partner.html">how partners work with us</a> or <a href="partner-foundations.html">the case for foundations and corporate giving</a>, or write to Luke Erickson, Executive Director, at ${gsLuke}.</p>` : `<p><strong>Questions?</strong> Write to Luke Erickson, Executive Director, at ${gsLuke}.</p>`}<p><strong>Gifts of any size are welcome.</strong> <a href="#ways" data-cta="give-step" data-cta-location="${who}-any-size">Choose how to give</a>, or <a href="#measure" data-cta="give-step" data-cta-location="${who}-measure">see what your amount covers</a>.</p>${who === 'me' ? `<p><strong>Planning a gift in your will or estate?</strong> Read about <a href="legacy-giving.html" data-cta="give-step" data-cta-location="me-legacy">legacy gift planning</a> and request a meeting.</p>` : ''}</div>`;
const giveStage = () => `<a class="gs-skip" href="#main">Skip to content</a>
<div class="gs" data-at="welcome">
${Object.keys(GS_PHOTOS).map((id) => gsPhoto(id)).join('\n')}
<header class="gs-top"><a class="gs-logo" href="index.html"><img src="${A}/img/logo-white-notag.png" alt="Startup Ventura, home"></a><div class="gs-top__end"><a class="gs-ctl" href="#welcome" data-back hidden>Back</a><a class="gs-ctl gs-ctl--x" href="index.html" data-close aria-label="Close and leave the Give page"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></a></div></header>
<main class="gs-main" id="main">
${gsScreen('welcome', '', 'Thank you for considering <span class="gs-grad">a gift.</span>', `<ul class="gs-tiles gs-tiles--4">${gsTile('Give now', 'Card, check or donor-advised fund', '#ways', 'welcome-give-now', ' gs-tile--give')}${gsTile('See what your gift does', 'Try any amount, from $100 to $100,000+', '#measure', 'welcome-measure')}${gsTile('See giving levels', `From ${tiers[0][1]} to ${tiers[tiers.length - 1][1]}`, '#levels', 'welcome-levels')}${gsTile('Learn what we do', 'Our program and our impact', '#learn', 'welcome-learn')}</ul>
  <div class="gs-foot"><p class="gs-straight">${gsOut('Go straight to the donation form', ZEFFY, 'give-straight', 'gs-link')} <span>Opens Zeffy, our donation processor, in a new tab.</span></p><p class="gs-straight"><a class="gs-link" href="legacy-giving.html" data-cta="give-step" data-cta-location="welcome-legacy">Plan a gift in your will or estate</a> <span>Legacy gift planning, with a meeting if you want one.</span></p><p class="gs-small">501(c)(3) nonprofit. EIN 39-2204612. Gifts are tax-deductible to the extent allowed by law.${HOLIDAY ? ` <span data-until="${HOLIDAY_UNTIL_MS}">Gifts made by December 31 count toward this tax year.</span>` : ''}</p></div>`, { h: 1, lead: 'Startup Ventura helps founders build their companies in Ventura County. What would you like to do?' })}
${gsScreen('ways', 'welcome', 'How would you like to give?', `<div class="gs-card"><h3>Credit card</h3><div class="gs-card__pair"><div>${gsOut('Under $1,000', ZEFFY, 'ways-card-zeffy')}<p>Opens Zeffy. It charges us nothing, and suggests an optional contribution to itself that you can change.</p></div><div>${gsOut('$1,000 to $10,000', STRIPE_GIVE, 'ways-card-stripe')}<p>Opens Stripe, where you type the amount. It keeps 2.2% plus 30 cents of most card gifts, its nonprofit rate: $22.30 of a $1,000 gift.</p></div></div><p class="gs-card__more">Each opens in a new tab, and you receive a tax receipt either way. For a card gift above $10,000, write to Luke Erickson, Executive Director, at ${gsLuke}.</p></div>
  <ul class="gs-tiles">${gsTile('Donor-advised fund', 'Gifts of $1,000 or more', '#fund', 'ways-fund')}${gsTile('Check', 'By mail', '#check', 'ways-check')}${gsTile('Another way', 'Bank transfer, stock, employer match or your will', '#other', 'ways-other')}</ul>`)}
${gsScreen('fund', 'ways', 'Give from your donor-advised fund.', `<div class="gs-panel"><p>Recommend a grant of $1,000 or more to:</p><dl class="gs-facts"><dt>Legal name</dt><dd>Startup Ventura</dd><dt>EIN</dt><dd>39-2204612</dd></dl><p>You can also start on our Zeffy form. Enter $1,000 or more, then choose Donor-advised fund.</p><p class="gs-act">${gsOut('Open the Zeffy form', ZEFFY, 'fund-zeffy')}</p><p class="gs-small">${GS_ZEFFY_NOTE}</p></div>`)}
${gsScreen('check', 'ways', 'Give by check.', `<div class="gs-panel"><dl class="gs-facts"><dt>Payable to</dt><dd>Startup Ventura</dd><dt>Mail to</dt><dd><address>Startup Ventura<br>101 N Ashwood Ave, Apt 1012<br>Ventura, CA 93003</address></dd></dl><p>Include your name and email address with the check. Questions? Write to Luke Erickson, Executive Director, at ${gsLuke}.</p></div>`)}
${gsScreen('other', 'ways', 'Another way to give.', `<div class="gs-panel"><h3>Bank transfer</h3><p>Our Zeffy form takes gifts from a US bank account. Enter your amount, then choose the bank option.</p><p class="gs-act">${gsOut('Open the Zeffy form', ZEFFY, 'other-bank-zeffy')}</p><p class="gs-small">${GS_ZEFFY_NOTE}</p><h3>Stock</h3><p>Write to Luke Erickson, Executive Director, at ${gsLuke} before you transfer any shares.</p><h3>Employer match</h3><p>Ask your employer whether it matches charitable gifts. Our legal name is Startup Ventura, and our EIN is 39-2204612.</p><h3>A gift in your will or estate</h3><p>You can name Startup Ventura in your will or trust, or on a beneficiary form. <a href="legacy-giving.html" data-cta="give-step" data-cta-location="other-legacy">Read about legacy gift planning</a> and request a meeting with Luke Erickson, Executive Director.</p></div>`)}
${gsScreen('levels', 'welcome', 'Who is this gift from?', `<ul class="gs-tiles gs-tiles--2">${gsTile('Me or my family', 'Recognition for a personal gift', '#for-me', 'levels-me')}${gsTile('A business or foundation', 'Recognition for an organization', '#for-business', 'levels-business')}</ul>`)}
${gsScreen('for-me', 'levels', 'Lead the inaugural cohort.', gsLevels('me'), { long: true, lead: 'The Founder&rsquo;s Circle recognizes the people who fund the Spring 2027 cohort. Each level includes everything before it.' })}
${gsScreen('for-business', 'levels', 'Put your organization behind the inaugural cohort.', gsLevels('business'), { long: true, lead: 'The Founder&rsquo;s Circle recognizes the companies and foundations that fund the Spring 2027 cohort. Your logo joins the donor wall at Principal and the Demo Day signage at Visionary.' })}
${gsScreen('learn', 'welcome', 'What would you like to know?', `<ul class="gs-tiles">${gsTile('Our impact', 'Funding to date and what we will report', 'impact.html', 'learn-impact')}${gsTile('The program', 'The accelerator and the workshops', 'program.html', 'learn-program')}${gsTile('Where your gift goes', 'What you pay for', '#gift', 'learn-gift')}</ul><p class="gs-act">${gsNow('learn-give-now')}</p>`)}
${gsScreen('measure', 'welcome', 'See what your gift <span class="gs-grad">does.</span>', giftCalc('give', { ways: '#ways', dark: true }), { long: true })}
${gsScreen('gift', 'learn', 'Your gift funds our <span class="gs-grad">inaugural founder cohort.</span>', `<div class="gs-panel gs-panel--plain"><p class="gs-lead">It pays for the Spring 2027 cohort: mentors, workshops, Demo Day and the staff who run them.</p><p><strong>What we report to donors.</strong> Founders served, companies launched, jobs created, follow-on capital raised, and founders who remain in Ventura County, published once a year starting with the Spring 2027 cohort.</p><p>Your gift sits alongside funding approved by the City of Ventura and a $10,000 grant from The Foundation of Ventura County Credit Union. Candid awarded Startup Ventura its 2026 Platinum Seal of Transparency.</p><p class="gs-act">${gsNow('gift-give-now')}</p><p><a class="gs-link" href="#measure" data-cta="give-step" data-cta-location="gift-measure">See what your gift does</a></p></div>`)}
</main></div>`;
page('give.html', { title: 'Give', stage: true, body: giveStage() });

// DONOR WALL — data-driven recognition page (linked from the footer
// only, intentionally not in the top nav). To add a donor: one quoted name in the
// matching tier array below (mirror inc/helpers.php sv_donors()).
const donors = {
  // Tier placement = lifetime giving vs the current tier amounts
  // (sourced from the CRM's received donations, 2026-07-02).
  Legacy: [],
  Visionary: [],
  Principal: ['Brian Gonzalez', 'Brent Stig-Kraus'],
  Catalyst: ['Doug Halter'],
  // Every donor, any amount — the "thank you" name wall (dot-separated),
  // alphabetized by last name.
  all: ['June Dubreuil', 'Victoria Erickson', 'Lynda Girtsman', 'Daniel Gober', 'Brian Gonzalez', 'Doug Halter', 'Sean Herwaldt', 'Sevastian Juarez', 'Anne King', 'Michael Panesis', 'Curtis Rogers', 'Genevieve Sasseville', 'Brent Stig-Kraus', 'Jessica Toren', 'Jeremy Wells'],
  partners: ['City of Ventura &middot; Economic Development', 'Ventura Chamber of Commerce', 'Ventura County Credit Union', 'Santa Cruz Market'],
};
page('donor-wall.html', {
  title: 'Donor Wall', crumbsTrail: [['Home', 'index.html'], ['Donor Wall', '']],
  desc: "The donors and community partners funding Startup Ventura's inaugural Spring 2027 cohort, listed in one place.",
  canonical: `${SITE}/donor-wall`,
  body: pageHead('Donor wall', 'The people funding what founders build here.', 'Every donor to the inaugural Spring 2027 cohort is listed here.', false, { photo: 'hug' }) +
    `<section class="section section--tight"><div class="wrap">${MEAD_QUOTE}</div></section>
    <section class="section section--pale"><div class="wrap">${headC('Our donors', 'Every gift, every name.')}${donors.all.length ? `<ul class="donor-wall-list">${donors.all.map((n) => `<li class="donor-wall__name donor-wall__name--l${donors.Legacy.includes(n) || donors.Visionary.includes(n) ? 4 : donors.Principal.includes(n) ? 3 : donors.Catalyst.includes(n) ? 2 : 1}">${n}</li>`).join('')}</ul>` : `<p class="donor-all__empty center">Every donor&rsquo;s name is listed here. <a href="give.html">Yours belongs on this wall</a>.</p>`}<div class="btn-row" style="margin-top:36px"><a class="btn btn--outline" href="give.html">Join the Founder&rsquo;s Circle</a></div></div></section>
    <section class="section"><div class="wrap">${head('Founding supporters', 'The partners who got this started.', 'Public and community partners whose early support launched Startup Ventura.')}<ul class="donor-partners">${donors.partners.map((p) => `<li>${p}</li>`).join('')}</ul></div></section>` +
    ctaBand('Put your name behind Ventura County&rsquo;s founders.', 'none', { photo: 'fullRoom' }),
});

// 83 PALM — ARCHIVED (2026-10-25, per Luke). The concept page, its footer link,
// and its /explore/83-palm route are all off. Set ARCHIVE_83_PALM = false to
// republish (and restore the footer link + netlify.toml route by hand). The 3D
// render asset stays in assets/explore/83-palm/ untouched.
const ARCHIVE_83_PALM = true;
if (!ARCHIVE_83_PALM) page('explore-83-palm.html', {
  title: '83 Palm Street · Coworking Concept',
  robots: 'noindex, nofollow',
  desc: "An interactive concept study for Startup Ventura's future coworking and accelerator home at 83 Palm St, Ventura.",
  body: `<section class="section"><div class="wrap"><header class="page-head"><p class="eyebrow eyebrow--flag">Concept study</p><h1 class="display">83 Palm Street &middot; Coworking Concept</h1><p class="lede">An interactive concept study for Startup Ventura&rsquo;s future coworking and accelerator home in the former American Legion hall, modeled from the original 1948 Kenneth H. Hess drawings. Drag to orbit, scroll to zoom, keys 1 to 8 for saved views.</p></header>
  <iframe src="${A}/explore/83-palm/render.html" title="83 Palm 3D concept" style="width:100%; height:85vh; border:0; border-radius:12px;" allowfullscreen loading="lazy"></iframe>
  <p class="muted" style="margin-top:14px;font-size:14px">Concept only. Dimensions approximate from the 1948 drawings. Best experienced on desktop.</p>
  </div></section>`,
});

// PARTNER
page('partner.html', {
  title: 'Partner', crumbsTrail: [['Home', 'index.html'], ['Partner', '']],
  body: pageHead('Partner', 'Partner with us to keep founders, jobs and the tax base here.', 'Cities, county offices, foundations, and companies all have a stake in keeping Ventura County&rsquo;s founders building here.', true, { photo: 'bar' }) +
    `<section class="section"><div class="wrap wrap--narrow"><div class="entry-content">
    <p>Cities and county offices invest in economic development outcomes: keeping founders, jobs, and the tax base local, the way the City of Ventura did when it approved funding through its Economic Development department. Foundations and corporate partners fund and sponsor the programming itself, from the free workshop series to the Spring 2027 accelerator cohort, with recognition through our Founder&rsquo;s Circle levels. Either way, your funding pays for programming. The team is small and the accelerator charges founders nothing.</p>
    <p class="muted">Startup Ventura is a 501(c)(3) public charity founded in 2025. EIN 39-2204612. Candid Platinum Seal of Transparency, 2026. Partnerships and sponsorship: <a href="mailto:sponsor@startupventura.com">sponsor@startupventura.com</a>. Cities and the County: <a href="mailto:luke@startupventura.com">luke@startupventura.com</a>. Organizations and founders outside the United States: see the <a href="soft-landing.html">soft landing page</a>.</p>
    </div></div></section>
    <section class="section section--tight"><div class="wrap">${partnerRow()}</div></section>
    <section class="section section--pale"><div class="wrap">${headC('Two cases', 'Pick the one written for you.')}<div class="card-grid card-grid--2">${card('partner-cities-county.html', 'Cities and the County', 'For Cities &amp; County', 'The ask: fund reserved cohort seats for founders from your jurisdiction and receive the outcomes once a year. The City of Ventura approved funding through its Economic Development department in 2025.', 'Read the case')}${card('partner-foundations.html', 'Philanthropy &amp; corporate', 'For Foundations &amp; Corporate Giving', 'The grant and sponsorship case, tied to the Founder&rsquo;s Circle levels.', 'Read the case')}</div></div></section>` +
    bandWith(ctaBand('Fund the founders who will build companies here.', 'partner', { photo: 'phoneUp' }), `${give('band', 'btn--lg')}<a class="btn btn--ghost" href="mailto:sponsor@startupventura.com" data-cta="partner" data-cta-location="band">Email the partnerships team</a>`),
});

// PARTNER - CITIES & COUNTY
// The board on this page (2026-12-29, Luke: "the board you can almost miss the text is so small and
// no visuals"): the same profile cards as the home page, in place of one paragraph of names. These
// lines are that paragraph's own wording, one per director; anyone not listed gets the first
// sentence of their bio.
const CITY_BOARD_LINES = {
  'Brent Stig-Kraus': 'Senior revenue executive and former Chief Revenue Officer of SevenRooms, acquired by DoorDash.',
  'Brian Gonzalez': 'Co-Founder and CTO of Curri, a Y Combinator company backed by Bessemer Venture Partners.',
  'Sean Herwaldt': 'Director at Curri and former Global Supply Manager at SpaceX.',
};
page('partner-cities-county.html', {
  title: 'For Cities & County', crumbsTrail: [['Home', 'index.html'], ['Partner', 'partner.html'], ['For Cities & County', '']],
  desc: 'Startup Ventura asks Ventura County cities and the County to fund reserved accelerator seats for their founders, and reports the outcomes every year.',
  body: pageHead('For cities &amp; county', 'Fund seats for your founders. We report what they build.', 'Startup Ventura asks Ventura County cities and the County to fund reserved accelerator seats for founders from their jurisdiction, then reports what those founders build.', true, { photo: 'speakerC', caption: `Mayor Doug Halter, ${EVENT_CAPTION}` }) +
    `<section class="section section--pale"><div class="wrap wrap--narrow">${head('The ask', 'Fund reserved cohort seats for founders from your jurisdiction.')}<div class="entry-content" style="margin-top:0">
    <p>In 2025 the City of Ventura approved funding for Startup Ventura through its Economic Development department.</p>
    <p>What a partnership includes:</p>
    <ul><li>Reserved cohort seats for founders based in your city or district.</li><li>A written outcomes report on the founders you funded, once a year.</li><li>Recognition as a public partner on this site and in program materials.</li></ul>
    <p>We set amounts and terms with each agency. <a href="#session">Request a working session</a> and we will bring the numbers for your jurisdiction. <a href="${A}/docs/startup-ventura-brief-cities-county.pdf" download>Download the one-page brief (PDF)</a>, written to attach to a staff report.</p>
    </div></div></section>
    ${filmBand('cities', `Three questions &middot; ${FILM_CITY.length} video`, 'Three questions to ask a city about its startups.', 'Can you name the founders you chose this year? Can you say what each company needed, and who delivered it? Can you count the companies that grew and stayed? In 68 seconds: how we built Startup Ventura to answer yes to all three, and the five numbers we report once a year.', FILM_CITY)}
    <section class="section"><div class="wrap wrap--narrow">${head('What you will be able to measure', 'Five numbers, reported once a year.')}<div class="entry-content" style="margin-top:0">
    <p>Startup Ventura will report these numbers for every cohort, starting with the Spring 2027 cohort:</p>
    <ul><li>Founders served, by city of residence or company address.</li><li>Companies launched or incorporated in Ventura County.</li><li>Jobs created at cohort companies, counted at graduation and at 12 months.</li><li>Follow-on capital raised by cohort companies.</li><li>Founders who remain in Ventura County after the program.</li></ul>
    <p>Reports go to each public partner and are posted on the <a href="impact.html">Impact page</a>.</p>
    </div></div></section>
    <section class="section section--pale"><div class="wrap">${headC('Progress and funding', 'What we have done, and who has funded it.')}${statGrid(PROGRESS_STATS)}<p class="muted center" style="margin-top:24px;max-width:72ch">The 12-week program is designed with national accelerator brands like Plug and Play. Donors and sponsors fund the rest through the <a href="give.html">Founder&rsquo;s Circle</a>.</p></div></section>
    <section class="section"><div class="wrap">${headC('Who is already at the table', 'Partners and the board.')}${partnerRow()}<p class="partner-row__note">Startup Ventura is a member of the Ventura Chamber of Commerce, which is also one of our supporting partners.</p><h3 class="board-intro">Board of directors</h3>${boardGrid(false, undefined, (b) => CITY_BOARD_LINES[b.n] || boardLead(b.bio))}</div></section>
    <section class="section section--pale"><div class="wrap"><div class="card-grid card-grid--2">
    <div class="card"><div class="card__body"><p class="eyebrow">Governance and transparency</p><h3 class="card__title">A 501(c)(3) public charity, founded 2025.</h3><p class="card__text">EIN 39-2204612. Candid Platinum Seal of Transparency, 2026: our <a href="https://app.candid.org/profile/16385291/startup-ventura-39-2204612" target="_blank" rel="noopener">Candid profile</a> lists the board, programs, and metrics. A board of directors governs the organization. Chairman and Executive Director: Luke Erickson.</p></div></div>
    <div class="card"><div class="card__body"><p class="eyebrow">Why this is low risk</p><h3 class="card__title">No equity, no tuition, and a yearly outcomes report.</h3><p class="card__text">The program format is a 12-week accelerator designed with national accelerator brands like Plug and Play. Startup Ventura takes no equity in any company and charges founders nothing. We report outcomes to every public partner once a year. The board has operating experience at SevenRooms, Curri, and SpaceX.</p></div></div>
    </div></div></section>
    <section class="section"><div class="wrap">${headC('Proof this county can do it', 'Ventura County has built global companies before.')}${companyRow()}${countyCarousel()}<div class="entry-content" style="margin-top:36px;max-width:72ch"><p><strong>Regional assets.</strong> The Port of Hueneme is the only commercial deep water port between Los Angeles and San Francisco (portofhueneme.org). Naval Base Ventura County has more than 19,000 military and civilian personnel (Naval Base Ventura County, navy.mil). Agriculture is a $2.4 billion industry (County of Ventura, 2025 Crop and Livestock Report). Amgen&rsquo;s global headquarters is in Thousand Oaks. Office asking rents average $2.71 per square foot per month in Ventura County against $3.42 in Los Angeles County, about 21 percent lower (NAI Capital, Q4 2025).</p><p><a class="card__link" href="why-ventura-county.html">Read the full case for Ventura County</a></p></div></div></section>
    <section class="section section--pale" id="session"><div class="wrap wrap--narrow">${head('Talk to the person who runs it', 'Request a working session.', 'Luke Erickson, Chairman and Executive Director: <a href="mailto:luke@startupventura.com">luke@startupventura.com</a>. General inquiries: <a href="mailto:info@startupventura.com">info@startupventura.com</a>. <a href="' + A + '/docs/startup-ventura-brief-cities-county.pdf" download>Download the one-page brief (PDF)</a>.')}${form('partner-government', 'Request a working session', true, true, { phone: true, twoCol: true, interestLabel: 'What you need', interest: ['Staff report brief', 'Council or Board presentation', 'Partnership terms', 'A workshop in our city', 'Other'], msgLabel: 'Anything we should know', msgOptional: true })}</div></section>` +
    bandWith(ctaBand('Keep the founders, the jobs, and the tax base local.', 'session', { note: 'Progress figures current as of December 2026. Grant applications shown here are listed as applied for until an award is announced.', eyebrow: 'Next step', photo: 'phoneUp' }), `<a class="btn btn--light btn--lg" href="#session" data-cta="session" data-cta-location="band">Request a working session</a><a class="btn btn--ghost" href="${A}/docs/startup-ventura-brief-cities-county.pdf" data-cta="brief" data-cta-location="band">Download the one-page brief</a>`),
});

// PARTNER - FOUNDATIONS
page('partner-foundations.html', {
  title: 'For Foundations & Corporate Giving', crumbsTrail: [['Home', 'index.html'], ['Partner', 'partner.html'], ['For Foundations', '']],
  body: `<section class="section section--head-photo"><figure class="page-head-photo">${eventImg('speakerA', { sizes: '(max-width:860px) 84vw, 52vw', eager: true })}<figcaption>${EVENT_CAPTION}</figcaption></figure><div class="wrap"><header class="page-head"><p class="eyebrow eyebrow--flag">For foundations &amp; corporate giving</p><h1 class="display">Fund the Spring 2027 cohort, and put your name on it.</h1><p class="lede">A grant or sponsorship pays for the Spring 2027 cohort. We report five outcomes to every funder once a year: founders served, companies launched, jobs, follow-on capital and founders who stay.</p><div style="margin-top:24px">${candidSeal()}</div></header></div></section>
    ${filmBand('foundations', `Our approach &middot; ${FILM.length} video`, 'See the program your grant pays for.', 'In 69 seconds: we select a few founders committed to building here, and give each company the help it needs to grow and hire in Ventura County.')}
    <section class="section section--pale"><div class="wrap">${headC('Proof this county can do it', 'Ventura County has built global companies before.')}${companyRow()}${countyCarousel(PROOF_STATS)}</div></section>
    <section class="section"><div class="wrap">${headC('Sponsorship levels', 'The Founder\'s Circle, built for partners.')}${tierGrid()}</div></section>
    <section class="section section--pale"><div class="wrap wrap--narrow">${head('Become a sponsor', 'Start the conversation.')}<div id="sponsor-form" style="scroll-margin-top:110px">${form('partner-foundations', 'Ask about sponsorship', true)}</div></div></section>` +
    bandWith(ctaBand('Put your name behind the inaugural cohort.', 'partner', { photo: 'phoneUp' }), `${give('band', 'btn--lg')}<a class="btn btn--ghost" href="#sponsor-form" data-cta="sponsor" data-cta-location="band">Ask about sponsorship</a>`),
});

// ABOUT
page('about.html', {
  title: 'About', crumbsTrail: [['Home', 'index.html'], ['About', '']],
  body: pageHead('About', 'Built to keep Ventura County the best place to live.', 'A local nonprofit backing local founders.') +
    `<section class="section section--pale grain"><div class="wrap"><div class="photo-split"><div>${head('Mission & model', 'We help founders start and grow companies that stay in Ventura County.')}<div class="measure"><p class="lede">We run a nonprofit accelerator and a pre-accelerator workshop series, here in Ventura County, for the county&rsquo;s founders.</p></div></div>${eventPhoto('banner')}</div></div></section>
    ${filmBand('about', `Our approach &middot; ${FILM.length} video`, 'Startup Ventura in 69 seconds.', 'We select a few founders committed to building here, and give each company the help it needs to grow and hire in Ventura County.')}
    <section class="section"><div class="wrap wrap--narrow">${head('How we are governed', 'A 501(c)(3) public charity, founded 2025.')}<div class="entry-content" style="margin-top:0"><p>Startup Ventura is a 501(c)(3) public charity founded in 2025. EIN 39-2204612. We hold Candid&rsquo;s 2026 Platinum Seal of Transparency, and our <a href="https://app.candid.org/profile/16385291/startup-ventura-39-2204612" target="_blank" rel="noopener">Candid profile</a> lists the board, programs, and metrics.</p><p>A board of directors governs the organization. Luke Erickson is Chairman and Executive Director. Board experience includes exits at SevenRooms, MINDBODY, and Lynda.com, more than $4.5 billion in combined exit value. Startup Ventura is a member of the Ventura Chamber of Commerce, which is also one of our supporting partners.</p><p>We report outcomes to every public and philanthropic partner once a year, starting with the Spring 2027 cohort. Cities and the County: <a href="mailto:luke@startupventura.com">luke@startupventura.com</a>. Partnerships and sponsorship: <a href="mailto:sponsor@startupventura.com">sponsor@startupventura.com</a>.</p></div></div></section>
    <section class="section section--tight section--pale"><div class="wrap" style="padding-top:26px">${MEAD_QUOTE}</div></section>
    <section class="section" id="board"><div class="wrap">${headC('Board & team', 'A board that has built and scaled companies.')}${boardGrid(true)}<p class="center" style="margin-top:32px"><a class="card__link" href="luke-erickson-executive-director.html">Read the announcement: Luke Erickson, Executive Director</a></p><p class="center" style="margin-top:14px"><a class="card__link" href="board-interest.html">Interested in serving on the board? Express interest</a></p></div></section>
    <section class="section section--pale section--tight"><div class="wrap"><header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">At the table</p><h2 class="section-head__title display">Partners &amp; supporters.</h2></header>${partnerRow()}</div></section>` +
    ctaBand('Help us keep Ventura County the best place to live.', 'partner', { photo: 'phoneUp' }),
});

// CONTACT
// The contact form fires one GA4 event, contact_inquiry { interest_area }, on a
// successful submit only (opts.ga, NF_SCRIPT). The parameter is the dropdown choice.
page('contact.html', {
  title: 'Contact', crumbsTrail: [['Home', 'index.html'], ['Contact', '']],
  body: `<section class="section"><div class="wrap"><div class="contact-layout">
    <div><p class="eyebrow eyebrow--flag">Contact</p><h1 class="display">Send us a message</h1><p class="lede">Tell us who you are and what you need: the cohort, a partnership, mentoring or something else. Investors can go straight to our <a href="invest.html">investor page</a>.</p><div style="margin-top:28px">${form('contact', 'Send message', false, true, { phone: true, twoCol: true, interest: ['General', 'Cities, County, and public agencies', 'Press', 'Giving', 'Sponsorship', 'Investor inquiry', 'Mentoring', 'Other'], ga: { event: 'contact_inquiry', param: 'interest_area', field: 'interest' }, redirect: '/thanks-contact' })}</div></div>
    <aside class="contact-aside"><h2 class="display">Other ways to reach us</h2>
      <div class="contact-aside__block"><h3>Email</h3><a href="mailto:info@startupventura.com">info@startupventura.com</a></div>
      <div class="contact-aside__block"><h3>Cities, the County, and public agencies</h3><p>Luke Erickson, Chairman and Executive Director: <a href="mailto:luke@startupventura.com">luke@startupventura.com</a>. Or <a href="partner-cities-county.html#session">request a working session</a>. Download the <a href="${A}/docs/startup-ventura-brief-cities-county.pdf" download>one-page brief for staff reports (PDF)</a>.</p></div>
      <div class="contact-aside__block"><h3>Partnerships &amp; sponsorship</h3><a href="mailto:sponsor@startupventura.com">sponsor@startupventura.com</a></div>
      <div class="contact-aside__block"><h3>Follow us</h3><p>Follow Startup Ventura for events, founders, and announcements.</p><span class="contact-aside__social"><a href="https://www.linkedin.com/company/startup-ventura" target="_blank" rel="noopener">LinkedIn</a><a href="https://www.instagram.com/startup_ventura/" target="_blank" rel="noopener">Instagram</a><a href="https://www.facebook.com/startupventura/" target="_blank" rel="noopener">Facebook</a></span></div>
      <div class="contact-aside__block"><h3>Area</h3><p>Serving all of Ventura County, California.</p></div>
      <div class="contact-card"><h3>What happens next</h3><p>We read every message. Expect a reply from a member of the Startup Ventura team, usually within a few days.</p></div>
    </aside>
  </div></div></section>` +
    ctaBand('Give Ventura County&rsquo;s founders a reason to stay.', 'none'),
});

// NEWS — archive + one clickable article page per post (newest first)

// Archive cards: the newest post renders as a full-width featured card and a
// filter bar splits announcements from press and media appearances.
const MEDIA_POSTS = new Set(['news-ventura-breeze-front-page.html', 'news-conejo-valley-visionaries.html', 'news-pacific-coast-business-times.html', 'news-our-ventura-tv.html', 'news-the-hustle.html', 'news-launch-press.html', 'news-joe-knows-ventura.html']);
const postKind = (p) => MEDIA_POSTS.has(p.file) ? 'media' : 'announcement';
const newsCard = (p, featured = false) => `<article class="post-card${featured ? ' post-card--featured' : ''}" data-kind="${postKind(p)}"><a href="${p.file}" tabindex="-1" aria-hidden="true">${pic(p.img, { cls: `post-card__thumb${p.imgTop ? ' post-card__thumb--top' : ''}`, alt: '', sizes: featured ? '(max-width:760px) 92vw, 560px' : '(max-width:640px) 92vw, 360px' })}</a><div class="post-card__body"><p class="post-card__date">${featured ? 'Latest &middot; ' : ''}${p.date}</p><h2 class="post-card__title"><a href="${p.file}">${p.title}</a></h2><p class="post-card__excerpt">${p.excerpt}</p><a class="post-card__more" href="${p.file}">Read more &rarr;</a></div></article>`;
page('news.html', {
  title: 'News', crumbsTrail: [['Home', 'index.html'], ['News', '']],
  body: `<section class="section"><div class="wrap"><header class="page-head"><p class="eyebrow eyebrow--flag">News</p><h1 class="display">News &amp; Updates</h1></header>
  <div class="news-bar"><div class="news-filter" role="group" aria-label="Filter news"><button type="button" class="news-filter__btn is-active" data-filter="all" aria-pressed="true">All</button><button type="button" class="news-filter__btn" data-filter="announcement" aria-pressed="false">Announcements</button><button type="button" class="news-filter__btn" data-filter="media" aria-pressed="false">Press and media</button></div><a class="news-feed" href="feed.xml" type="application/rss+xml"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.6" fill="currentColor" stroke="none"/></svg>RSS feed</a></div>
  <div class="post-grid post-grid--news">${newsPosts.filter(p => !p.archived).map((p, i) => newsCard(p, i === 0)).join('')}</div></div></section>` +
    ctaBand('Help fund the inaugural cohort.', 'none', { photo: 'fullRoom' }),
});

// NewsArticle structured data for a news post — headline, dated + authored to the
// Org (publisher). Feeds Google article rich results and gives social scrapers a
// machine-readable date/author alongside the article:* OG tags.
// A tall (portrait) lead photo shows at 440px wide, not the 1000px a wide photo gets: at 1000px
// it stood 1250px tall and the 760px file was stretched until it blurred (Luke, 2026-12-29).
// Set `portrait: true` on a post whose img is taller than it is wide.
const PORTRAIT_SIZES = '(max-width:500px) 92vw, 440px';
const newsArticleSchema = (p, canon, imgAbs) => ({
  '@context': 'https://schema.org',
  '@type': 'NewsArticle',
  headline: p.title,
  description: p.seoDesc || p.excerpt,
  image: [imgAbs],
  datePublished: isoDate(p.date),
  dateModified: isoDate(p.date),
  author: { '@type': 'Organization', name: 'Startup Ventura', url: `${SITE}/` },
  publisher: { '@type': 'Organization', name: 'Startup Ventura', logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/logo-mark.png` } },
  mainEntityOfPage: { '@type': 'WebPage', '@id': canon },
  // A reprinted story names the publication it came from.
  ...(p.source ? { isBasedOn: { '@type': 'NewsArticle', headline: p.source.headline, ...(p.source.article ? { url: p.source.article } : {}), publisher: { '@type': 'NewsMediaOrganization', name: p.source.name, url: p.source.url } } } : {}),
});

newsPosts.filter(p => !p.custom && !p.archived).forEach(p => {
  const imgAbs = `${SITE}/assets/img/` + p.img.replace(/^.*\/img\//, '').replace(/\?.*$/, '');
  const shareAbs = p.shareImg ? `${SITE}/assets/img/${p.shareImg}` : imgAbs;
  const canon = `${SITE}/${p.file}`;
  page(p.file, {
    title: p.seoTitle || p.title, desc: p.seoDesc || p.excerpt, ogType: 'article',
    ogImage: shareAbs,
    article: { published: isoDate(p.date), author: 'Startup Ventura', section: 'News' },
    jsonld: { ...newsArticleSchema(p, canon, imgAbs), ...(p.shareImg ? { image: [shareAbs, imgAbs] } : {}) },
    crumbsTrail: [['Home', 'index.html'], ['News', 'news.html'], [p.crumb, '']],
    body: `<section class="section"><div class="wrap"><article class="single-post">
    <header class="entry-header"><p class="entry-meta">News &middot; ${p.date}</p><h1 class="display">${p.title}</h1>${p.subhead ? `<p class="entry-sub">${p.subhead}</p>` : ''}</header>
    ${p.noHero ? '' : `<div class="entry-hero${p.portrait ? ' entry-hero--portrait' : ''}">${pic(p.img, { alt: p.alt, sizes: p.portrait ? PORTRAIT_SIZES : '(max-width:1040px) 92vw, 1000px', eager: true })}</div>`}
    <div class="entry-content">${postBody(p)}</div>
  </article></div></section>` +
      ctaBand('Help fund the inaugural cohort.', 'none', { photo: p.bandPhoto || 'fullRoom' }),
  });
});

// Luke Erickson, Executive Director — custom single page with full on-page SEO
// (title + H1 lead with the name, excerpt meta description, OG/Twitter, Person
// JSON-LD tied to the Org). Built to rank for searches of "Luke Erickson".
const lukeUrl = `${SITE}/luke-erickson-executive-director`;
const lukeExcerpt = 'Luke Erickson, founder of Startup Ventura, steps into the role of Executive Director, leading the Ventura County accelerator he built to keep local talent home.';
// Canonical "Luke Erickson" Person entity. Its @id is shared by the profile page
// (/lukeerickson, the person's canonical url) and the announcement post, so search
// engines treat them as one entity instead of two competing Luke pages.
const LUKE_PERSON = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': `${SITE}/lukeerickson#luke`,
  name: 'Luke Erickson',
  jobTitle: 'Chairman and Executive Director',
  worksFor: {
    '@type': 'NonprofitOrganization',
    name: 'Startup Ventura',
    taxID: '39-2204612',
    url: `${SITE}/`,
  },
  description: 'Chairman and Executive Director of Startup Ventura, a 501(c)(3) startup accelerator in Ventura County, California.',
  image: `${SITE}/assets/img/team/luke-erickson.jpg`,
  url: `${SITE}/lukeerickson`,
  sameAs: [
    'https://www.linkedin.com/in/luke-erickson/',
    'https://www.instagram.com/luke_erickson/',
    'https://lukeerickson.com',
  ],
};
const lukeParas = [
  `Luke Erickson has stepped into the role of Executive Director of <a href="index.html">Startup Ventura</a>, the nonprofit startup accelerator he founded in 2025. He assumes day-to-day <a href="about.html">leadership of the organization</a> effective July 1, 2026, having served as its founder and chairman since its inception.`,
  `<a href="https://lukeerickson.com" target="_blank" rel="noopener">Luke Erickson</a> founded Startup Ventura on a conviction that the region has what it needs to compete with the country's startup ecosystems, and that no one was yet doing the work.`,
  `That conviction came from a problem he watched play out for years. Ventura County raises ambitious, talented people, educates them at strong local universities, and then loses them to San Francisco, Los Angeles, and beyond, because there is nowhere here to build. Employers feel it too. Even high-growth companies already rooted here, like Curri, the logistics startup headquartered in downtown Ventura, have to work hard to find the local talent they need to grow. He founded Startup Ventura to give local founders the mentorship, capital connections, and community to build high-growth companies without leaving, and to deepen the talent pool that local companies depend on.`,
  `Since 2025 Startup Ventura has earned its 501(c)(3) status, won the backing of the City of Ventura’s Economic Development department, and was awarded Candid's Platinum Seal of Transparency, the highest level it grants. Its first annual benefit drew 75 supporters and raised funds toward an inaugural cohort of founders launching in Spring 2027. City government, universities, investors, and business leaders now back the work.`,
  `<a href="https://lukeerickson.com" target="_blank" rel="noopener">Luke Erickson</a> brings a background in technology and business development to the civic sector, having built and exited his own company before turning his focus to building institutions.`,
  `His commitment to Ventura County reaches well beyond Startup Ventura. He serves on the board of directors of the New West Symphony, mentors students at CSU Channel Islands, and works closely with local civic and economic development organizations to strengthen the region's future. A former collegiate lacrosse player, he brings the same competitiveness and discipline to building institutions that he once brought to the field.`,
  `"After I exited my first business, I made a conscious decision that I was going to have an outsized impact on this city and county, and turn it into a place that ambitious, innovative people want to call home," Erickson said. "That is the whole reason Startup Ventura exists. We are just getting started."`,
  `As Executive Director, he will lead Startup Ventura into its first full program year, with the inaugural cohort set to begin in Spring 2027.`,
];
// NewsArticle for the announcement, tied via `about` to the shared Luke Person entity.
const lukePost = newsPosts.find(p => p.file === 'luke-erickson-executive-director.html');
const lukeImgAbs = `${SITE}/assets/img/news/luke-erickson-portrait.jpg`;
const lukeArticleSchema = { ...newsArticleSchema(lukePost, lukeUrl, lukeImgAbs), about: { '@id': `${SITE}/lukeerickson#luke` } };
page('luke-erickson-executive-director.html', {
  title: 'Luke Erickson Steps Into the Role of Executive Director at Startup Ventura',
  crumbsTrail: [['Home', 'index.html'], ['News', 'news.html'], ['Executive Director', '']],
  desc: lukeExcerpt,
  canonical: lukeUrl,
  ogType: 'article',
  ogImage: lukeImgAbs,
  article: { published: isoDate(lukePost.date), author: 'Startup Ventura', section: 'News' },
  jsonld: [LUKE_PERSON, lukeArticleSchema],
  body: `<section class="section"><div class="wrap"><article class="single-post">
    <header class="entry-header"><p class="entry-meta">News &middot; July 1, 2026</p><h1 class="display">Luke Erickson Steps Into the Role of Executive Director at Startup Ventura</h1></header>
    <div class="entry-hero entry-hero--portrait">${pic(`${A}/img/news/luke-erickson-portrait.jpg`, { w: 760, h: 950, alt: 'Luke Erickson, Founder and Executive Director of Startup Ventura.', sizes: PORTRAIT_SIZES, eager: true })}</div>
    <div class="entry-content">${lukeParas.map(t => `<p>${t}</p>`).join('')}</div>
  </article></div></section>` +
    ctaBand('Help fund the inaugural cohort.', 'none', { photo: 'fullRoom' }),
});

// Luke Erickson — evergreen Leadership profile page (the canonical "Luke Erickson"
// page; the Leadership nav points here). Shares the LUKE_PERSON @id with the
// announcement post so the two don't compete, and cross-links to it.
const lukeProfileParas = [
  `Luke Erickson is the founder and Executive Director of <a href="index.html">Startup Ventura</a>, the 501(c)(3) nonprofit startup accelerator backing founders across Ventura County, California. He started the organization in 2025 to keep the region's ambitious, talented people building here rather than leaving for San Francisco or Los Angeles.`,
  `Luke brings a background in technology and business development to the civic sector, having built and exited his own company before turning his focus to building institutions. He launched Startup Ventura to bring a 12-week accelerator program, designed with national accelerator brands like Plug and Play, to Ventura County, giving local founders the mentorship, capital connections, and community to build high-growth companies at home.`,
  `Since then Startup Ventura has earned its 501(c)(3) status, won the backing of the City of Ventura’s Economic Development department, and earned Candid's Platinum Seal of Transparency, the highest level Candid grants. The inaugural cohort of founders launches in Spring 2027.`,
  `He also serves on the board of directors of the New West Symphony, mentors students at CSU Channel Islands, and works with local civic and economic development organizations.`,
];
page('lukeerickson.html', {
  title: 'Luke Erickson | Chairman & Executive Director',
  crumbsTrail: [['Home', 'index.html'], ['About', 'about.html'], ['Luke Erickson', '']],
  desc: 'Luke Erickson is the founder and Executive Director of Startup Ventura, the 501(c)(3) startup accelerator backing founders in Ventura County, California.',
  canonical: `${SITE}/lukeerickson`,
  ogType: 'profile',
  ogImage: `${SITE}/assets/img/team/luke-erickson.jpg`,
  jsonld: LUKE_PERSON,
  body: `<section class="section"><div class="wrap">
    <div class="profile">
      <div class="profile__media"><img src="${A}/img/team/luke-erickson.jpg" alt="Luke Erickson, Chairman and Executive Director of Startup Ventura." width="1000" height="1000"></div>
      <div class="profile__intro">
        <p class="eyebrow eyebrow--flag">Leadership</p>
        <h1 class="display">Luke Erickson</h1>
        <p class="profile__role">Chairman &amp; Executive Director, Startup Ventura</p>
        <p class="profile__links"><a href="https://www.linkedin.com/in/luke-erickson/" target="_blank" rel="noopener">LinkedIn &nearr;</a><a href="https://www.instagram.com/luke_erickson/" target="_blank" rel="noopener">Instagram &nearr;</a><a href="https://lukeerickson.com" target="_blank" rel="noopener">lukeerickson.com &nearr;</a></p>
      </div>
    </div>
  </div></section>
  <section class="section section--pale"><div class="wrap wrap--narrow">
    <div class="entry-content">${lukeProfileParas.map((t, i) => `<p>${t}</p>${i === 1 ? eventPhoto('lukeWindow', { cls: 'profile__photo', sizes: '(max-width:820px) 92vw, 720px' }) : ''}`).join('')}<p style="margin-top:8px"><a class="card__link" href="luke-erickson-executive-director.html">Read the announcement: Luke Erickson named Executive Director</a></p></div>
  </div></section>` +
    ctaBand('Help keep Ventura County\'s founders building here.', 'partner', { photo: 'phoneUp' }),
});

page('privacy.html', {
  title: 'Privacy Policy', crumbsTrail: [['Home', 'index.html'], ['Privacy', '']],
  body: pageHead('Legal', 'Privacy policy', 'How Startup Ventura collects, uses, and protects the information you share with us.') +
    `<section class="section"><div class="wrap wrap--narrow"><div class="entry-content"><p><em>Last updated December 2026.</em></p><p>Startup Ventura is a 501(c)(3) nonprofit based in Ventura County, California. We collect only what we need to do our work.</p><h2>Information we collect</h2><p>The details you submit through our forms (name, email, phone, organization, area of interest, message), and the information needed to acknowledge donations, which are processed by our partners Zeffy and Stripe. We do not store full payment card numbers.</p><h2>How we use it</h2><p>To respond to you, process and acknowledge gifts, send the updates you requested, and improve the site.</p><h2>Analytics and sharing</h2><p>We use Google Analytics and Google Tag Manager to count visits and see which pages people use. Both set cookies and read basic information about your device and browser. Cloudflare Turnstile protects our forms from spam. We do not sell your information and share it only with service providers as needed.</p><h2>Your choices</h2><p>Unsubscribe any time, or email us to access, correct, or delete your information.</p><h2>Contact</h2><p>Email <a href="mailto:info@startupventura.com">info@startupventura.com</a>. EIN 39-2204612.</p></div></div></section>`,
});

page('terms.html', {
  title: 'Terms of Use', crumbsTrail: [['Home', 'index.html'], ['Terms', '']],
  body: pageHead('Legal', 'Terms of use', 'The terms that govern your use of the Startup Ventura website.') +
    `<section class="section"><div class="wrap wrap--narrow"><div class="entry-content"><p><em>Last updated December 2026.</em></p><p>By using this site you agree to these terms. If you do not agree, please do not use the site.</p><h2>Donations</h2><p>Donations are processed by our partners Zeffy and Stripe. Startup Ventura is a 501(c)(3) nonprofit, EIN 39-2204612, and gifts are tax-deductible to the extent allowed by law.</p><h2>Impact calculator and projections</h2><p>Figures shown in our impact calculator are illustrative estimates based on assumptions we choose. They are not a guarantee of any outcome, and they are not investment, financial, tax, or legal advice. Please consult your own advisors.</p><h2>Intellectual property</h2><p>The content, logos, and marks on this site belong to Startup Ventura, except press materials we provide for media use.</p><h2>Disclaimer</h2><p>The site is provided as is, without warranties of any kind, to the fullest extent allowed by law.</p><h2>Contact</h2><p>Email <a href="mailto:info@startupventura.com">info@startupventura.com</a>.</p></div></div></section>`,
});

page('press.html', {
  title: 'Press & Media Kit', crumbsTrail: [['Home', 'index.html'], ['Press', '']],
  body: pageHead('Press', 'Press &amp; media kit', 'Facts, logos and contacts for covering Startup Ventura. For interviews or more information, contact us any time.', true) +
    `<section class="section"><div class="wrap wrap--narrow"><div class="entry-content"><h2>About Startup Ventura</h2><p>Startup Ventura is a 501(c)(3) nonprofit startup accelerator in Ventura County, California. We back local founders with the mentorship, capital connections, and community to build high-growth companies, and to keep that talent and those jobs in Ventura County. We are raising funds for the inaugural Spring 2027 cohort.</p><h2>Quick facts</h2><ul><li>501(c)(3) public charity, founded 2025. EIN 39-2204612.</li><li>Candid Platinum Seal of Transparency, 2026.</li><li>Ventura County, California.</li><li>Chairman and Executive Director: Luke Erickson.</li><li>Program: a 12-week accelerator designed with national accelerator brands like Plug and Play. No tuition, no fees, no equity.</li><li>Inaugural cohort: Spring 2027. Five to ten companies.</li><li>Format: hybrid, one in-person day a week in Ventura County, the rest remote. ${AP.window}</li><li>Also: a free founder workshop series and a Demo Day.</li><li>Public funding: City of Ventura, Economic Development.</li><li>Board: Luke Erickson; Brent Stig-Kraus; Brian Gonzalez; Sean Herwaldt.</li><li>Mission: &ldquo;We help founders start and grow companies that stay in Ventura County.&rdquo;</li></ul><h2>Coverage</h2><ul><li><a href="news-ventura-breeze-front-page.html">Ventura Breeze</a>, &ldquo;Startup Ventura Seeks Local Entrepreneurs,&rdquo; front page, December 23, 2026.</li><li><a href="news-pacific-coast-business-times.html">Pacific Coast Business Times</a>, &ldquo;Ventura pushes the accelerator pedal,&rdquo; October 2, 2026.</li><li><a href="news-our-ventura-tv.html">Our Ventura TV, Channel 6</a>, September 30, 2026.</li><li><a href="news-conejo-valley-visionaries.html">Conejo Valley Visionaries podcast</a>, October 15, 2026.</li><li><a href="news-the-hustle.html">The Hustle podcast</a>, September 25, 2026.</li><li><a href="news-launch-press.html">Launch announcement</a> carried by Yahoo Finance, Business Insider, and the Associated Press, August 31, 2026.</li></ul><h2>Downloads</h2><p><a href="${A}/img/logo.png" download>Logo (color)</a><br><a href="${A}/img/logo-white.png" download>Logo (white)</a><br><a href="${A}/docs/startup-ventura-brief-cities-county.pdf" download>One-page brief for cities and the County (PDF)</a><br><a href="feed.xml" type="application/rss+xml">News feed (RSS), for your site or feed reader</a></p><h2>Leadership</h2><p>Led by operators behind companies like Curri and SevenRooms. Read more on our <a href="about.html">About page</a>.</p><h2>Press contact</h2><p>Email <a href="mailto:info@startupventura.com">info@startupventura.com</a>, or use our <a href="contact.html">contact form</a> and choose "Press."</p></div></div></section>`,
});

// CAREERS — open roles with expandable descriptions + an application form,
// plus a mentorship / volunteer section linking to Contact.
const svJobAbout = `<h4>About Startup Ventura</h4><p>Startup Ventura is a 501(c)(3) nonprofit. We help founders start and grow companies that stay in Ventura County. This county produced companies like The Trade Desk and Curri.</p><p>We are launching a 12-week accelerator for early-stage founders, designed with national accelerator brands like Plug and Play, with our inaugural Spring 2027 cohort and the backing of the City of Ventura. You would join before the first cohort starts.</p>`;
const roles = [
  {
    // ARCHIVED (2026-09-08, per Luke): hidden from the Careers page, JobPosting schema, and apply dropdown. Remove `archived: true` to republish.
    archived: true,
    title: 'Community Operations Coordinator',
    meta: 'Part-time &middot; $20 to $30/hour &middot; Mostly remote, with in-person events across Ventura County',
    teaser: 'The operational right hand to our Executive Director, and the person who makes our events happen end to end.',
    full: `${svJobAbout}<h4>About the role</h4><p>Half of it is being the operational right hand to our Chairman &amp; Executive Director: owning his calendar, scheduling meetings with donors, city and county officials, board members, and partners, prepping him for those meetings, and making sure every follow-up actually happens.</p><p>The other half is making our events happen: community workshops, accelerator programming like weekly Lunch &amp; Learns and a Demo Day with invited investors, donor gatherings, and our Annual Benefit. You will own them end to end, from venue and vendors to run-of-show to the thank-you emails after.</p><p>Small team, high trust, real ownership. You will see exactly how a nonprofit gets built and be a big part of building it.</p><h4>What you will do</h4><p class="role__subhead">Events (roughly 1/3 your time)</p><ul><li>Plan and execute events end to end: venue, vendors, catering, registration, run of show, day-of hosting, post-event follow-up</li><li>Run logistics for accelerator programming: weekly Lunch &amp; Learns, mentor sessions, and Demo Day</li><li>Coordinate community workshops and donor and stakeholder events, including our Annual Benefit</li><li>Track event budgets, RSVPs, and follow-up so every attendee gets a next touch</li></ul><p class="role__subhead">Executive and operations support (the other 2/3)</p><ul><li>Manage the Executive Director&rsquo;s calendar and scheduling across donors, elected officials, board members, and partners</li><li>Prep meeting briefs and handle follow-ups: thank-yous, intros, and scheduling next steps</li><li>Keep our CRM current by logging interactions and updating records after meetings and events</li><li>General operations: inbox triage, document prep, light vendor coordination</li></ul><h4>What we are looking for</h4><ul><li>Experience planning and executing events, professional or community. You have owned an event end to end, not just helped at one</li><li>Experience managing a busy executive&rsquo;s calendar or a comparably coordination-heavy role</li><li>Strong stakeholder management: you are comfortable and polished with donors, elected officials, executives, and volunteers, and people trust you with their time</li><li>Extremely organized with dependable follow-through. Nothing you own falls through the cracks</li><li>Based in or near Ventura County. Most of the work is remote, but you will host events in person</li><li>Comfortable with modern tools (Google Workspace, Notion or a similar CRM). We use AI tools daily and you should be excited to</li></ul><h4>Nice to have</h4><ul><li>Nonprofit, fundraising, or event sponsorship experience</li><li>An existing network in Ventura County&rsquo;s business or civic community</li></ul>`,
  },
  {
    title: 'Grant Writer',
    meta: 'Part-time, ~5 to 10 hrs/week &middot; $40 to $65/hour &middot; Fully remote',
    teaser: 'Build our grant calendar and submit one or two applications a month.',
    full: `${svJobAbout}<h4>About the role</h4><p>The City of Ventura has approved funding, our grant applications are pending, and the program reports the outcomes funders ask for: jobs created, startups launched, and follow-on capital raised. We need a writer who submits one or two strong applications a month.</p><p>You will build our grant calendar, research and qualify opportunities, and get high-quality applications out the door every month. You will work directly with our Chairman &amp; Executive Director, who owns funder relationships and final sign-off. We use AI tools daily to speed up drafting and research, and we expect you to as well, while owning the accuracy and quality of every submission.</p><h4>What you will do</h4><ul><li>Build and maintain a 12-month grant calendar spanning community foundations, corporate giving programs, civic organizations, and state and federal economic development funding</li><li>Research and qualify new opportunities against our mission, programs, and eligibility</li><li>Write and submit 1 to 2 applications per month: narratives, budgets (with our Executive Director), and attachments</li><li>Track every submission through decision, including deadlines, reporting requirements, and outcomes</li><li>Build a reusable library of boilerplate: mission language, program descriptions, budget templates, board bios</li><li>Write post-award funder reports so we stay relevant and in good standing</li></ul><h4>What we are looking for</h4><ul><li>2+ years of grant writing with funded applications you can point to</li><li>Clear, persuasive narrative writing that holds up to a skim</li><li>Comfort working with program budgets and outcome metrics</li><li>Self-directed and deadline-proof: you run the calendar, we do not chase you</li></ul><h4>Nice to have</h4><ul><li>Experience with economic development, entrepreneurship, or workforce funders</li><li>Knowledge of Ventura County or California funders (community foundations, state small business programs)</li><li>Capacity-building grant experience</li></ul><h4>Details</h4><ul><li>Approximately 5 to 10 hours per week to start, flexible scheduling</li><li>$40 to $65/hour depending on experience; open to per-application pricing</li><li>Fully remote with occasional video calls</li><li>Reports to the Executive Director</li></ul>`,
  },
  {
    title: 'Corporate Partnerships & Sponsorship Lead',
    meta: 'Part-time &middot; $25 to $35/hour plus performance bonus &middot; Remote, with in-person meetings and events across Ventura County',
    teaser: 'Own the partner revenue that keeps our accelerator free for founders. Build the pipeline, run the meetings, close the deals.',
    full: `${svJobAbout}<h4>About the role</h4><p>Our accelerator programming is free for founders. No tuition, no equity. Community partners fund it because they believe the next great companies should start here. This role owns that partner revenue.</p><p>You will build and work a pipeline of corporate sponsors across Ventura County: employers, banks and credit unions, law and accounting firms, and service providers who want to be in front of founders, investors, and civic leaders. You will have inventory to sell: a 12-week accelerator cohort, weekly Lunch &amp; Learns, a Demo Day with invited investors, community workshops, and our Annual Benefit.</p><p>You will work directly with our Chairman &amp; Executive Director, who will open doors with anchor relationships while you run the pipeline, the meetings, and the closes.</p><h4>What you will do</h4><ul><li>Build and manage a corporate sponsor pipeline in our CRM, from prospect research through close and renewal</li><li>Package sponsorship tiers with our Executive Director: event sponsorships, cohort sponsorships, and in-kind partnerships</li><li>Run outreach and sponsor meetings, present the value, and close</li><li>Make sure sponsors get what they paid for: recognition, event presence, and reporting</li><li>Steward relationships year-round so sponsors renew and grow</li><li>Support anchor-employer conversations alongside our Executive Director</li></ul><h4>What we are looking for</h4><ul><li>2+ years in B2B sales, sponsorships, partnerships, or business development with deals you personally closed</li><li>Experience closing in the $10K to $100K range</li><li>Polished and credible in rooms with executives, elected officials, and business owners</li><li>Disciplined pipeline habits. We run a Notion-based CRM and use AI tools daily, and we expect you to as well</li><li>Based in or near Ventura County</li></ul><h4>Nice to have</h4><ul><li>An existing network in Ventura County&rsquo;s business or civic community</li><li>Nonprofit sponsorship, chamber of commerce, or event sales experience</li></ul>`,
  },
  {
    // ARCHIVED (2026-07-09): hidden from the Careers page, JobPosting schema, and apply dropdown. Remove `archived: true` to republish.
    archived: true,
    title: 'Development Director',
    meta: 'Fractional / contract &middot; 8 to 10 hrs/week &middot; $40 to $80/hour &middot; Mostly remote, Ventura County',
    teaser: 'A senior fundraiser who owns strategy across major gifts, grants, sponsorships, and events, and makes it all compound.',
    full: `${svJobAbout}<h4>About the role</h4><p>Startup Ventura has momentum: city funding approved, an engaged board of operators and civic leaders, an active donor pipeline, and grant applications in flight. What we do not have yet is a senior fundraiser making all of it compound. That is this role.</p><p>As our fractional Development Director, you will own fundraising strategy and the revenue calendar across four streams: major gifts, institutional grants, corporate sponsorships, and events. You will prep and coach our Chairman &amp; Executive Director for major asks, oversee part-time development contractors as we add them, and make sure every prospect in our CRM has a next step.</p><p>This is a build role at a young organization: 8 to 10 hours a week of senior judgment. You will shape how this organization raises money for the next decade.</p><h4>What you will do</h4><ul><li>Own the annual fundraising plan, revenue targets, and calendar across major gifts, grants, sponsorships, and events</li><li>Manage the major-gifts pipeline: prospect strategy, ask amounts, meeting prep, and follow-through</li><li>Coach and prep the Executive Director for donor meetings and asks</li><li>Oversee the grant calendar and sponsorship pipeline, managing part-time specialists in those seats</li><li>Build out donor recognition and stewardship, including our Founder&rsquo;s Circle giving society</li><li>Report fundraising progress and forecasts to the board</li></ul><h4>What we are looking for</h4><ul><li>5+ years of nonprofit fundraising, including development leadership at a small or growing organization</li><li>You have personally closed five-figure and larger gifts</li><li>Breadth across grants, sponsorships, and events, with real depth in major gifts</li><li>Comfortable operating fractionally: high leverage, low oversight, clear priorities</li><li>Fluent with modern tools. We run a Notion-based CRM and use AI daily, and you should be excited to</li></ul><h4>Nice to have</h4><ul><li>CFRE credential</li><li>A funder and donor network in Ventura County or Southern California</li><li>Experience fundraising for economic development, entrepreneurship, or education</li></ul><h4>Details</h4><ul><li>Contract, 8 to 10 hours per week with flexible scheduling</li><li>$40 to $80/hour depending on experience</li><li>Remote for most work; in person for key donor meetings, board meetings, and events in Ventura County</li><li>Reports to the Executive Director</li></ul>`,
  },
  {
    title: 'Student Internship',
    meta: 'Internship &middot; Part-time, flexible &middot; Ventura County',
    teaser: 'Get resume-ready experience helping build a startup accelerator.',
    full: `${svJobAbout}<h4>About the role</h4><p>This is a flexible, learn-by-doing internship shaped around your interests and where we need help. You will work alongside a small team building a startup accelerator, and see nonprofit operations, live events, and Ventura County&rsquo;s founder community up close.</p><h4>What you might do</h4><ul><li>Support event planning and day-of logistics for workshops, Lunch &amp; Learns, and Demo Day</li><li>Help with founder, funder, and sponsor research</li><li>Pitch in on marketing, social media, and content</li><li>Keep our CRM and records organized</li><li>Take on whatever the week needs, and own it</li></ul><h4>Who it is for</h4><p>Students and early-career people in or near Ventura County who want hands-on experience and a local network. Apply below and tell us what you are studying, your availability, and how you would like to help.</p>`,
  },
];
// JobPosting structured data per role (Google for Jobs + AI job search).
const jobMeta = {
  'Community Operations Coordinator': { emp: 'PART_TIME', min: 20, max: 30 },
  'Grant Writer': { emp: ['PART_TIME', 'CONTRACTOR'], min: 40, max: 65 },
  'Corporate Partnerships & Sponsorship Lead': { emp: 'PART_TIME', min: 25, max: 35 },
  'Development Director': { emp: 'CONTRACTOR', min: 40, max: 80 },
  'Student Internship': { emp: 'INTERN' },
};
const JOBS_POSTED = '2026-12-24'; // refreshed with the listing on this date; all three roles confirmed open by Luke
// Google for Jobs delists postings ~30 days after datePosted unless validThrough
// is set. These roles stay open until filled; bump this date when refreshing them.
const JOBS_VALID_THROUGH = '2027-03-31';
const jobPostingSchema = (r) => {
  const m = jobMeta[r.title] || {};
  const obj = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: r.title,
    description: r.full,
    datePosted: JOBS_POSTED,
    validThrough: JOBS_VALID_THROUGH,
    employmentType: m.emp,
    directApply: true,
    url: `${SITE}/careers`,
    hiringOrganization: { '@type': 'Organization', name: 'Startup Ventura', sameAs: `${SITE}/`, logo: `${SITE}/assets/img/logo.png` },
    jobLocationType: 'TELECOMMUTE',
    // Google requires at least one country here for a remote job. A State alone ('California, USA',
    // tried 2026-12-14) and an AdministrativeArea before it were both reported as an invalid type
    // in Search Console, which kept all three roles out of job results. This is the form in
    // Google's own example. The page text still names Ventura County.
    applicantLocationRequirements: { '@type': 'Country', name: 'USA' },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: 'Ventura', addressRegion: 'CA', addressCountry: 'US' } },
  };
  if (m.min) obj.baseSalary = { '@type': 'MonetaryAmount', currency: 'USD', value: { '@type': 'QuantitativeValue', minValue: m.min, maxValue: m.max, unitText: 'HOUR' } };
  return obj;
};
page('careers.html', {
  title: 'Careers', crumbsTrail: [['Home', 'index.html'], ['Careers', '']],
  desc: 'Join the team building Ventura County’s startup accelerator. Open roles plus ways to mentor founders and volunteer your skills.',
  canonical: `${SITE}/careers`,
  jsonld: roles.filter(r => !r.archived).map(jobPostingSchema),
  body: pageHead('Careers', 'Help build what founders build here.', 'Startup Ventura is a small team. If you want your work to keep talent, jobs and companies in Ventura County, we want to meet you.', true, { photo: 'tableTalk', focus: '50% 0%', tall: true }) +
    `<section class="section section--pale"><div class="wrap wrap--narrow">${head('Open roles', 'We are hiring.', 'Click a role to read the full description. Do not see your exact fit? Apply below and tell us how you would help.')}<div class="roles">${roles.filter(r => !r.archived).map((r) => `<article class="role"><details class="role__d"><summary class="role__summary"><div class="role__head"><h3 class="role__title">${r.title}</h3><p class="role__meta">${r.meta}</p><p class="role__desc">${r.teaser}</p></div><span class="role__toggle" aria-hidden="true">Details</span></summary><div class="role__full">${r.full}</div></details><div class="role__actions"><a class="btn btn--outline role__apply" href="#apply" data-role="${r.title}">Apply for this role &darr;</a></div></article>`).join('')}</div></div></section>
    <section class="section" id="apply"><div class="wrap wrap--narrow">${head('Apply', 'Tell us about you.')}${form('careers', 'Submit application', false, true, { interest: [...roles.filter(r => !r.archived).map(r => r.title), 'General interest'], interestLabel: 'Role you are applying for', linkLabel: 'LinkedIn or resume link', msgLabel: 'Why you, and how you would help', twoCol: true })}</div></section>
    <section class="section section--pale"><div class="wrap wrap--narrow">${headC('Mentor & volunteer', 'Lend your skills to a founder.', 'Not looking for a job, but want to help? Founders need operators and mentors. Give an hour or commit to a cohort, and tell us what you bring.')}<div class="center"><a class="btn btn--blue" href="mentor.html">Get in touch to mentor or volunteer</a></div></div></section>` +
    `<script>document.querySelectorAll('.role__apply').forEach(function(a){a.addEventListener('click',function(){var s=document.getElementById('careers-interest');if(s){var r=a.getAttribute('data-role');for(var i=0;i<s.options.length;i++){if(s.options[i].value===r){s.selectedIndex=i;break;}}}});});</script>` +
    ctaBand('Build the thing that builds Ventura County&rsquo;s founders.', 'none', { photo: 'fullRoom' }),
});

// FAQ (2026-10-27): 41 questions in six categories, copy in preview/faq-data.mjs.
// Chips are plain anchors (no JS, no search box); FAQPage JSON-LD and llms.txt
// carry the plain-text answers.
const faqAll = FAQ_CATEGORIES.flatMap((c) => c.items);
const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqAll.map(([q, a]) => ({ '@type': 'Question', name: faqPlain(q), acceptedAnswer: { '@type': 'Answer', text: faqPlain(a) } })),
};
page('faq.html', {
  title: 'FAQ', crumbsTrail: [['Home', 'index.html'], ['FAQ', '']],
  canonical: `${SITE}/faq`,
  desc: 'Answers about Startup Ventura\'s free 12-week accelerator for Ventura County founders: who can apply, when applications open, how selection works, and Demo Day.',
  jsonld: faqSchema,
  body: pageHead('FAQ', 'Frequently asked questions', 'Pick a category or read straight through.', true) +
    `<section class="section section--pale"><div class="wrap wrap--narrow">
    <nav class="faq-chips" aria-label="FAQ categories">${FAQ_CATEGORIES.map((c) => `<a class="eco-pill" href="#${c.id}">${c.label}</a>`).join('')}</nav>
    ${FAQ_CATEGORIES.map((c) => `<section class="faq-cat" id="${c.id}"><h2 class="faq-cat__title">${c.title}</h2><div class="faq">${c.items.map(([q, a]) => `<details class="faq__item"><summary class="faq__q">${q}</summary><div class="faq__a"><p>${a}</p></div></details>`).join('')}</div></section>`).join('')}
    <p class="muted" style="margin-top:36px">Did not find your question? <a href="contact.html">Ask a question</a> and we will answer it and add it here.</p>
    </div></section>` +
    ctaBand('Still have a question? Ask us.', 'contact'),
});

// BOARD OF ADVISORS — unlisted for now (noindex, no nav/footer/sitemap link).
// Direct URL only until the org is ready to make it public. Names only for now;
// add title/bio/photo per advisor to enrich the cards later.
const advisors = [
  { n: 'Connor Macleod' },
  { n: 'Immanuel Portus' },
];
const initials = initialsOf;
// Once the mentor wall is live the advisors are on it as Advisor rows, and this
// unlisted page becomes a redirect to /mentors.
if (MENTOR_WALL_LIVE) page('advisors.html', {
  title: 'Board of Advisors', robots: 'noindex, nofollow', canonical: `${SITE}/mentors`,
  desc: 'The advisors who help guide Startup Ventura are listed on the mentor wall.',
  body: `<meta http-equiv="refresh" content="0; url=mentors.html"><section class="section"><div class="wrap wrap--narrow"><p class="lede">The advisors are now on the <a href="mentors.html">mentor wall</a>.</p></div></section>`,
});
else page('advisors.html', {
  title: 'Board of Advisors',
  robots: 'noindex, nofollow',
  desc: 'The advisors who help guide Startup Ventura.',
  canonical: `${SITE}/advisors`,
  body: pageHead('Advisory board', 'Board of Advisors', 'Experienced advisors who lend their guidance, networks, and expertise as Startup Ventura builds Ventura County&rsquo;s accelerator.') +
    `<section class="section section--pale"><div class="wrap">${headC('Advisors', 'The people who advise us.')}<div class="advisor-grid">${advisors.map((a) => `<article class="advisor-card">${a.photo ? `<div class="advisor-card__media"><img src="${A}/img/${a.photo}" width="200" height="200" alt="${a.n}"></div>` : `<div class="advisor-mono" aria-hidden="true">${initials(a.n)}</div>`}<h3 class="advisor-card__name">${a.n}</h3><p class="advisor-card__role">${a.role || 'Advisor'}</p>${a.bio ? `<p class="advisor-card__bio">${a.bio}</p>` : ''}</article>`).join('')}</div></div></section>` +
    ctaBand('Guiding what founders build here.', 'none', { photo: 'fullRoom' }),
});

// MENTOR WALL → /mentors. Who is in the room: board, advisors, mentors and
// speakers, from data/mentors.json. Chips filter by role with JS (main.js §16)
// and are inert without it. Noindex and unlisted until MENTOR_WALL_LIVE.
page('mentors.html', {
  title: 'Mentors', crumbsTrail: [['Home', 'index.html'], ['The Program', 'program.html'], ['Mentors', '']],
  robots: MENTOR_WALL_LIVE ? undefined : 'noindex',
  desc: 'The operators, founders and investors who mentor, speak and advise in the Startup Ventura accelerator for Ventura County founders.',
  canonical: `${SITE}/mentors`,
  body: pageHead('Mentors', 'Mentors, speakers and advisors.', 'Operators, founders and investors who mentor, speak and advise in the Startup Ventura program.', true) +
    `<section class="section section--pale"><div class="wrap">${MENTORS.length ? `<div class="news-filter mentor-filter" role="group" aria-label="Filter by role"><button type="button" class="news-filter__btn is-active" data-filter="all" aria-pressed="true">All</button>${[['board', 'Board'], ['advisor', 'Advisors'], ['mentor', 'Mentors'], ['speaker', 'Speakers']].filter(([k]) => MENTORS.some((m) => m.role.toLowerCase() === k)).map(([k, l]) => `<button type="button" class="news-filter__btn" data-filter="${k}" aria-pressed="false">${l}</button>`).join('')}</div><div class="mentor-grid">${MENTORS.map(mentorCard).join('')}</div>` : `<p class="lede">The wall fills in as mentors confirm for the Spring 2027 cohort. Board members, advisors, mentors and Lunch &amp; Learn speakers are added one at a time, each with their approval.</p>`}<p class="muted" style="margin-top:36px">Want to be in the room? <a href="mentor.html">Tell us about yourself on the mentor form</a>.</p></div></section>` +
    ctaBand('Back the founders these mentors will guide.', 'none', { photo: 'fullRoom' }),
});

// PAID-TRAFFIC LANDING PAGE — /connect (unlisted, noindex; built for the Google
// Ad Grant and other paid campaigns). One job: turn a high-intent click into a
// booked conversation with the founder instead of a cold Give ask. The 'connect'
// Netlify form feeds the scheduling workflow (assistant follows up, Luke takes
// the meeting and makes the direct ask). Give stays available as the closing
// band for ready-now donors. Not in the nav, footer, or sitemap.
page('connect.html', {
  title: 'Talk With Our Founder', crumbsTrail: [['Home', 'index.html'], ['Talk with our founder', '']],
  robots: 'noindex',
  desc: 'Book a conversation with Startup Ventura founder Luke Erickson. See the plan for Ventura County\'s startup accelerator, then decide where you fit.',
  canonical: `${SITE}/connect`,
  body: pageHead('Make an impact', 'Talk with our founder before you get involved.', 'Tell us how you want to help and we will set up 30 minutes with our founder, Luke Erickson. See the plan, ask hard questions, and decide where you fit.') +
    `<section class="section section--pale"><div class="wrap wrap--narrow">${headC('How it works', 'Three steps.')}<div class="steps"><div class="step"><div class="step__num">01</div><div class="step__content"><h3 class="step__title">Tell us how you want to help</h3><p class="step__body">The form takes 30 seconds.</p></div></div><div class="step"><div class="step__num">02</div><div class="step__content"><h3 class="step__title">We email you</h3><p class="step__body">A member of our team emails you to find a time that fits your calendar.</p></div></div><div class="step"><div class="step__num">03</div><div class="step__content"><h3 class="step__title">Meet Luke and see the plan</h3><p class="step__body">Thirty minutes on the accelerator, the funding model, and where Ventura County is headed. You decide what role you want in it.</p></div></div></div></div></section>
  <section class="section"><div class="wrap"><div class="contact-layout">
    <div>${head('Start the conversation', 'Tell us how you want to help.')}<div style="margin-top:28px">${form('connect', 'Request a conversation', false, true, { phone: true, twoCol: true, interest: ['Personal contribution', 'Corporate partnership / sponsorship', 'Still exploring'], interestLabel: 'How would you like to make an impact?', msgLabel: 'Anything we should know before we reach out?', msgOptional: true, redirect: '/connected' })}</div></div>
    <aside class="contact-aside">
      <div class="contact-card"><h3>What happens next</h3><p>A member of our team reaches out within a day or two to find a time that works. Then you meet with Luke, over coffee in Ventura or on a call, for about 30 minutes.</p></div>
      <div class="contact-aside__block"><h3>Backed by the City of Ventura</h3><p>The City of Ventura approved funding to help launch the county&rsquo;s accelerator.</p></div>
      <div class="contact-aside__block"><h3>Candid Platinum Seal</h3><p>We hold Candid&rsquo;s Platinum Seal of Transparency, the highest level it grants.</p></div>
      <div class="contact-aside__block"><h3>A board of operators</h3><p>Our board includes leadership behind SevenRooms&rsquo; $1.2B acquisition and Curri, the logistics company headquartered in Ventura.</p></div>
      <div class="contact-aside__block"><h3>Rather start by email?</h3><p><a href="mailto:info@startupventura.com">info@startupventura.com</a></p></div>
    </aside>
  </div></div></section>` +
    ctaBand('Already know you want to fund the cohort?', 'none', { photo: 'fullRoom' }),
});

// GIVING → /giving. Landing page for the Google Ad Grants campaign aimed at people
// searching for Ventura County nonprofits and charities. Indexed and in the sitemap,
// not in the nav. One job: start a giving conversation (form 'giving'), with a
// quieter Give now link under it. /give is a separate page and is not touched.
// The form confirms inline. It must never go to /thank-you: that page fires the
// donation conversion on load, so inquiries sent there would count as gifts. (A
// page of its own, like /thanks-contact, would be fine.)
// Events, both sent the way the other events are (dataLayer push plus gtag):
//   giving_inquiry { interest_type }  on a successful submit only (opts.ga, NF_SCRIPT)
//   give_now_click                    on a click of the Give now button (script below)
// The hidden subject field is the notification email's subject in Netlify Forms;
// submit.mjs adds the sender's name to it. The recipient is set in the Netlify
// dashboard (Forms, Submission notifications), not in this repo.
page('giving.html', {
  title: 'Give to Startup Ventura', titleExact: 'Give to Startup Ventura | Ventura County Nonprofit',
  desc: 'Start a conversation about giving to Startup Ventura, a 501(c)(3) helping founders build companies and keep jobs in Ventura County.',
  canonical: `${SITE}/giving`,
  body: `<section class="section giving"><div class="wrap"><div class="giving-layout">
    <div class="giving-intro"><p class="eyebrow eyebrow--flag">Give locally</p><h1 class="display giving__title">Help create jobs that pay livable wages in Ventura County.</h1>
      <p class="lede">Startup Ventura is a 501(c)(3) nonprofit that helps local founders build their companies here, so the jobs stay here. Tell us what you have in mind and we will reply personally.</p>
      <ul class="giving-points"><li>Your gift funds the first founder cohort, Spring 2027.</li><li>Gifts are tax-deductible to the extent allowed by law. <span class="nb">EIN 39-2204612.</span></li><li>Recognition levels from $1,000 to $100,000+. Candid Platinum Seal holder.</li></ul>
    </div>
    <div class="giving-side">
      <div class="contact-card giving-card"><h2 class="giving-card__title">Start a conversation</h2>${form('giving', 'Start a conversation', true, true, { orgOptional: true, interest: ['An individual gift', 'A corporate sponsorship', 'A foundation or grant', 'An in-kind gift or service', 'Not sure yet'], interestLabel: 'I am interested in', interestRequired: true, msgOptional: true, note: 'We only use this to reply to you.', hidden: { subject: 'Giving inquiry', source: 'giving page' }, ga: { event: 'giving_inquiry', param: 'interest_type', field: 'interest' } })}</div>
      <div class="giving-now"><h2 class="giving-now__title">Ready to give now?</h2><div class="giving-now__row"><a class="btn btn--outline" id="giving-give-now" href="${ZEFFY}" target="_blank" rel="noopener">Give now</a><a class="giving-now__link" href="give.html#levels">See recognition levels</a><a class="giving-now__link" href="legacy-giving.html">Plan a gift in your will</a></div></div>
    </div>
  </div></div></section>
  <script>(function(){var a=document.getElementById('giving-give-now');if(!a){return;}a.addEventListener('click',function(){try{window.dataLayer=window.dataLayer||[];window.dataLayer.push({event:'give_now_click'});if(window.gtag){gtag('event','give_now_click');}}catch(e){}});})();</script>`,
});

// LEGACY GIFT PLANNING → /legacy-giving (Luke, 2026-12-29: "i want to also add legacy gift planning
// with an ability to request a meeting"). Planned gifts: a will or trust, a beneficiary form, a
// donor-advised fund. Only what the donor's own advisor needs is stated (legal name, EIN), and the
// page gives no legal or tax advice. The mailing address is left off on purpose: the one on file
// is a home address, and Luke is looking at a PO box.
// The form is 'legacy-gift'. It confirms in place and never goes to /thank-you (that page counts a
// donation). Its notification follows the Netlify dashboard setting, and map-submission.mjs files
// it in the CRM as a donor prospect.
// The $25,000 level of the Founder's Circle is also called Legacy, so the page says how the two
// differ. Luke has not yet said whether to rename either.
const LEGACY_WAYS = [
  ['In your will or living trust', 'Leave a set amount, a share of your estate, or what remains after you provide for your family. Your attorney adds one sentence.'],
  ['On a beneficiary form', 'Name Startup Ventura as a beneficiary of a retirement account, a life insurance policy or a bank account. The account holder has the form, and your will stays as it is.'],
  ['Through your donor-advised fund', 'Name Startup Ventura to receive what remains in your fund, or a share of it. Your fund sponsor has the form.'],
];
page('legacy-giving.html', {
  title: 'Legacy Gift Planning', titleExact: 'Legacy Gift Planning | Startup Ventura',
  desc: 'Plan a gift to Startup Ventura in your will, your trust or on a beneficiary form, and request a meeting with our Executive Director. 501(c)(3), EIN 39-2204612.',
  canonical: `${SITE}/legacy-giving`,
  crumbsTrail: [['Home', 'index.html'], ['Give', 'give.html'], ['Legacy Gift Planning', '']],
  body: `<section class="section giving"><div class="wrap"><div class="giving-layout">
    <div class="giving-intro"><p class="eyebrow eyebrow--flag">Legacy gift planning</p><h1 class="display giving__title">Plan a gift that keeps founders in Ventura County.</h1>
      <p class="lede">A legacy gift is one you arrange now and that reaches Startup Ventura later, through your will, your trust or a beneficiary form. Most cost you nothing today, and you can change your plans later.</p>
      <ul class="giving-points"><li>Luke Erickson, our Executive Director, will meet with you and answer your questions.</li><li>A meeting commits you to nothing.</li><li>Startup Ventura is a 501(c)(3) nonprofit. <span class="nb">EIN 39-2204612.</span></li></ul>
    </div>
    <div class="giving-side" id="meeting">
      <div class="contact-card giving-card"><h2 class="giving-card__title">Request a meeting</h2><p class="giving-card__lede">Tell us how to reach you, and Luke will write back to set a time.</p>${form('legacy-gift', 'Request a meeting', false, true, { phone: true, interest: ['A gift in my will or trust', 'Naming Startup Ventura as a beneficiary', 'A gift from my donor-advised fund', 'I have already included Startup Ventura', 'Not sure yet'], interestLabel: 'I would like to talk about', interestRequired: true, text: { name: 'best-times', label: 'Days and times that work for you' }, msgLabel: 'Anything you want us to know', msgOptional: true, note: 'We only use this to reply to you.', hidden: { subject: 'Legacy gift meeting request', source: 'legacy giving page' }, ga: { event: 'legacy_meeting_request' } })}</div>
      <div class="giving-now"><h2 class="giving-now__title">Rather give now?</h2><div class="giving-now__row"><a class="btn btn--outline" href="give.html">Give now</a><a class="giving-now__link" href="give.html#levels">See giving levels</a></div></div>
    </div>
  </div></div></section>
  <section class="section section--pale"><div class="wrap">${headC('Three ways', 'How people plan a legacy gift.')}<div class="card-grid card-grid--3">${LEGACY_WAYS.map(([t, x]) => `<div class="card"><div class="card__body"><h3 class="card__title">${t}</h3><p class="card__text">${x}</p></div></div>`).join('')}</div></div></section>
  <section class="section"><div class="wrap wrap--narrow">${head('For your attorney or advisor', 'What they will ask you for.')}
    <dl class="legacy-facts"><dt>Legal name</dt><dd>Startup Ventura</dd><dt>EIN</dt><dd>39-2204612</dd><dt>Status</dt><dd>501(c)(3) nonprofit organization</dd><dt>Location</dt><dd>Ventura, California</dd><dt>Contact</dt><dd>Luke Erickson, Executive Director, <a href="mailto:luke@startupventura.com">luke@startupventura.com</a></dd></dl>
    <h3 class="legacy-h">Sample wording for a will or trust</h3>
    <blockquote class="legacy-sample">I give [a dollar amount, or a percentage of my estate] to Startup Ventura, a 501(c)(3) nonprofit organization in Ventura, California, EIN 39-2204612, to be used where it is needed most.</blockquote>
    <h3 class="legacy-h">If you have already included us</h3>
    <p>Please tell us. We would like to thank you, and knowing your wishes helps us carry them out. <a href="#meeting">Request a meeting</a> or write to <a href="mailto:luke@startupventura.com">luke@startupventura.com</a>.</p>
    <h3 class="legacy-h">A legacy gift and the Legacy level</h3>
    <p>They are two things. A legacy gift is planned now and arrives later. The Legacy level of our Founder&rsquo;s Circle recognizes a gift of $25,000 made today. <a href="give.html#levels">See giving levels</a>.</p>
    <p class="legacy-fine">This page is general information. Startup Ventura does not give legal, tax or financial advice. Ask your own attorney or advisor before you decide.</p>
  </div></section>`,
});

// AD-FUNNEL LANDING PAGES — same pattern as /connect: unlisted + noindex, one
// job each, short form, redirect to a /thanks-* page that fires that funnel's
// own GA4 event. No fake dates or open applications: the founder and workshop
// funnels are honest first-access lists until the real thing opens.

// FOUNDERS → /apply (form 'apply' → /thanks-apply → founder_lead)
// Rebuilt 2026-10-27: the application window leads (H1 plus a dated timeline),
// the first-access list is defined as "we email the link the day applications
// open" and nothing more, then who can apply, how we select, and the Applying
// FAQ reused from faq-data.mjs so the copy lives in one place.
const faqPick = (...qs) => qs.map((q) => {
  const hit = faqAll.find(([k]) => k === q);
  if (!hit) throw new Error(`faqPick: no FAQ item "${q}"`);
  return `<details class="faq__item"><summary class="faq__q">${hit[0]}</summary><div class="faq__a"><p>${hit[1]}</p></div></details>`;
}).join('');
const applyTimeline = [
  ...AP.timeline,
  ['Late February 2027', 'Applications close. One application per team.'],
  ['After you apply', 'A screening call, then a founder deep-dive. Decisions take four to six weeks from a complete application.'],
  ['Spring 2027', 'The 12 weeks begin and end with Demo Day in Ventura, roughly June or July 2027.'],
];
// While applications are open, what the first-access form's place holds: what to have ready, and the way in.
const applyStart = () => `<div class="entry-content"><h3>Have these ready</h3><ul><li><strong>A short video</strong> with every founder on camera, as an unlisted YouTube, Loom or Vimeo link. A phone video is fine.</li><li><strong>Your co-founders&rsquo; details:</strong> name, email, role, background, and the best thing each has built.</li><li><strong>The company:</strong> what you are making, how far along you are, who uses it, and how you make money or will.</li><li><strong>A pitch deck,</strong> if you have one. It is optional, a PDF up to 10 MB.</li></ul></div><div class="btn-row" style="margin-top:24px;justify-content:flex-start">${startApplication('apply-ready')}<a class="btn btn--outline btn--lg" href="${PORTAL_FIND}">Find an application you sent</a></div>`;
page('apply.html', {
  title: AP.applyTitle, crumbsTrail: [['Home', 'index.html'], ['The Program', 'program.html'], ['Apply', '']],
  desc: AP.applyDesc,
  canonical: `${SITE}/apply`,
  body: pageHead('Founders &middot; Spring 2027 cohort', AP.head, AP.applySub) +
    `<section class="section section--tight" style="padding-top:0"><div class="wrap"><dl class="facts">${applyTimeline.map(([k, v]) => `<div class="facts__item"><dt class="facts__k">${k}</dt><dd class="facts__v">${v}</dd></div>`).join('')}</dl><div class="center" style="margin-top:28px">${APPS_OPEN ? startApplication('apply-top') : `<a class="btn btn--blue btn--lg" href="#first-access">${AP.formBtn}</a>`}</div></div></section>
    ${filmBand('apply', `Your twelve weeks &middot; ${FILM_FOUNDER.length} video`, 'Week one to Demo Day, in 66 seconds.', 'A cohort of five to ten companies. Mentors who know your industry, a weekly Lunch &amp; Learn, and warm introductions to investors before Demo Day, for 8 to 12 hours of your week. You own your company, and we take no equity.', FILM_FOUNDER)}
    <section class="section section--pale" id="first-access"><div class="wrap"><div class="contact-layout">
    <div>${head(...AP.listHead)}<div style="margin-top:28px">${APPS_OPEN ? applyStart() : form('apply', AP.formBtn, false, true, { twoCol: true, interest: ['Idea stage', 'Building, pre-revenue', 'Revenue, growing', 'Not sure yet'], interestLabel: 'What stage are you at?', msgLabel: 'What are you building? A sentence or two is perfect.', linkLabel: 'Company or LinkedIn link', redirect: '/thanks-apply' })}</div></div>
    <aside class="contact-aside">
      ${eventPhoto('laughing')}
      <div class="contact-card"><h3>What you are applying to</h3><p>A 12-week accelerator for Ventura County founders, Spring 2027, designed with national accelerator brands like Plug and Play. Mentorship from operators who have built and scaled companies, weekly Lunch &amp; Learns, warm introductions to investors, and a Demo Day in front of invited investors. 5 to 10 companies per cohort. We do not invest; we introduce you to investors who do.</p></div>
      <div class="contact-aside__block"><h3>What it asks of you</h3><p>Hybrid: one in-person day a week in Ventura County, the rest remote. Plan on 8 to 12 hours a week for the 12 weeks. Show up for office hours and mentor meetings, and present at Demo Day.</p></div>
      <div class="contact-aside__block"><h3>What it costs</h3><p>Nothing. We charge no tuition or fees and take no equity or IP. You own your company. Donors and community partners pay for it because they want founders building here, and the City of Ventura backs the program through its Economic Development department.</p></div>
      <div class="contact-aside__block"><h3>Questions?</h3><p>Email <a href="mailto:info@startupventura.com">info@startupventura.com</a> or read the <a href="faq.html#applying">FAQ</a>.</p></div>
    </aside>
  </div></div></section>
    <section class="section"><div class="wrap">${headC('Who can apply', 'Founders building here.', 'Early-stage founders based in or building in Ventura County, from idea stage to early revenue. Apply as the founder or a co-founder.')}<div class="eco-list">
      <div class="eco-item"><h3>Stage: idea to early revenue</h3><p>You do not need to be incorporated to apply. Accepted companies should be incorporated by kickoff.</p></div>
      <div class="eco-item"><h3>Place: Ventura County</h3><p>Based here, or committed to building here: base the company in the county and attend the weekly in-person day. Founders moving from out of the area or from outside the United States should read the <a href="soft-landing.html">soft-landing page</a> first.</p></div>
      <div class="eco-item"><h3>Time: 8 to 12 hours a week</h3><p>That covers the in-person day, office hours, mentor meetings, and work on your company between sessions, for 12 weeks. Students and founders with a full-time job can apply, case by case. Tell us in your application how you will make the time.</p></div>
      <div class="eco-item"><h3>Team: two or more preferred</h3><p>We prefer two or more founders with complementary skills. Strong solo founders should still apply; we decide case by case.</p></div>
      <div class="eco-item"><h3>Sector: any</h3><p>We expect the first cohort to include biotech, defense, and AI and software companies, and we read every application on the strength of the founder.</p></div>
      <div class="eco-item"><h3>Prior funding: case by case</h3><p>If you have already raised money, apply anyway. We review those case by case if the company is still early.</p></div>
    </div></div></section>
    <section class="section section--pale grain"><div class="wrap">${headC('After you apply', 'We pick founders, not decks.', 'A great founder with an early idea beats a polished deck and a mediocre team.')}<div class="steps"><div class="step"><div class="step__num">01</div><div class="step__content"><h3 class="step__title">Application</h3><p class="step__body">We weight the founder over the idea.</p></div></div><div class="step"><div class="step__num">02</div><div class="step__content"><h3 class="step__title">Screening Call</h3><p class="step__body">We listen for clarity, drive, and commitment.</p></div></div><div class="step"><div class="step__num">03</div><div class="step__content"><h3 class="step__title">Founder Deep-Dive</h3><p class="step__body">The core interview, where founder quality shows.</p></div></div></div><div class="entry-content" style="margin-top:28px;max-width:72ch"><p>We look for commitment to building in Ventura County, clarity about the problem and the customer, how fast you have executed so far, and how you take feedback. We prefer two or more founders with complementary skills. Traction helps, but it is not required.</p><p>Every applicant hears back. Decisions take four to six weeks from a complete application. We announce the start date with decisions.</p><p>Need to add something after you submit? Email <a href="mailto:info@startupventura.com">info@startupventura.com</a> with your company name in the subject line. Founders who are not accepted are welcome to apply to a later cohort.</p></div></div></section>
    <section class="section"><div class="wrap wrap--narrow">${head('Common questions', 'Before you apply.')}<div class="faq" style="margin-top:24px">${faqPick('Does it cost anything to apply?', 'Do I need to attend the workshop series before applying?', 'I have two ideas. Which should I apply with?', 'Can I update my application after submitting?', 'Can I get feedback if I am not accepted?', 'Can I reapply?', 'What is Demo Day?', 'What happens after Demo Day?')}</div><div class="btn-row" style="margin-top:28px;justify-content:flex-start">${APPS_OPEN ? startApplication('apply-faq') : `<a class="btn btn--blue btn--lg" href="#first-access">${AP.formBtn}</a>`}<a class="btn btn--outline btn--lg" href="faq.html#applying">All questions</a></div></div></section>` +
    ctaBand('Not looking to apply? Fund the founders who are.', 'none', { photo: 'smilingCrowd' }),
});

// THE FOUNDER APPLICATION → /founder-application (2026-12-30): the questions, the screens and why
// they work the way they do are in founder-application.mjs. The page itself holds the dates: before
// applications open it says when, and after they close it says so, without a rebuild. On a deploy
// preview the dates are off, so the application can be looked at before it opens.
page('founder-application.html', {
  title: 'Founder Application', titleExact: 'Founder Application | Startup Ventura',
  desc: 'Apply to Startup Ventura\'s Spring 2027 accelerator for Ventura County founders. No tuition, no fees, no equity.',
  canonical: `${SITE}/founder-application`, robots: 'noindex', stage: 'founder',
  body: founderStage({
    A, gsPhoto, submitLabel, film: FILM_FOUNDER, findUrl: PORTAL_FIND,
    openAt: APPS_OPEN_AT, closeAt: APPS_CLOSE_AT, graceHours: APPS_GRACE_HOURS, preview: process.env.CONTEXT === 'deploy-preview',
    honeypot: '<p class="nf-hp" hidden aria-hidden="true"><label>Do not fill this out if you are human: <input name="website" tabindex="-1" autocomplete="off"></label></p>',
    // Not .cf-turnstile yet: founder-stage.js adds that on the last screen. A token lasts five
    // minutes, and nobody fills in this application in five minutes.
    turnstile: TURNSTILE_SITE_KEY ? `<div class="sv-turnstile" data-turnstile data-sitekey="${TURNSTILE_SITE_KEY}" data-theme="dark" data-size="flexible"></div>` : '',
  }),
});

// MENTOR SIGN-UP → /mentor-signup (2026-12-29). The Give page's stage with a video first and one
// question a screen. The first question is expertise, because the new video ends on "Tell us what you
// know best, because we match on that." Luke: "id like the mentors to watch a short video before filling it out", and
// he chose that the video is encouraged, not required: Continue works at any time, and the order of
// events is also written beside the video for anyone who skips it.
// MENTOR_SIGNUP_FILM is the video on the first screen: the cut that says what to expect (version 3,
// 64.6 seconds, approved by Luke 2026-12-29). The /mentor page keeps FILM_MENTOR, the earlier film,
// which also has a vertical cut. A new cut needs a new file name, because /assets is cached a year.
// Since 2026-12-30 it is the whole mentor application (Luke: "the website form doesnt really do
// anything to help the mentor application in the portal. i love the overall look how can we align
// these things"). The submit function files the answers in the portal and passes a copy on to the
// Netlify form 'mentor', whose hidden field "portal" says whether that worked. The choices and the
// limits come from netlify/functions/lib/mentor-lists.mjs. Then the person goes to /thanks-mentor.
// Without JavaScript every screen shows in order as one long form. No coral here.
const MENTOR_SIGNUP_FILM = { file: `${A}/video/startup-ventura-mentor-expectations-v3-720p.mp4`, poster: `${A}/img/film/mentor-expectations-poster`, spoken: '1 minute 5 seconds', title: 'What to expect as a mentor, a Startup Ventura video' };
const MS_PHOTOS = {
  expertise: { key: 'handTalk', kind: 'side', focus: '50% 40%', phone: '50% 30%' },
  help: { key: 'circleTalk', kind: 'side', focus: '50% 40%', phone: '50% 30%' },
  time: { key: 'stringLightLaugh', kind: 'side', focus: '62% 30%', phone: '60% 20%' },
  why: { key: 'barFriends', kind: 'side', focus: '30% 30%', phone: '50% 25%' },
  details: { key: 'eveningCrowd', kind: 'side', focus: '50% 40%', phone: '50% 30%' },
};
// Tick boxes: they go to us as one line, in the hidden field `name`.
const msTicks = (name, list) => list.map(([id, l]) => { const o = l.replace('&', '&amp;'); return `<label class="ms-opt"><input type="checkbox" data-join="${name}" value="${o}"${id === 'other' ? ' data-other' : ''}><span>${o}</span></label>`; }).join('');
const msScreen = (id, up, step, title, inner, { lead = '', h = 2 } = {}) => `<section class="gs-screen" id="${id}" data-screen="${id}" data-up="${up}" data-photo="${MS_PHOTOS[id] ? MS_PHOTOS[id].kind : 'none'}" aria-labelledby="gs-${id}">
  <div class="gs-head">${step ? `<p class="ms-step">Question ${step} of 5</p>` : ''}<h${h} class="gs-h${h === 2 ? ' gs-h--q' : ''}" id="gs-${id}" tabindex="-1">${title}</h${h}>${lead ? `<p class="gs-lead">${lead}</p>` : ''}</div>
  ${inner}
</section>`;
const msNext = (to, loc, label = 'Next') => `<a class="gs-btn ms-btn" href="#${to}" data-next data-cta="mentor-step" data-cta-location="${loc}">${label}</a>`;
const mentorStage = () => `<a class="gs-skip" href="#main">Skip to content</a>
<div class="gs ms" data-at="welcome">
${Object.keys(MS_PHOTOS).map((id) => gsPhoto(id, MS_PHOTOS)).join('\n')}
<header class="gs-top"><a class="gs-logo" href="index.html"><img src="${A}/img/logo-white-notag.png" alt="Startup Ventura, home"></a><div class="gs-top__end"><a class="gs-ctl" href="#welcome" data-back hidden>Back</a><a class="gs-ctl gs-ctl--x" href="mentor.html" data-close aria-label="Close and leave the mentor sign-up"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></a></div></header>
<main class="gs-main" id="main">
<form class="ms-form" name="mentor" method="POST" data-netlify="true" data-netlify-honeypot="website" action="/thanks-mentor" data-redirect="/thanks-mentor" data-success="${FORM_SUCCESS.mentor || 'Thanks, we got it.'}" data-ga-event="mentor_inquiry" novalidate>
<input type="hidden" name="form-name" value="mentor">
<input type="hidden" name="subject" value="Mentor application">
<input type="hidden" name="source" value="mentor sign-up">
<input type="hidden" name="expertise" value="">
<input type="hidden" name="help" value="">
<input type="hidden" name="portal" value="">
${FORM_GUARD_FIELDS}
${msScreen('welcome', '', 0, 'Start with a <span class="gs-grad">short video.</span>', `<div class="ms-first">
    <div><video class="ms-video" controls playsinline preload="none" poster="${MENTOR_SIGNUP_FILM.poster}-1280.webp" width="1280" height="720" aria-label="${MENTOR_SIGNUP_FILM.title}, ${MENTOR_SIGNUP_FILM.spoken}"><source src="${MENTOR_SIGNUP_FILM.file}" type="video/mp4"></video><p class="ms-video-note">${MENTOR_SIGNUP_FILM.spoken}. It shows what happens after you apply.</p></div>
    <div class="ms-expect"><h2>What to expect</h2>${mentorOrder('ms-steps')}<p>${MENTOR_NO_PROMISE}</p></div>
  </div>
  <div class="ms-act">${msNext('expertise', 'mentor-signup-start', 'Continue to the questions')}<p class="ms-hint">Five short questions, and that is your whole application. <a href="${PORTAL_FIND}" data-cta="mentor-find" data-cta-location="mentor-signup-start">Already applied? Find your application.</a></p></div>`, { h: 1, lead: 'Mentor applications are open for the Spring 2027 cohort. Watch the video, then tell us what you know best.' })}
${msScreen('expertise', 'welcome', 1, 'What do you know best?', `<div class="ms-q ms-q--wide"><fieldset class="ms-opts ms-opts--chips" data-need="Pick at least one."><legend>What do you know best? Pick every area you could help with.</legend>${msTicks('expertise', EXPERTISE)}</fieldset>
    <div class="ms-field" data-other-box><label for="ms-other">Your other area</label><input id="ms-other" name="other_expertise" type="text" maxlength="${LIMITS.otherExpertise}"></div>
    <div class="ms-act">${msNext('help', 'mentor-signup-expertise')}</div></div>`, { lead: 'Pick every area you could help with. We match mentors to what each founder needs.' })}
${msScreen('help', 'expertise', 2, 'How would you like to help?', `<div class="ms-q"><fieldset class="ms-opts"><legend>How would you like to help? Pick any that fit.</legend>${msTicks('help', HELP_WAYS)}</fieldset>
    <div class="ms-act">${msNext('time', 'mentor-signup-help')}</div></div>`, { lead: 'Pick any that fit. Nothing here commits you.' })}
${msScreen('time', 'help', 3, 'How much time can you give?', `<div class="ms-q"><fieldset class="ms-opts"><legend>How much time can you give?</legend>${TIME.map(([, o]) => `<label class="ms-opt"><input type="radio" name="time" value="${o}" required><span>${o}</span></label>`).join('')}</fieldset>
    <div class="ms-act">${msNext('why', 'mentor-signup-time')}<p class="ms-hint">Mentors are unpaid volunteers. You can mentor in person in Ventura County or remotely.</p></div></div>`, { lead: 'Give what your schedule allows. One good conversation can change a founder\'s direction.' })}
${msScreen('why', 'time', 4, 'Why do you want to mentor?', `<div class="ms-q"><div class="ms-field"><label for="ms-why">Your answer <span>*</span></label><textarea id="ms-why" name="why" rows="5" maxlength="${LIMITS.why}" required aria-describedby="ms-why-left"></textarea><p class="ms-hint" id="ms-why-left" data-left="ms-why">Up to ${LIMITS.why} characters.</p></div>
    <div class="ms-act">${msNext('details', 'mentor-signup-why')}</div></div>`, { lead: 'A sentence or two is enough. Tell us what you would want a founder to get from you.' })}
${msScreen('details', 'why', 5, 'Where can we reach you?', `<div class="ms-q"><div class="ms-fields"><div class="ms-field"><label for="ms-name">Name <span>*</span></label><input id="ms-name" name="name" type="text" autocomplete="name" required></div><div class="ms-field"><label for="ms-email">Email <span>*</span></label><input id="ms-email" name="email" type="email" autocomplete="email" required></div><div class="ms-field"><label for="ms-org">Your role and company <span>*</span></label><input id="ms-org" name="organization" type="text" maxlength="${LIMITS.credential}" required></div><div class="ms-field"><label for="ms-years">Years of experience <span>*</span></label><input id="ms-years" name="years" type="number" inputmode="numeric" min="0" max="${LIMITS.years}" step="1" required></div><div class="ms-field ms-field--full"><label for="ms-link">LinkedIn address <em>(optional)</em></label><input id="ms-link" name="link" type="text" inputmode="url" maxlength="200" placeholder="linkedin.com/in/" autocomplete="url"></div></div>
    <label class="ms-opt ms-opt--one"><input type="checkbox" name="age" value="yes" required><span>I am 18 or older</span></label>
    ${TURNSTILE_SITE_KEY ? turnstileWidget('dark') : ''}
    <div class="ms-act"><button class="gs-btn ms-btn" type="submit">${submitLabel('Send my application')}</button><p class="ms-hint">We email you to confirm it is in. We only use your details for your application and to reply to you.</p></div>
    <p class="form__status" role="status" aria-live="polite"></p></div>`, { lead: 'This is the last question.' })}
</form>
</main></div>`;
page('mentor-signup.html', {
  title: 'Apply to Mentor', titleExact: 'Apply to Mentor | Startup Ventura',
  desc: 'Apply to mentor founders in Startup Ventura\'s first accelerator cohort: a short video, then five questions.',
  canonical: `${SITE}/mentor-signup`, robots: 'noindex', stage: 'mentor', body: mentorStage(),
});

// MENTOR → /mentor. Rebuilt 2026-11-26 as a light landing page on the /giving
// layout: indexed, in the sitemap and the footer, not in the main nav. Until
// 2026-12-29 it carried both an Apply to mentor button (to the portal) and a
// "Raise your hand" form, which Luke found confusing. Now it has one way in, the
// guided sign-up at /mentor-signup (mentorStage, below), and says what to expect.
// The form moved there with its name ('mentor', the same Netlify form name as before, so
// the CRM sync keeps filing it as a mentor signup). On a successful submit only,
// NF_SCRIPT fires the GA4 event mentor_inquiry once per page view, with no
// parameters: every field here is typed by the visitor, so none of it is sent to
// analytics. Since 2026-12-14 the form then goes to /thanks-mentor (Luke asked for
// a thank-you page per form, for conversion tracking by URL).
// The hidden subject field is the notification email's subject in Netlify Forms
// (submit.mjs adds the sender's name); the recipient is set in the Netlify
// dashboard. The "What mentors do" copy comes from Luke's answers of 2026-11-26.
// /thanks-mentor no longer fires mentor_lead on load: mentor_inquiry replaced it on
// 2026-11-26, and two events for one signup would count it twice.
page('mentor.html', {
  title: 'Mentor Startup Founders', titleExact: 'Mentor Startup Founders | Startup Ventura',
  desc: 'Mentor founders building companies in Ventura County through Startup Ventura, a 501(c)(3) nonprofit accelerator.',
  canonical: `${SITE}/mentor`,
  body: `<section class="section giving mentor"><div class="wrap"><div class="giving-layout mentor-layout">
    <div class="giving-intro mentor-intro"><p class="eyebrow eyebrow--flag">Mentor</p><h1 class="display giving__title">Mentor founders building in Ventura County.</h1>
      <p class="lede">Startup Ventura is a 501(c)(3) nonprofit accelerator. The first cohort starts in Spring 2027, and mentor applications are open.</p>
      <div class="mentor-apply"><p class="eyebrow mentor-apply__label">Mentor applications are open</p>${mentorApply('mentor-page', 'btn--blue btn--lg')}<p class="mentor-apply__note">A short video, then five questions. That is the whole application. <a href="${PORTAL_FIND}" data-cta="mentor-find" data-cta-location="mentor-page">Already applied? Find your application.</a></p></div>
      <div class="mentor-film"><p class="eyebrow mentor-film__label">Mentoring, in 63 seconds &middot; video</p>${filmCard('mentor-film-card', FILM_MENTOR)}<p class="mentor-film__note">A founder is stuck on a problem you solved years ago. We put you in the same room.</p></div>
    </div>
    <div class="giving-side mentor-side">
      <div class="contact-card giving-card"><h2 class="giving-card__title">What to expect</h2>${mentorOrder('mentor-order')}<p class="giving-card__lede mentor-order__note">${MENTOR_NO_PROMISE}</p><div class="mentor-order__go">${mentorApply('mentor-page-expect', 'btn--blue')}</div></div>
    </div>
    <div class="mentor-what"><h2 class="mentor-what__title">What mentors do</h2>
      <ul class="giving-points"><li>Lead a Lunch &amp; Learn.</li><li>Hold office hours with cohort founders.</li><li>Help a team get Demo Day ready.</li><li>Take one founder under your wing.</li></ul>
      <p class="mentor-what__terms">Give what your schedule allows. One good conversation can change a founder's direction. Mentors are unpaid volunteers. You can mentor in person in Ventura County or remotely.</p>
      ${eventPhoto('lights', { cls: 'mentor-what__photo' })}
    </div>
  </div></div></section>`,
});

// BOARD OF DIRECTORS INTEREST → /board-interest (form 'board' → /thanks-board →
// board_lead). Indexable, linked from About: an organic pipeline for future
// board members, not an ad lander.
page('board-interest.html', {
  title: 'Join the Board of Directors',
  desc: 'Express interest in serving on the Startup Ventura Board of Directors and help govern Ventura County\'s nonprofit startup accelerator.',
  canonical: `${SITE}/board-interest`,
  crumbsTrail: [['Home', 'index.html'], ['About', 'about.html'], ['Join the Board', '']],
  body: pageHead('Board of Directors', 'Help govern what we are building.', 'Startup Ventura is governed by a working board of operators. As the accelerator grows, so will the board.') +
    `<section class="section section--pale"><div class="wrap">${head('The expectations', 'Commitments for directors.', 'Board seats are working, volunteer positions. Every director makes the same commitments.')}
    <div class="eco-list" style="margin-top:28px">
      <div class="eco-item"><h3>Bi-monthly board meetings</h3><p>Attend bi-monthly board meetings, review the materials beforehand, and take part in discussion and decisions.</p></div>
      <div class="eco-item"><h3>Strategic guidance</h3><p>Advise on program development, partnerships and long-term direction.</p></div>
      <div class="eco-item"><h3>Ambassadorship</h3><p>Champion the mission in your own circles and make introductions to potential donors, mentors, partners, and community leaders.</p></div>
      <div class="eco-item"><h3>Events and engagement</h3><p>Show up to Startup Ventura events and fundraisers, and represent the organization to founders, sponsors, and partners.</p></div>
      <div class="eco-item"><h3>A 100% giving board</h3><p>There is no fixed dollar amount, but every director gives personally every year, and we ask that Startup Ventura sit among the top three charities you support. Beyond personal giving, directors help secure sponsorships, introductions, and outside funding.</p></div>
      <div class="eco-item"><h3>Governance and oversight</h3><p>Provide independent oversight and input on financial and organizational decisions, and weigh in on significant decisions.</p></div>
      <div class="eco-item"><h3>Communication</h3><p>Stay responsive between meetings and tell the board about conversations with donors and partners soon after they happen.</p></div>
      <div class="eco-item"><h3>Time and term</h3><p>Roughly 3 to 6 hours per month, with additional time around key events. Directors serve two-year terms, renewable.</p></div>
    </div></div></section>
    <section class="section"><div class="wrap wrap--narrow">${head('What we look for', 'Seven things we look for.')}<div class="entry-content" style="margin-top:8px"><ul>
      <li><strong>Mission alignment:</strong> you want Ventura County founders to build their companies here</li>
      <li><strong>Professional expertise:</strong> skills that strengthen governance, operations, or strategy, such as fundraising, finance, law, government relations, economic development, or community leadership</li>
      <li><strong>Community reach:</strong> respected standing in Ventura County or relevant networks, and the ability to open doors for sponsors, mentors, donors, partners, or talent</li>
      <li><strong>Reliability:</strong> consistent follow-through on meetings, events, and commitments</li>
      <li><strong>Cultural fit:</strong> collaborative and constructive in a small, hands-on governance group</li>
      <li><strong>Independence:</strong> no conflicts of interest that would interfere with fiduciary duties</li>
      <li><strong>Long-term value:</strong> a good director for today and for where Startup Ventura will be three years from now</li>
    </ul></div></div></section>
    <section class="section section--pale"><div class="wrap"><div class="contact-layout">
    <div>${head('Raise your hand', 'Tell us what you would bring.')}<div style="margin-top:28px">${form('board', 'Express interest', false, true, { twoCol: true, interest: ['Fundraising & development', 'Finance, legal, or governance', 'Marketing & communications', 'Technology & product', 'Community & partnerships'], interestLabel: 'Where could you contribute?', msgLabel: 'Why board service, and what you would bring', linkLabel: 'LinkedIn', redirect: '/thanks-board' })}</div></div>
    <aside class="contact-aside">
      ${eventPhoto('handTalk')}
      <div class="contact-card"><h3>The short version</h3><p>Bi-monthly meetings, 3 to 6 hours a month, two-year terms, and a 100% giving board with no fixed dollar amount.</p></div>
      <div class="contact-aside__block"><h3>You are in good company</h3><p>Our board includes a former Chief Revenue Officer of SevenRooms, a co-founder of Curri, and a SpaceX alum. <a href="about.html">Meet the current board</a>.</p></div>
      <div class="contact-aside__block"><h3>Questions?</h3><p><a href="mailto:info@startupventura.com">info@startupventura.com</a></p></div>
    </aside>
  </div></div></section>` +
    ctaBand('Prefer to support the mission financially?', 'none', { photo: 'fullRoom' }),
});

// INVESTORS → /invest (form 'invest' → /thanks-invest → investor_lead). Indexable,
// linked from the entry modal and footer. Startup Ventura is a 501(c)(3): it does
// NOT sell equity in itself and takes none in cohort companies. Language here is
// deliberately Rule 148-safe (nonprofit-hosted pitch events): no recommendations,
// no 'deal flow' / 'early looks' / 'vetted', no round terms, no returns talk.
// Facts still unconfirmed by Luke are left OUT rather than guessed.
// Partner portfolio highlights shown on /invest: companies that went through
// Plug and Play or gener8tor programs (roughly 2016 onward). These are the
// PARTNERS' outcomes, never Startup Ventura's, and the section says so. Each
// row: [partner, company, one-line fact, source URL]. Add only source-verified
// rows; an empty array hides the whole section.
const partnerPortfolio = [
  ['Plug and Play','Flutterwave','African payments company; raised a $250M Series D at a valuation above $3 billion in February 2022.','https://techcrunch.com/2022/02/16/african-fintech-flutterwave-triples-valuation-to-over-3b-after-250m-series-d'],
  ['Plug and Play','ApplyBoard','International student recruitment platform; raised a $300M Series D at a $3.2 billion valuation in June 2021.','https://www.applyboard.com/blog/applyboard-series-d-funding'],
  ['Plug and Play','Turing','AI training and talent platform; raised a $111M Series E at a $2.2 billion valuation in March 2025.','https://techcrunch.com/2025/03/06/turing-a-key-coding-provider-for-openai-and-other-llm-producers-raises-111m-at-a-2-2b-valuation'],
  ['Plug and Play','Owkin','AI drug discovery company; valued above $1 billion after Sanofi&rsquo;s $180M investment in November 2021.','https://tech.eu/2021/11/18/pharmaceutical-giant-sanofi-invests-180-million-in-french-medical-research-platform-owkin/'],
  ['Plug and Play','Esusu','Rent-reporting and credit-building fintech; raised a $130M Series B at a $1 billion valuation in January 2022.','https://techcrunch.com/2022/01/27/esusu-becomes-unicorn-with-softbank-vision-fund-2-led-130m-funding'],
  ['Plug and Play','BigID','Data security and privacy platform; raised a $70M Series D at a valuation above $1 billion in December 2020.','https://siliconangle.com/2020/12/16/data-protection-startup-bigid-raises-70m-1b-unicorn-valuation/'],
  ['Plug and Play','Zama','Fully homomorphic encryption company; raised a $57M Series B at a valuation above $1 billion in June 2025.','https://tech.eu/2025/06/25/zama-becomes-1st-i-fhe-unicorn-with-57m-raise-led-by-pantera-and-blockchange'],
  ['Plug and Play','Einride','Electric and autonomous freight company; began trading on Nasdaq in June 2026 after a SPAC merger.','https://www.truckingdive.com/news/einride-becomes-publicly-traded-company/822734/'],
  ['gener8tor','PrettyLitter','Health-monitoring cat litter subscription; Mars agreed to acquire it in 2021 for a reported $500M to $1B.','https://petsplusmag.com/mars-to-acquire-prettylitter-in-deal-worth-over-500m-report/'],
  ['gener8tor','Fiveable','Student learning platform; raised a $10M Series A led by Union Square Ventures in September 2021.','https://techcrunch.com/2021/09/28/fiveable-lands-10m-series-a-to-become-the-hallways-of-the-educational-internet'],
  ['gener8tor','Lumanu','Creator payments and management platform; raised a $12M Series A led by Origin Ventures in July 2021.','https://www.prnewswire.com/news-releases/lumanu-secures-12-million-in-series-a-funding-to-fuel-the-booming-creator-economy-301342984.html'],
  ['gener8tor','FactoryFix','Recruiting platform for manufacturers; raised a $10M Series A led by Grotech Ventures in January 2022.','https://roboticsandautomationnews.com/2022/01/21/factoryfix-raises-10-million-in-funding/48493/'],
  ['gener8tor','ThirdPartyTrust','Third-party cyber risk management platform; acquired by Bitsight in September 2022.','https://www.bitsight.com/blog/bitsight-announces-acquisition-thirdpartytrust'],
  ['gener8tor','Curate','Civic data platform that tracks local government minutes; acquired by FiscalNote in August 2021.','https://biztimes.com/badger-fund-of-funds-achieves-first-exit-with-madison-based-curate-acquisition/'],
  ['gener8tor','DATTUS','Industrial IoT connectivity company; acquired by Plex Systems in July 2018.','https://www.purdue.edu/newsroom/releases/2018/Q3/plex-systems-acquires-dattus%2C-which-began-as-a-purdue-based-startup%2C-to-accelerate-iiot-adoption.html'],
];
const investorFaq = [
  ['Can I invest in Startup Ventura itself?', 'No. Startup Ventura is a 501(c)(3) nonprofit (EIN 39-2204612). It has no shareholders, does not sell stock, notes, or any other security, and does not pay financial returns. If you want to fund the program, that is a tax-deductible gift or sponsorship through our <a href="give.html">Give page</a>. If you want to invest, you invest directly in the independent companies that come through the accelerator, on terms you work out with those founders. Startup Ventura is not a party to those investments.'],
  ['Does Startup Ventura take equity or a fee when I invest in a company?', 'No. The program takes no equity in cohort companies, charges founders no tuition and no fees, and receives no fee, carried interest, or success payment tied to any investment. It does not run a fund or a special purpose vehicle, and it does not pool or syndicate investments. Donors, sponsors, and grants cover operating costs, and the City of Ventura approved funding through its Economic Development department.'],
  ['How do I meet the companies?', 'Every cohort ends with an in-person Demo Day in front of investors. Demo Day is by invitation, and invitations go to people with investment or industry experience based on what you tell us on this form. After Demo Day, tell us which founders you would like to meet and we pass the request along. Founders decide whom they meet. Startup Ventura arranges introductions and nothing more.'],
  ['Do I need to be an accredited investor?', 'Not to join this list, attend Demo Day as an invited guest, mentor, or judge. Whether you may invest in a particular company is decided by that company and its counsel under the securities exemption it uses, and most early-stage rounds are limited to accredited investors. Startup Ventura does not verify accreditation and does not decide eligibility for any investment.'],
  ['What does Startup Ventura do, and not do, in a deal?', 'We introduce, convene, and educate. We do not recommend investments, provide investment, legal, or tax advice, evaluate companies for investment merit, negotiate or structure deals, hold or transmit funds, or receive any payment when an investment closes. Selection into the cohort reflects our program criteria and is not an endorsement of any company. Nothing on this site is an offer to sell or a solicitation of an offer to buy any security. Do your own diligence and consult your own advisers.'],
  ['Who sets the terms, valuation, and minimum check?', 'Each company does. Startup Ventura does not set, negotiate, or publish any company&rsquo;s round terms. Because the program takes no equity and charges nothing, there is no accelerator instrument on the cap table. We ask about your typical check size, stage, and sectors only so the introductions we make are useful to you and to the founders.'],
  ['What returns should I expect, and what is your track record?', 'We make no representation about any company&rsquo;s prospects or about returns. Early-stage private investments are illiquid, information is limited, and you may lose the entire amount you invest. Our first cohort launches in 2027, so we have no alumni outcomes to report yet. We can point to the program design, built with national accelerator brands like Plug and Play, and to the operators on our board. Once results exist we will publish factual cohort figures with dates and sources.'],
  ['Can I be involved without writing a check?', 'Yes. Investor mentors hold office hours or short sessions with cohort founders in the sectors they know, on a schedule they set. Demo Day needs judges and attendees. Sponsoring Demo Day is handled separately from investing, through <a href="mailto:sponsor@startupventura.com">sponsor@startupventura.com</a> and the Give page. None of these roles requires accreditation.'],
  ['If I mentor or judge, can I invest in a company I worked with?', 'Mentors and judges keep founder information confidential and disclose any existing or contemplated financial or personal relationship with a cohort company, and they step back from scoring that company. Any investment conversation is between you and the founder, in your personal capacity.'],
  ['Does giving to the program get me access to founders?', 'No. Giving and investing are separate. Donors and sponsors receive recognition and community: name or logo placement, impact reports, and event invitations. Access to founders is based on what founders need and is open to any qualified investor regardless of giving. Gifts to Startup Ventura are tax-deductible to the extent allowed by law.'],
];
page('invest.html', {
  title: 'Invest in Ventura County Founders',
  desc: 'For angels, funds, and family offices: Demo Day invitations, introductions to Ventura County cohort companies, and investor mentoring.',
  canonical: `${SITE}/invest`,
  crumbsTrail: [['Home', 'index.html'], ['Invest', '']],
  body: pageHead('Investors', 'Back the founders building here.', 'Every cohort ends with a Demo Day in front of investors. If you invest in early-stage companies, or want to, start here.') +
    `<section class="section section--tight"><div class="wrap">${headC('Two doors', 'Invest in the companies, or fund the program.')}<div class="card-grid card-grid--2">
      <div class="card"><div class="card__body"><p class="eyebrow">Invest in the companies</p><h3 class="card__title">You invest in founders, not in us.</h3><p class="card__text">Startup Ventura is a 501(c)(3). It has no shareholders and takes no equity in cohort companies. Investing means backing the independent companies that come through the accelerator, on terms you negotiate directly with those founders. Use the form below.</p></div></div>
      ${card('give.html', 'Support the program', 'Want to fund the accelerator itself?', 'That is a tax-deductible gift or sponsorship, kept separate from investing. It keeps the program free for founders.', 'Go to Give')}
    </div></div></section>
    <section class="section section--pale"><div class="wrap"><div class="contact-layout">
    <div>${head('Get on the list', 'Tell us how you invest.')}<div style="margin-top:28px">${form('invest', 'Join the investor list', false, true, { twoCol: true, interest: ['Angel investor', 'Angel group member', 'Venture capital fund', 'Family office', 'Corporate or strategic investor', 'Investor mentor or Demo Day judge', 'Exploring, not yet investing'], interestLabel: 'How do you invest?', msgLabel: 'Typical check size, stage, sectors, and what you are looking for', msgOptional: true, linkLabel: 'LinkedIn or firm website', redirect: '/thanks-invest' })}</div><p class="muted" style="margin-top:14px;font-size:14px">We ask about check size, stage, and sectors only so introductions are useful to you and to the founders. Startup Ventura does not verify accredited status; each company is responsible for confirming investor eligibility.</p></div>
    <aside class="contact-aside">
      ${eventPhoto('closeTalk')}
      <div class="contact-card"><h3>What you can expect</h3><p>An invitation to our in-person Demo Day, introductions to founders who want to meet you after they present, and the option to mentor cohort founders in the sectors you know. Founders arrive with no accelerator instrument on the cap table, because the program takes no equity.</p></div>
      <div class="contact-aside__block"><h3>On our board</h3><p>Our board includes a former Chief Revenue Officer of SevenRooms, a co-founder of Curri, and a SpaceX alum, and the 12-week program is designed with national accelerator brands like Plug and Play.</p></div>
      <div class="contact-aside__block"><h3>Not an offer</h3><p>Nothing on this site is an offer to sell or a solicitation of an offer to buy any security. Startup Ventura does not recommend investments or provide investment advice.</p></div>
      <div class="contact-aside__block"><h3>Questions?</h3><p><a href="mailto:info@startupventura.com">info@startupventura.com</a></p></div>
    </aside>
  </div></div></section>
    ${partnerPortfolio.length ? `<section class="section section--pale"><div class="wrap">${head('From our partners', 'Companies our partners have backed.', 'Startup Ventura designed its 12-week program with national accelerator brands like Plug and Play and works with gener8tor on workforce grant applications. These are a few of the companies Plug and Play has backed and gener8tor&rsquo;s accelerators have graduated over the past decade. They are our partners&rsquo; outcomes, not ours, and they are not investment recommendations; they show the caliber of the companies our partners have worked with.')}<div class="card-grid card-grid--2" style="margin-top:28px">${['Plug and Play', 'gener8tor'].map((pn) => `<div class="card"><div class="card__body"><p class="eyebrow">${pn}</p><ul class="portfolio-list">${partnerPortfolio.filter((r) => r[0] === pn).map(([, co, fact, src]) => `<li><strong>${co}</strong><span>${fact}</span>${src ? ` <a class="portfolio-src" href="${src}" target="_blank" rel="noopener" aria-label="Source for ${co}">&nearr;</a>` : ''}</li>`).join('')}</ul></div></div>`).join('')}</div></div></section>` : ''}
    <section class="section"><div class="wrap wrap--narrow">${head('Investor questions', 'Ten questions investors ask.')}<div class="faq" style="margin-top:24px">${investorFaq.map(([q, a]) => `<details class="faq__item"><summary class="faq__q">${q}</summary><div class="faq__a"><p>${a}</p></div></details>`).join('')}</div></div></section>` +
    ctaBand('Would rather fund the program than the companies?', 'none', { photo: 'fullRoom' }),
});

// WORKSHOPS → /workshop (form 'workshop' → /thanks-workshop → workshop_lead)
page('workshop.html', {
  title: 'Founder Workshops: Save a Seat',
  robots: 'noindex',
  desc: 'Get first invitations to Startup Ventura\'s founder workshop series in Ventura County: practical sessions on starting and growing a company, free to attend.',
  canonical: `${SITE}/workshop`,
  body: pageHead('Workshops', 'Free founder workshops in Ventura County.', 'Practical sessions on starting and growing a company in Ventura County. Seats are limited and invitations go to this list first.') +
    `<section class="section section--pale"><div class="wrap"><div class="contact-layout">
    <div>${head('Workshop invitations', 'Get the first invitation.')}<div style="margin-top:28px">${form('workshop', 'Get workshop invitations', false, true, { twoCol: true, msgLabel: 'What do you want to learn?', msgOptional: true, redirect: '/thanks-workshop' })}</div></div>
    <aside class="contact-aside">
      <div class="contact-card"><h3>Who it is for</h3><p>Anyone in Ventura County with an idea, a side project, or an early company. No pitch deck required.</p></div>
      <div class="contact-aside__block"><h3>What it costs</h3><p>Workshops are free to attend, funded by the community partners behind Startup Ventura.</p></div>
      <div class="contact-aside__block"><h3>Where it leads</h3><p>The workshop series is the on-ramp to our accelerator, whose first cohort launches Spring 2027.</p></div>
      <div class="contact-aside__block"><h3>Questions?</h3><p><a href="mailto:info@startupventura.com">info@startupventura.com</a></p></div>
    </aside>
  </div></div></section>` +
    ctaBand('Help keep founder programming free.', 'none', { photo: 'smilingCrowd' }),
});

// "Add our events to your calendar": a button on /events that opens a dialog. Pick a feed,
// then an app. Every choice here is a subscription, so later changes reach people by
// themselves; the one-time copies live beside each event and say what they are.
// /events#calendar opens it directly (the thank-you page and /workshops link there).
// Phones cannot subscribe from the Google Calendar app (Android or iPhone, per Google's
// help page), so on a phone the Google choice explains what to do and never falls back to a copy.
const calendarOpener = `<div class="cal-open"><button class="btn btn--blue" type="button" id="sv-cal-open" aria-haspopup="dialog" hidden>Add our events to your calendar</button>
      <p class="cal-open__note">${datedCount ? 'Subscribe once and every new date, change or cancellation shows up by itself.' : 'We are setting dates now. Subscribe once and each event shows up in your calendar after we set its date.'}</p>
      <noscript><p class="cal-open__note">Subscribe in your calendar app with one of these addresses: ${FEED_LINKS.map((f) => `<a href="${f.apple}">${f.label}</a>`).join(' &middot; ')}</p></noscript></div>`;
const CAL_APPS = [['google', 'Google Calendar', 'On a computer'], ['apple', 'Apple Calendar', 'iPhone, iPad or Mac'], ['outlook', 'Outlook.com', 'Personal account'], ['office', 'Outlook for work or school', 'Microsoft 365 account']];
const calendarDialog = `<dialog class="cal-dialog" id="sv-cal" aria-labelledby="sv-cal-title"><div class="cal-dialog__inner">
    <button class="bio-modal__close" type="button" id="sv-cal-close" aria-label="Close">&times;</button>
    <h2 class="cal-dialog__title" id="sv-cal-title">Add our events to your calendar</h2>
    ${FEED_PREVIEW ? '<p class="cal-dialog__preview"><strong>Preview only.</strong> These links subscribe you to a test calendar that stops working later. Remove it when you are done.</p>' : ''}
    <fieldset class="cal-feeds"><legend>1. Which events?</legend>${FEED_LINKS.map((f, i) => `<label class="cal-feed"><input type="radio" name="sv-cal-feed" value="${f.key}"${i ? '' : ' checked'}><span><strong>${f.label}</strong><small>${esc(f.note)}</small></span></label>`).join('')}</fieldset>
    <p class="cal-dialog__step" id="sv-cal-step">2. Which calendar do you use?</p>
    <div class="cal-apps" role="group" aria-labelledby="sv-cal-step">${CAL_APPS.map(([key, label, note]) => `<a class="cal-app" data-cal-app="${key}" href="${esc(FEED_LINKS[0][key])}"${key === 'apple' ? '' : ' target="_blank" rel="noopener"'}><strong>${label}</strong><small>${note}</small></a>`).join('')}</div>
    <div class="cal-phone" id="sv-cal-phone" role="status" hidden></div>
    <div class="cal-copy"><label for="sv-cal-url">Another app? Copy the link and paste it where your calendar says &ldquo;subscribe&rdquo; or &ldquo;add from URL.&rdquo;</label><div class="cal-copy__row"><input id="sv-cal-url" type="text" readonly value="${esc(FEED_LINKS[0].copy)}"><button class="btn btn--outline" type="button" id="sv-cal-copy">Copy link</button></div><p class="cal-copy__status" id="sv-cal-status" role="status"></p></div>
    <p class="cal-dialog__note">This is a live subscription, so you never need to add it again. New events and changes can take up to a day or so to appear, because calendar apps choose when to refresh.</p>
  </div></dialog>
  <script>(function(){var d=document.getElementById('sv-cal'),o=document.getElementById('sv-cal-open');if(!d||!o||!d.showModal)return;
  var F=${JSON.stringify(Object.fromEntries(FEED_LINKS.map((f) => [f.key, f]))).replace(/</g, '\\u003c')};
  var url=document.getElementById('sv-cal-url'),phone=document.getElementById('sv-cal-phone'),status=document.getElementById('sv-cal-status'),apps=d.querySelectorAll('[data-cal-app]');
  var ua=navigator.userAgent,onPhone=/Android|iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function feed(){return F[d.querySelector('input[name="sv-cal-feed"]:checked').value];}
  function sent(app){try{var p={calendar_feed:feed().key,calendar_app:app};if(window.dataLayer){dataLayer.push(Object.assign({event:'calendar_subscribe'},p));}if(window.gtag){gtag('event','calendar_subscribe',p);}}catch(e){}}
  function fill(){var f=feed();apps.forEach(function(a){a.href=f[a.getAttribute('data-cal-app')];});url.value=f.copy;status.textContent='';}
  function open(){fill();phone.hidden=true;if(!d.open)d.showModal();}
  o.hidden=false;o.addEventListener('click',open);
  document.getElementById('sv-cal-close').addEventListener('click',function(){d.close();});
  d.addEventListener('click',function(e){if(e.target===d)d.close();});
  d.addEventListener('close',function(){if(location.hash==='#calendar')history.replaceState(null,'',location.pathname+location.search);});
  d.addEventListener('change',fill);
  apps.forEach(function(a){a.addEventListener('click',function(e){var app=a.getAttribute('data-cal-app');
    if(app==='google'&&onPhone){e.preventDefault();phone.hidden=false;phone.innerHTML='<p><strong>Google Calendar needs a computer for this step.</strong> Its phone app cannot subscribe to a calendar from a link.</p><p>On a computer, open <strong>startupventura.com/events</strong> and choose Google Calendar. You do this once. After that, our events show in the app on your phone too, as long as it uses the same Google account.</p>';phone.scrollIntoView({block:'nearest'});sent('google_phone_notice');return;}
    phone.hidden=true;sent(app);});});
  function copied(ok){status.textContent=ok?'Link copied.':'Select the link above and copy it by hand.';if(ok)sent('copy');else url.select();}
  document.getElementById('sv-cal-copy').addEventListener('click',function(){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url.value).then(function(){copied(true);},function(){copied(false);});}else{url.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}copied(ok);}});
  url.addEventListener('focus',function(){url.select();});
  function fromHash(){if(location.hash==='#calendar')open();}
  window.addEventListener('hashchange',fromHash);fromHash();})();</script>`;

// EVENTS → /events (form 'events' → /thanks-events → events_subscribe).
// Full events page: fall workshop schedule + calendar subscribe + invite list.
// Hidden until SHOW_EVENTS_NAV flips: no nav tab, noindex, out of sitemap.
page('events.html', {
  title: 'Events: Workshops & Community', crumbsTrail: [['Home', 'index.html'], ['Events', '']],
  robots: SHOW_EVENTS_NAV ? undefined : 'noindex',
  desc: 'Startup Ventura events for Ventura County small businesses and founders: the free workshop series and Demo Day. RSVP and subscribe to the calendar.',
  canonical: `${SITE}/events`,
  body: pageHead('Events', 'Be in the room.', 'Free workshops for Ventura County small businesses and founders. We are setting dates now. Plus Lunch &amp; Learns and Demo Day. Get on the list and we will email you every invitation.', true, { photo: 'fullRoom', dark: true }) +
    `<section class="section"><div class="wrap wrap--narrow">${headC('The schedule', 'The workshop series and beyond.', 'Free sessions on starting and growing a business. We are setting dates now; invitations go out by email first.')}
    ${calendarOpener}
    ${workshopEvents.length ? `<ol class="event-list">${workshopEvents.map((e) => `<li class="event-row${e.status === 'cancelled' ? ' event-row--off' : ''}"${e.at ? ` id="${anchorFor(e)}"` : ''}>${eventDate(e)}<div>
      <h3 class="event-row__title">${e.benefit ? `<a href="benefit.html">${esc(e.title)}</a>` : esc(e.title)}</h3>
      ${e.at ? `<p class="event-row__when">${eventWhen(e)}</p>` : ''}
      ${e.desc ? `<p class="event-row__desc">${esc(e.desc).replace(/\n+/g, '<br>')}</p>` : ''}
      ${e.benefit ? '<p><a class="event-rsvp__link" href="benefit.html#rsvp">Details and tickets</a></p>' : !e.at || e.status === 'cancelled' ? '' : `<p>${e.link ? `<a class="event-rsvp__link" href="${esc(e.link)}" target="_blank" rel="noopener">Details and RSVP</a>` : `<a class="event-rsvp__link" data-rsvp-open href="${NOTION_RSVP_FORM_URL}" target="_blank" rel="noopener">RSVP</a>`}</p>`}
      ${e.benefit ? `<p class="event-row__add">Save just this event: <a href="${benefitGcal()}" target="_blank" rel="noopener">Google</a> &middot; <a href="${BENEFIT_ICS}">Apple / Outlook</a>. A one-time copy that will not update.</p>` : !e.at || e.status === 'cancelled' ? '' : `<p class="event-row__add">Save just this event: <a href="${esc(googleCopyUrl(e, e.at))}" target="_blank" rel="noopener">Google</a> &middot; <a href="${icsFile(e)}">Apple / Outlook</a>. A one-time copy that will not update.</p>`}
    </div>${e.tag ? `<span class="event-tag">${esc(e.tag)}</span>` : ''}</li>`).join('')}</ol>` : `<p class="muted" style="margin-top:12px">The next series is being scheduled now. Get on the list below and you will hear first.</p>`}
    <div class="event-photos">${eventStrip(['highTable', 'tableGroup', 'circleTalk'])}</div></div></section>
    <section class="section section--pale"><div class="wrap"><div class="contact-layout">
    <div>${head('Get invited', 'Get every invitation first.')}<div style="margin-top:28px">${form('events', 'Get event invites', false, false, { redirect: '/thanks-events' })}</div></div>
    <aside class="contact-aside">
      <div class="contact-aside__block"><h3>What is coming</h3><p>The workshop series above, weekly Lunch &amp; Learns during the cohort, and a Demo Day in front of invited investors.</p></div>
      <div class="contact-aside__block"><h3>Questions?</h3><p><a href="mailto:info@startupventura.com">info@startupventura.com</a></p></div>
    </aside>
  </div></div></section>
  <div class="rsvp-modal" id="sv-rsvp-modal" role="dialog" aria-modal="true" aria-label="RSVP form" hidden><div class="rsvp-modal__card"><button class="rsvp-modal__close" type="button" aria-label="Close">&times;</button><iframe id="sv-rsvp-frame" title="RSVP form"></iframe></div></div>
  ${calendarDialog}
  <script>(function(){var m=document.getElementById('sv-rsvp-modal');var fr=document.getElementById('sv-rsvp-frame');if(!m)return;
  function openM(){if(!fr.src)fr.src='${NOTION_RSVP_FORM_EMBED}';m.hidden=false;document.body.style.overflow='hidden';try{if(window.dataLayer){dataLayer.push({event:'rsvp_open'});}if(window.gtag){gtag('event','rsvp_open');}}catch(e){}}
  function closeM(){m.hidden=true;document.body.style.overflow='';}
  document.querySelectorAll('[data-rsvp-open]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();openM();});});
  m.addEventListener('click',function(e){if(e.target===m)closeM();});
  m.querySelector('.rsvp-modal__close').addEventListener('click',closeM);
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeM();});})();</script>` +
    ctaBand('Help keep these events free.', 'none', { photo: 'phoneUp' }),
});

// ANNUAL BENEFIT, /benefit (added 2026-11-12). The event took place on 2026-12-09. Since
// then the page is a thank-you: the rooftop photo, the sponsors, and what comes next (mentor
// applications, founder applications). Ticketing (the Zeffy embed), the sponsor levels, the
// calendar and directions links and the Event schema left the page that day; they are in git
// history at e045145 for the next benefit. The header button, home hero slide and pop-up
// further up are still in this file behind BENEFIT_LIVE, which is now false for good.
// "Brought to you by" on the event page: [name, file in img/sponsors, intrinsic width, height, site, 'wide' for a long one-line wordmark].
const benefitPresenters = [
  ['Ventura County Credit Union', 'ventura-county-credit-union.png', 526, 130, 'https://www.vccuonline.net/'],
  ['Paylocity', 'paylocity.webp', 560, 144, 'https://www.paylocity.com/'],
  ['Marsh Agency', 'marsh-agency.webp', 720, 69, 'https://www.marshmma.com/', 'wide'],
  ['VensureHR', 'vensurehr.webp', 688, 129, 'https://www.vensure.com/'],
];
// Gold sponsors of the benefit get a featured black tile above the other logos: [name, file in img/sponsors, intrinsic width, height, site or ''].
// The PNG path is also loaded by the December newsletter, so keep that file name.
const benefitGold = [
  ['Nu-Line Partners Inc.', 'nu-line-partners.png', 565, 219, 'https://www.nu-linepartnersinc.com/'],
];
page('benefit.html', {
  titleExact: 'Startup Ventura Annual Benefit | Dec 9, 2026',
  desc: 'The Startup Ventura Annual Benefit took place on Wednesday, December 9, 2026, on the Transmission Brewing rooftop in Ventura. Thank you to the sponsors and guests who came.',
  canonical: benefitUrl,
  ogImage: `${SITE}/assets/img/og/benefit-square.png`,
  body: `<section class="benefit-hero">
  <div class="benefit-hero__photo">${benefitPhoto({ cls: 'benefit-hero__img', eager: true })}<div class="wrap benefit-hero__pillrow"><p class="benefit-pill">Thank you</p></div></div>
  <div class="wrap benefit-hero__row">
    <div class="benefit-card benefit-hero__card"><p class="eyebrow">Startup Ventura Annual Benefit</p>${benefitHeadline('h1')}<p class="benefit-when"><span class="benefit-when__date">${BENEFIT_DAY_SHORT}</span><span class="benefit-when__meta"><span>${BENEFIT_DAY.split(',')[0]}</span><span>2026</span></span></p><p class="benefit-card__line">Thank you to everyone who joined us on the rooftop, and to the sponsors who backed the night. Tickets and sponsorships fund the inaugural Spring 2027 cohort.</p><div class="benefit-card__actions">${mentorApply('benefit-hero', 'btn--blue btn--lg')}${apply(AP.btnFounder, 'btn--ghost btn--lg', 'benefit-hero')}</div></div>
    ${benefitDate('page')}
  </div>
</section>
<section class="benefit-presenters" aria-labelledby="benefit-presenters-label"><div class="wrap"><p class="eyebrow benefit-presenters__label" id="benefit-presenters-label">Thank you to our sponsors</p>${benefitGold.map(([n, f, w, h, u]) => { const img = `<img class="benefit-gold__logo" src="${A}/img/sponsors/${f}" alt="${n}" width="${w}" height="${h}" loading="lazy" decoding="async">`; return `<div class="benefit-gold"><p class="benefit-gold__label">Gold sponsor</p>${u ? `<a class="benefit-gold__link" href="${u}" target="_blank" rel="noopener" data-cta="benefit-presenter" data-cta-location="benefit-presenters">${img}</a>` : img}</div>`; }).join('')}<ul class="benefit-presenters__row${benefitPresenters.length === 4 ? ' benefit-presenters__row--4' : ''}">${benefitPresenters.map(([n, f, w, h, u, shape]) => `<li><a class="benefit-presenter${shape ? ` benefit-presenter--${shape}` : ''}" href="${u}" target="_blank" rel="noopener" data-cta="benefit-presenter" data-cta-location="benefit-presenters"><img src="${A}/img/sponsors/${f}" alt="${n}" width="${w}" height="${h}" loading="lazy" decoding="async"></a></li>`).join('')}</ul></div></section>
${benefitReel('benefit', { sponsors: false })}
<section class="section benefit-night"><div class="wrap">${head('After the benefit', 'Two ways to join the first cohort.')}<div class="card-grid card-grid--2">${card(MENTOR_SIGNUP, 'Mentors', 'Mentor applications are open', 'Coach the founders in our first cohort. Give what your schedule allows.', 'Apply to mentor')}${card('apply.html', 'Founders', AP.card, AP.listLine, AP.btn)}</div></div></section>` +
    ctaBand('Back the Spring 2027 cohort.', 'partner', { note: 'Funds the inaugural Spring 2027 cohort.', photo: 'phoneUp' }),
});

// THANK YOU — post-donation page. Zeffy's custom redirect (set via Zeffy
// support) points here after a completed gift, so this is where the donation
// conversion fires. noindex (not a page anyone should find via search).
const confettiScript = `<script>
(function(){
  var canvas=document.getElementById('sv-confetti'); if(!canvas) return;
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  var ctx=canvas.getContext('2d'), DPR=Math.min(window.devicePixelRatio||1,2), W,H;
  function size(){W=canvas.width=innerWidth*DPR;H=canvas.height=innerHeight*DPR;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';}
  size(); addEventListener('resize',size);
  // The brand tokens from main.css, by value: sky, steel, blue, navy (the four wave bands of
  // the mark), then coral and coral-light. Four blues to two corals keeps the mix mostly blue.
  // The portal's confetti reads the same six tokens.
  var COLORS=['#78B4D8','#5484A8','#30609C','#243C48','#EA5A3D','#FF8A80'];
  var parts=[], raf=null, running=false, G=0.14*DPR;
  function rnd(a,b){return a+Math.random()*(b-a);}
  function spawn(n,x,y,a0,a1,pmin,pmax){
    for(var i=0;i<n;i++){
      var ang=rnd(a0,a1), sp=rnd(pmin,pmax);
      parts.push({x:x,y:y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,
        w:rnd(6,13)*DPR,h:rnd(9,18)*DPR,rot:rnd(0,6.28),vr:rnd(-.3,.3),
        color:COLORS[(Math.random()*COLORS.length)|0],life:0,ttl:rnd(180,340),
        sway:rnd(.4,1.8),swayr:rnd(0,6.28),circle:Math.random()<.28});
    }
  }
  function party(){
    // two bottom-corner cannons firing inward-up + a wide top rain = lots of confetti
    spawn(150, W*0.04, H*0.98, -1.35, -0.75, 13*DPR, 20*DPR);
    spawn(150, W*0.96, H*0.98, -2.39, -1.79, 13*DPR, 20*DPR);
    spawn(160, W*0.5, -20*DPR, 1.15, 1.99, 4*DPR, 9*DPR);
    if(!running){running=true; raf=requestAnimationFrame(tick);}
  }
  function tick(){
    ctx.clearRect(0,0,W,H);
    for(var i=parts.length-1;i>=0;i--){
      var p=parts[i]; p.life++; p.vy+=G;
      p.x+=p.vx+Math.sin(p.life*0.05+p.swayr)*p.sway*DPR; p.y+=p.vy; p.rot+=p.vr;
      var a=p.life>p.ttl-50?Math.max(0,(p.ttl-p.life)/50):1;
      ctx.save(); ctx.globalAlpha=a; ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.fillStyle=p.color;
      if(p.circle){ctx.beginPath();ctx.arc(0,0,p.w/2,0,6.29);ctx.fill();}
      else ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);
      ctx.restore();
      if(p.y>H+60||p.life>p.ttl) parts.splice(i,1);
    }
    if(parts.length) raf=requestAnimationFrame(tick); else running=false;
  }
  if(reduce) return; // no motion for those who opt out
  party(); // one burst (two, 650 ms apart, until 2026-12-14)
  var again=document.getElementById('sv-confetti-again');
  if(again) again.addEventListener('click',function(){party();});
})();
</script>`;

// Donation conversion. Fires when a donor reaches this page after completing on
// Zeffy. Fill in the Google Ads conversion send_to once the Ads conversion
// action exists; the GA4 'donate' event works as soon as analytics is live.
const conversionScript = `<script>
(function(){try{
  if(window.dataLayer){ window.dataLayer.push({event:'donate',transaction_source:'zeffy'}); }
  if(window.gtag){
    gtag('event','donate',{transaction_source:'zeffy'});
    /* Google Ads: replace AW-XXXXXXXXXX/LABEL with your conversion action, then uncomment:
    gtag('event','conversion',{send_to:'AW-XXXXXXXXXX/LABEL'}); */
  }
}catch(e){}})();
</script>`;

page('thank-you.html', {
  title: 'Thank You',
  robots: 'noindex',
  desc: 'Thank you for supporting Startup Ventura and the founders building in Ventura County.',
  body: `<canvas id="sv-confetti" aria-hidden="true"></canvas>
  <section class="section thankyou"><div class="wrap wrap--narrow" style="text-align:center;position:relative;z-index:2">
    <p class="eyebrow eyebrow--flag">Thank you</p>
    <h1 class="display">You just helped a founder build here.</h1>
    <p class="lede" style="margin-inline:auto">Your gift funds the inaugural Spring 2027 cohort: mentors, investor introductions and the program around them. Thank you.</p>
    <div class="btn-row" style="margin-top:30px"><a class="btn btn--blue" href="index.html">Back to home</a><a class="btn btn--outline" href="donor-wall.html">See the donor wall</a></div>
    ${eventPhoto('hug', { cls: 'thankyou__photo' })}
    <h2 class="display thankyou__h2">See what your gift does.</h2>
    ${giftCalc('thank-you', { start: 100, give: false })}
    <p class="muted" style="margin-top:34px;font-size:14px;max-width:60ch;margin-inline:auto">A receipt is on its way to your inbox from Zeffy. Startup Ventura is a 501(c)(3) nonprofit (EIN 39-2204612); your donation is tax-deductible to the extent allowed by law.</p>
    <button id="sv-confetti-again" class="thankyou__again" type="button">Celebrate again &#127881;</button>
  </div></section>
  ${confettiScript}${conversionScript}`,
});

// /connected — success page for the /connect form (both the AJAX redirect and
// Netlify's native-POST action land here). Unlisted + noindex. Fires the GA4
// generate_lead event, which is the clean Google Ads conversion for the paid
// funnel: only real conversation requests ever reach this URL, unlike the
// form_submit event which fires for every form on the site.
page('connected.html', {
  title: 'Talk Soon',
  robots: 'noindex',
  desc: 'Your conversation request is in. A member of the Startup Ventura team will reach out to set up time with founder Luke Erickson.',
  canonical: `${SITE}/connected`,
  body: `<canvas id="sv-confetti" aria-hidden="true"></canvas>
  <section class="section thankyou"><div class="wrap wrap--narrow" style="text-align:center;position:relative;z-index:2">
    <p class="eyebrow eyebrow--flag">Connected</p>
    <h1 class="display">Your request is in.</h1>
    <p class="lede" style="margin-inline:auto">A member of our team will reach out within a day or two to set up time with our founder, Luke Erickson.</p>
    <div class="btn-row" style="margin-top:30px"><a class="btn btn--blue" href="index.html">See what we are building</a><a class="btn btn--outline" href="impact.html">Explore the impact</a></div>
    <p class="muted" style="margin-top:34px;font-size:14px;max-width:60ch;margin-inline:auto">Prefer email? Reach us anytime at <a href="mailto:info@startupventura.com">info@startupventura.com</a>.</p>
    <button id="sv-confetti-again" class="thankyou__again" type="button">Celebrate again &#127881;</button>
  </div></section>
  ${confettiScript}<script>(function(){try{if(window.dataLayer){window.dataLayer.push({event:'generate_lead',form_name:'connect'});}if(window.gtag){gtag('event','generate_lead',{form_name:'connect'});}}catch(e){}})();</script>`,
});

// Ad-funnel success pages — one per funnel so each fires its own GA4 event
// (clean per-campaign conversions) and each URL doubles as a remarketing
// audience. Thank-you pattern: confetti, noindex.
// 2026-12-14: thank-you pages for the mentor, contact and newsletter forms. Those
// forms already send their events on a successful submit (mentor_inquiry,
// contact_inquiry, form_submit), so their pages pass no `event`: the page view of
// the URL is the new signal, and one signup still sends one event. `quiet` drops
// the confetti; `actions` replaces the two default buttons.
// NEVER point a form at /thank-you (the donation page).
const funnelThanks = (file, o) => page(file, {
  title: o.title,
  robots: 'noindex',
  desc: o.desc,
  canonical: `${SITE}/${file.replace('.html', '')}`,
  body: `${o.quiet ? '' : '<canvas id="sv-confetti" aria-hidden="true"></canvas>'}
  <section class="section thankyou"><div class="wrap wrap--narrow" style="text-align:center;position:relative;z-index:2">
    <p class="eyebrow eyebrow--flag">${o.eyebrow}</p>
    <h1 class="display">${o.h1}</h1>
    <p class="lede" style="margin-inline:auto">${o.lede}</p>
    ${o.quote ? `<div style="margin-top:34px">${MEAD_QUOTE}</div>` : ''}${o.extra || ''}
    <div class="btn-row" style="margin-top:30px">${o.actions || `<a class="btn btn--blue" href="${o.primary[1]}">${o.primary[0]}</a><a class="btn btn--outline" href="${o.secondary[1]}">${o.secondary[0]}</a>`}</div>
    <p class="muted" style="margin-top:34px;font-size:14px;max-width:60ch;margin-inline:auto">Prefer email? Reach us anytime at <a href="mailto:info@startupventura.com">info@startupventura.com</a>.</p>
    ${o.quiet ? '' : '<button id="sv-confetti-again" class="thankyou__again" type="button">Celebrate again &#127881;</button>'}
  </div></section>
  ${o.quiet ? '' : confettiScript}${o.event ? `<script>(function(){try{if(window.dataLayer){window.dataLayer.push({event:'${o.event}'});}if(window.gtag){gtag('event','${o.event}');}}catch(e){}})();</script>` : ''}`,
});

funnelThanks('thanks-apply.html', {
  title: AP.thanks.title, eyebrow: AP.thanks.eyebrow, event: 'founder_lead',
  desc: AP.thanks.desc,
  h1: AP.thanks.h1,
  lede: AP.thanks.lede,
  primary: AP.thanks.primary || ['See the program', 'accelerator.html'], secondary: ['Read the FAQ', 'faq.html#applying'],
});
// After the founder application. The portal gives the same answer whether it stored the application
// or already had one from that address, so nothing here may promise that this one was stored.
funnelThanks('thanks-founder.html', {
  title: 'Check Your Email', eyebrow: 'Founder application', event: 'founder_application',
  desc: 'What happens after you apply to Startup Ventura\'s Spring 2027 accelerator.',
  h1: 'Check your email.',
  lede: 'We wrote to the lead founder&rsquo;s address. The email confirms that your application is in, or says what to do if we already had one from that address. If it does not arrive, look in the spam folder.',
  extra: `<div class="thanks-next"><h2 class="thanks-next__title">What happens next</h2>${founderTimeline(APPS_CLOSE_AT, 'mentor-order', { sent: true })}<p class="thanks-next__note">Your answers are still saved in this browser, in case you need them. On a shared computer, clear them now. <span style="display:block;margin-top:12px"><button type="button" class="btn btn--outline" id="fa-clear">Clear my answers</button></span></p></div>
  <script>(function(){var b=document.getElementById('fa-clear');b.addEventListener('click',function(){try{Object.keys(localStorage).forEach(function(k){if(k.indexOf('sv.founder-application.')===0){localStorage.removeItem(k);}});}catch(e){}b.closest('p').textContent='Your answers are cleared from this browser.';});})();</script>`,
  actions: `<a class="btn btn--blue" href="${PORTAL}/sign-in?tab=create" data-cta="founder-portal" data-cta-location="thanks-founder">Create an account to follow it</a><a class="btn btn--outline" href="${PORTAL_FIND}">Find an earlier application</a>`,
});
funnelThanks('thanks-mentor.html', {
  title: 'Your Mentor Application Is In', eyebrow: 'Mentor',
  desc: 'Thank you for offering your experience to Ventura County founders through Startup Ventura.',
  h1: 'Thank you. Your application is in.',
  lede: 'You are done. We are sending an email to confirm it, with a link that shows where your application stands.',
  extra: `<div class="thanks-next"><h2 class="thanks-next__title">What happens next</h2>${mentorOrder('mentor-order', MENTOR_AFTER)}<p class="thanks-next__note">${MENTOR_NO_PROMISE}</p></div>
    <div class="thanks-next thanks-track"><h2 class="thanks-next__title">Want to follow it?</h2><p>Create a member portal account with the same email address, and your application is waiting there. You do not have to: we email you either way.</p><p>Applied before, or with another address? <a href="${PORTAL_FIND}" data-cta="mentor-find" data-cta-location="thanks-mentor">Find your application</a>.</p></div>`,
  actions: `${mentorPortal('thanks-mentor')}<a class="btn btn--outline" href="program.html">See the program</a>`,
});
funnelThanks('thanks-contact.html', {
  title: 'Message Received', eyebrow: 'Message received', quiet: true,
  desc: 'Your message reached Startup Ventura. Expect a reply within a few days.',
  h1: 'We got your message.',
  lede: 'Thank you for writing. Expect a reply within a few days.',
  primary: ['See the program', 'program.html'], secondary: ['Latest news', 'news.html'],
});
funnelThanks('thanks-newsletter.html', {
  title: 'You Are Subscribed', eyebrow: 'Start Local Stay Local',
  desc: 'You are subscribed to Start Local Stay Local, the monthly email from Startup Ventura.',
  h1: 'You are on the list.',
  lede: 'We send one email a month: news, events, and what founders are building in Ventura County. You can unsubscribe any time.',
  primary: ['Latest news', 'news.html'], secondary: ['See the program', 'program.html'],
});

funnelThanks('thanks-board.html', {
  title: 'Thank You for Raising Your Hand', eyebrow: 'Thank you', event: 'board_lead',
  desc: 'Thank you for expressing interest in serving on the Startup Ventura Board of Directors.',
  h1: 'Thank you for raising your hand.',
  lede: 'Our board reviews every expression of interest, and we will reach out to start the conversation. In the meantime, get to know the people you would be building with.',
  primary: ['Meet the current board', 'about.html'], secondary: ['See what we are building', 'index.html'],
});

funnelThanks('thanks-invest.html', {
  title: 'You Are on the Investor List', eyebrow: 'Investors', event: 'investor_lead',
  desc: 'Thank you for your interest in backing Ventura County founders through Startup Ventura.',
  h1: 'You are on the investor list.',
  lede: 'Thank you. We will reach out to learn how you invest, and you will hear about Demo Day, introductions to cohort companies, and mentoring opportunities before anyone else.',
  primary: ['Meet the board', 'about.html'], secondary: ['See what we are building', 'index.html'],
});
funnelThanks('thanks-workshop.html', {
  title: 'Seat Saved', eyebrow: 'Seat saved', event: 'workshop_lead',
  desc: 'Your seat is saved. You will get the first invitation when the next Startup Ventura founder workshop is scheduled.',
  h1: 'You are on the list.',
  lede: 'When the next workshop is scheduled, your invitation goes out first. Bring an idea or a question.',
  primary: ['What the series covers', 'workshops.html'], secondary: ['See the full program', 'program.html'],
});
funnelThanks('thanks-events.html', {
  title: 'See You in the Room', eyebrow: 'On the list', event: 'events_subscribe',
  desc: 'You are on the Startup Ventura events list: workshops, Lunch & Learns, Demo Day, and the Annual Benefit.',
  h1: 'See you in the room.',
  lede: 'We will email you every Startup Ventura event invitation, from founder workshops to Demo Day to the Annual Benefit.',
  extra: '<p style="margin-top:26px"><a class="btn btn--outline" href="events.html#calendar">Add our events to your calendar</a></p>',
  primary: ['See what we are building', 'index.html'], secondary: ['Latest news', 'news.html'],
});

// 404 — Netlify serves /404.html automatically for missing routes.
// SOFT LANDING — a general page for founders and partner organizations outside
// the United States. No partner, country, or terms are named here by design.
page('soft-landing.html', {
  title: 'Soft Landing in Ventura County',
  desc: 'A first base in Southern California for founders from outside the United States: introductions, programs, and a path into the Startup Ventura accelerator.',
  canonical: `${SITE}/soft-landing`,
  crumbsTrail: [['Home', 'index.html'], ['Partner', 'partner.html'], ['Soft Landing', '']],
  body: pageHead('Soft landing', 'A first base in Southern California.', 'For founders and partner organizations outside the United States who want a foothold in California without starting from zero: introductions to the people, programs, and places that make landing in Ventura County easier.', true, { photo: 'pizzaCrowd' }) +
    `<section class="section section--pale"><div class="wrap wrap--narrow">${head('What a soft landing includes', 'Introductions first. Then a program.')}<div class="entry-content" style="margin-top:0">
    <ul><li>Introductions to local operators, mentors, and investors who know the market you are entering.</li><li>A seat in the free workshop series and a path into the accelerator&rsquo;s application process.</li><li>Introductions to civic and economic development contacts in Ventura County.</li><li>The <a href="ecosystem.html">Ecosystem Guide</a>: a verified map of the organizations, programs, and spaces already here.</li></ul>
    <p>Startup Ventura is a 501(c)(3) nonprofit. It takes no equity and charges founders nothing. It does not provide legal, immigration, or tax advice and does not sponsor visas; we point you to the professionals who do.</p>
    </div></div></section>
    <section class="section"><div class="wrap wrap--narrow">${head('Who it is for', 'Founders, and the organizations behind them.')}<div class="entry-content" style="margin-top:0"><p><strong>Founders</strong> incorporated outside the United States who are exploring a California presence, from a first customer visit to a U.S. entity.</p><p><strong>Partner organizations</strong> abroad, including accelerators, universities, and economic development agencies, that want a Southern California partner for their founders.</p></div></div></section>
    <section class="section section--pale"><div class="wrap">${headC('Why Ventura County', 'Southern California, on the coast northwest of Los Angeles.')}${countyCarousel(PROOF_STATS)}<div class="entry-content" style="margin-top:36px;max-width:72ch"><p>The Port of Hueneme is the only commercial deep water port between Los Angeles and San Francisco (portofhueneme.org). Naval Base Ventura County has more than 19,000 military and civilian personnel (Naval Base Ventura County, navy.mil). Agriculture is a $2.4 billion industry (County of Ventura, 2025 Crop and Livestock Report). Amgen&rsquo;s global headquarters is in Thousand Oaks. Office asking rents average $2.71 per square foot per month in Ventura County against $3.42 in Los Angeles County, about 21 percent lower (NAI Capital, Q4 2025).</p></div></div></section>
    <section class="section" id="inquire"><div class="wrap wrap--narrow">${head('Start the conversation', 'Tell us where you are coming from and what you need.', 'We reply within a few days. Partnerships: <a href="mailto:sponsor@startupventura.com">sponsor@startupventura.com</a>.')}${form('soft-landing', 'Send inquiry', true, true, { phone: true, twoCol: true, interestLabel: 'I am', interest: ['A founder exploring a U.S. base', 'An accelerator or startup program', 'A university or research institution', 'An economic development agency', 'Other'], msgLabel: 'Where are you based, and what would a soft landing need to include?' })}</div></section>` +
    bandWith(ctaBand('Tell us what you need to land here.', 'partner', { note: 'We reply within a few days.', eyebrow: 'Next step', photo: 'phoneUp' }), '<a class="btn btn--light btn--lg" href="#inquire" data-cta="soft-landing" data-cta-location="band">Start the conversation</a>'),
});

page('404.html', {
  title: 'Page not found',
  robots: 'noindex',
  desc: 'That page does not exist or has moved. Head back to the Startup Ventura homepage or contact us.',
  body: `<section class="section"><div class="wrap wrap--narrow" style="text-align:center;padding-block:8vh">
    <header class="section-head section-head--center"><p class="eyebrow eyebrow--flag">404</p><h1 class="section-head__title display">This page drifted out with the tide.</h1></header>
    <p class="lede" style="margin-inline:auto">The page you are looking for does not exist or has moved. Head back to shore.</p>
    <div class="btn-row" style="margin-top:28px"><a class="btn btn--blue" href="index.html">Back to the homepage</a><a class="btn btn--outline" href="contact.html">Contact us</a></div>
  </div></section>`,
});

// sitemap.xml + robots.txt (indexing). Noindex pages and the standalone
// calculator app are excluded from the sitemap.
const sitemapUrls = PAGE_MANIFEST
  .filter((p) => !p.robots.includes('noindex') && p.file !== 'impact-calculator.html')
  .map((p) => `  <url><loc>${p.canonical}</loc></url>`)
  .join('\n');
// Breadcrumb data: swap each parent token for that page's canonical address.
{
  const canonOf = Object.fromEntries(PAGE_MANIFEST.map((p) => [p.file, p.canonical]));
  for (const { file } of PAGE_MANIFEST) {
    const f = path.join(OUT, file); const h = fs.readFileSync(f, 'utf8');
    if (!h.includes(CRUMB_TOKEN)) continue;
    fs.writeFileSync(f, h.replace(new RegExp(`${CRUMB_TOKEN}([^@"]+)${CRUMB_TOKEN}`, 'g'), (m, href) => {
      const target = href.split('#')[0];
      if (!canonOf[target]) throw new Error(`breadcrumb on ${file} points at ${href}, which is not a page`);
      return canonOf[target];
    }));
  }
}
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /explore-83-palm.html\nDisallow: /explore/83-palm\nDisallow: /advisors.html\nDisallow: /advisors\n\nSitemap: ${SITE}/sitemap.xml\n`);

// feed.xml: RSS 2.0 news feed (added 2026-10-28) so partner sites, feed readers
// and automations can carry Startup Ventura news. Built from newsPosts after every
// page exists, so item links match each page's real canonical. Items carry the
// full article with absolute links, email-safe images (the -760 variant with a
// width attribute capped at 600 px and no fixed height, so a client that shrinks
// images keeps the aspect ratio; no inline style, which readers strip), Media RSS fields, and a link back to the original. Video
// embeds become plain links because most RSS consumers strip iframes. netlify.toml
// serves it as XML with an open CORS header so RSS widgets on other domains can
// fetch it; /feed, /rss and /rss.xml serve the same file.
//
// pubDate: posts dated on or after FEED_LAUNCH must set `published` (the real go-live
// time, ISO 8601 with offset, for example '2026-11-04T10:30:00-08:00'). RSS-to-email
// tools only send items whose pubDate falls inside their window, so a stamp that
// predates the deploy can be skipped for good. Older posts keep a fixed 9 AM Pacific
// stamp on their display date; posts sharing a date step back one minute each in
// array order, a set that is now frozen, so their stamps never move.
const FEED_URL = `${SITE}/feed.xml`;
const FEED_TITLE = 'Startup Ventura News';
const FEED_LAUNCH = '2026-10-28';
const HTML_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', laquo: '«', raquo: '»',
  middot: '·', bull: '•', ndash: '–', mdash: '—', hellip: '…',
  rarr: '→', larr: '←', nearr: '↗', copy: '©', reg: '®', trade: '™',
  deg: '°', times: '×', sect: '§', para: '¶', euro: '€', pound: '£', cent: '¢',
  frac12: '½', frac14: '¼', frac34: '¾', sup1: '¹', sup2: '²', sup3: '³',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  agrave: 'à', egrave: 'è', ntilde: 'ñ', Ntilde: 'Ñ', ccedil: 'ç', Ccedil: 'Ç',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü',
};
// Plain text for <title>/<description>: strip tags, decode entities (XML knows only
// five), and fail the build on an unknown entity rather than ship an invalid feed.
const feedText = (html, where) => String(html).replace(/<[^>]+>/g, '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  if (Object.prototype.hasOwnProperty.call(HTML_ENTITIES, e)) return HTML_ENTITIES[e];
  throw new Error(`feed.xml: unknown HTML entity ${m} in ${where}; add it to HTML_ENTITIES in gen.mjs`);
}).replace(/\s+/g, ' ').trim();
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cdata = (s) => `<![CDATA[${String(s).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
const canonOf = (file) => (PAGE_MANIFEST.find((m) => m.file === file) || {}).canonical || `${SITE}/${file}`;
const IMG_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const ASSET_DIR = path.join(OUT, A);
// A site image for the feed: the -760 JPEG variant when one exists (an original is
// often 1600 px wide and several hundred KB), with its real size and byte length.
const feedImage = (absUrl) => {
  const rel = absUrl.replace(`${SITE}/assets/`, '').replace(/[?#].*$/, '');
  const variant = rel.replace(/\.(jpe?g)$/i, '-760.$1');
  const use = variant !== rel && fs.existsSync(path.join(ASSET_DIR, variant)) ? variant : rel;
  const file = path.join(ASSET_DIR, use);
  const type = IMG_TYPES[use.split('.').pop().toLowerCase()];
  if (!type) throw new Error(`feed.xml: unknown image type for ${use}`);
  return { url: `${SITE}/assets/${use}`, type, bytes: fs.statSync(file).size, ...imgSize(file) };
};
const fit600 = ({ w, h }) => (w > 600 ? { w: 600, h: Math.round((h * 600) / w) } : { w, h });
const embedLink = (tag) => {
  const src = ((tag.match(/\ssrc="([^"]+)"/) || [])[1] || '').replace(/&amp;/g, '&');
  const title = (tag.match(/\stitle="([^"]+)"/) || [])[1];
  const yt = src.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/);
  const ytList = src.match(/[?&]list=([\w-]+)/);
  const sp = src.match(/open\.spotify\.com\/embed\/(episode|show|track|album|playlist)\/(\w+)/);
  const vm = src.match(/player\.vimeo\.com\/video\/(\d+)/);
  let href = src; let label = 'Open the embedded media';
  if (yt && yt[1] === 'videoseries' && ytList) { href = `https://www.youtube.com/playlist?list=${ytList[1]}`; label = 'Watch the playlist on YouTube'; }
  else if (yt) { href = `https://www.youtube.com/watch?v=${yt[1]}`; label = 'Watch on YouTube'; }
  else if (sp) { href = `https://open.spotify.com/${sp[1]}/${sp[2]}`; label = /\/video(\b|\?|$)/.test(src) ? 'Watch on Spotify' : 'Listen on Spotify'; }
  else if (vm) { href = `https://vimeo.com/${vm[1]}`; label = 'Watch on Vimeo'; }
  return `<a href="${href.replace(/&/g, '&amp;')}">${title ? `${label}: ${title}` : label}</a>`;
};
const feedHtml = (html, itemUrl) => html
  .split(A).join(`${SITE}/assets`)
  .replace(/<iframe\b[^>]*>\s*<\/iframe>/gi, embedLink)
  .replace(/\s(href|src)="([^"]+)"/g, (m, attr, u) => {
    if (/^(https?:|mailto:|tel:|data:|\/\/)/i.test(u)) return m;
    if (u.startsWith('#')) return ` ${attr}="${itemUrl}${u}"`;
    const [file, hash] = u.split('#');
    return ` ${attr}="${canonOf(file)}${hash ? `#${hash}` : ''}"`;
  })
  .replace(/<img\b[^>]*>/gi, (tag) => {
    const src = (tag.match(/\ssrc="([^"]+)"/) || [])[1] || '';
    if (!src.startsWith(`${SITE}/assets/`)) return tag;
    const im = feedImage(src);
    const alt = (tag.match(/\salt="([^"]*)"/) || [])[1] || '';
    return `<img src="${im.url}" width="${fit600(im).w}" alt="${alt}">`;
  });
const PUBLISHED_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;
const BUILD_TIME = Date.now();
const legacySeen = {};
const feedItems = newsPosts.filter((p) => !p.archived)
  .map((p, i) => {
    const stamp = isoDate(p.date);
    let t;
    if (p.published) {
      if (!PUBLISHED_RE.test(p.published)) throw new Error(`feed.xml: ${p.file} published "${p.published}" must be ISO 8601 with an offset, for example 2026-11-04T10:30:00-08:00`);
      t = Date.parse(p.published);
      if (t > BUILD_TIME + 10 * 60000) throw new Error(`feed.xml: ${p.file} published "${p.published}" is in the future; use the time the post goes live`);
    } else {
      if (stamp.slice(0, 10) >= FEED_LAUNCH) throw new Error(`feed.xml: ${p.file} is dated ${p.date} and needs a published time, for example published: '${stamp.slice(0, 10)}T10:30:00-07:00' (the time it goes live, Pacific)`);
      const base = Date.parse(stamp);
      const k = legacySeen[base] = (legacySeen[base] ?? -1) + 1;
      t = base - k * 60000;
    }
    return { p, i, t };
  })
  .sort((a, b) => b.t - a.t || a.i - b.i)
  .map(({ p, t }) => {
    const when = new Date(t).toUTCString();
    const url = canonOf(p.file);
    const hero = feedImage(`${SITE}/assets/img/${p.img.replace(/^.*\/img\//, '')}`);
    const full = Array.isArray(p.paras) && p.paras.length > 0;
    const body = full
      ? `${postBody(p, true)}<p>Originally published on <a href="${url}">startupventura.com</a>.</p>`
      : `<p>${p.excerpt}</p><p><a href="${url}">Read the full post on startupventura.com</a>.</p>`;
    const content = `<p><img src="${hero.url}" width="${fit600(hero).w}" alt="${p.alt || ''}"></p>${feedHtml(body, url)}`;
    const leak = content.match(/startup-ventura\/assets|\s(?:href|src)="(?!https?:|mailto:|tel:)[^"]*"/);
    if (leak) throw new Error(`feed.xml: ${p.file} still has a relative path in its content: ${leak[0]}`);
    return { when, xml: `  <item>
    <title>${xmlEsc(feedText(p.title, p.file))}</title>
    <link>${xmlEsc(url)}</link>
    <guid isPermaLink="true">${xmlEsc(url)}</guid>
    <pubDate>${when}</pubDate>
    <dc:creator>Startup Ventura</dc:creator>
    <category>${postKind(p) === 'media' ? 'Press and media' : 'Announcements'}</category>
    <description>${xmlEsc(feedText(p.excerpt, p.file))}</description>
    <content:encoded>${cdata(content)}</content:encoded>
    <enclosure url="${xmlEsc(hero.url)}" length="${hero.bytes}" type="${hero.type}"/>
    <media:content url="${xmlEsc(hero.url)}" medium="image" type="${hero.type}" width="${hero.w}" height="${hero.h}"/>
    <media:thumbnail url="${xmlEsc(hero.url)}" width="${hero.w}" height="${hero.h}"/>
  </item>` };
  });
const newsCanon = canonOf('news.html');
const feedLogo = feedImage(`${SITE}/assets/img/logo-mark-112.png`);
if (feedLogo.w > 144 || feedLogo.h > 400) throw new Error('feed.xml: the channel image must be at most 144 x 400 px (RSS 2.0)');
fs.writeFileSync(path.join(OUT, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
  <title>${FEED_TITLE}</title>
  <link>${newsCanon}</link>
  <description>News and updates from Startup Ventura, a 501(c)(3) nonprofit startup accelerator backing local founders in Ventura County.</description>
  <language>en-us</language>
  <managingEditor>info@startupventura.com (Startup Ventura)</managingEditor>
  <lastBuildDate>${feedItems.length ? feedItems[0].when : new Date(0).toUTCString()}</lastBuildDate>
  <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml"/>
  <image>
    <url>${feedLogo.url}</url>
    <title>${FEED_TITLE}</title>
    <link>${newsCanon}</link>
    <width>${feedLogo.w}</width>
    <height>${feedLogo.h}</height>
  </image>
${feedItems.map((it) => it.xml).join('\n')}
</channel>
</rss>
`);

// llms.txt — a curated markdown map of the site for AI crawlers/answer engines.
const llmsTxt = `# Startup Ventura

> Startup Ventura is a 501(c)(3) nonprofit startup accelerator in Ventura County, California. It backs early-stage founders with mentorship, capital connections, and community so they can build high-growth companies at home instead of leaving for San Francisco or Los Angeles.

Startup Ventura was founded in 2025 by Luke Erickson, who serves as Executive Director. Its accelerator and workshops are free for founders (no tuition, no equity), funded by donors and community partners. The inaugural cohort is planned for Spring 2027, backed by the City of Ventura. Startup Ventura holds Candid's 2026 Platinum Seal of Transparency.

## Key facts
- Type: 501(c)(3) nonprofit startup accelerator (EIN 39-2204612)
- Location: Ventura County, California
- Founded: 2025 by Luke Erickson (Executive Director)
- Program: a free 12-week accelerator designed with national accelerator brands like Plug and Play. Plus a free workshop series that is separate from the accelerator; mentorship, capital connections, and a Demo Day with invited investors
- Format: hybrid, one in-person day a week in Ventura County and the rest remote; 8 to 12 hours a week; cohort of 5 to 10 companies; sessions rotate across the county at partner venues
- Inaugural cohort: Spring 2027; ${AP.clauseWindow}; decisions in 4 to 6 weeks; Demo Day at the end of the 12 weeks, roughly June or July 2027, in Ventura. Funding approved by the City of Ventura through its Economic Development department
- Selection: founder first, team weighted (commitment to building in Ventura County, clarity on the problem and customer, speed of execution, coachability); two or more founders with complementary skills preferred; traction a plus, not required; out-of-area founders accepted if they base the company in the county
- Funding for founders: Startup Ventura does not invest or take equity; it introduces founders to investors and hosts Demo Day
- Contact: info@startupventura.com

## Main pages
- [Home](${SITE}/): mission and overview
- [The Program](${SITE}/program): accelerator + workshops
- [Why Ventura County](${SITE}/why-ventura-county): the problem Startup Ventura solves
- [Invest in Founders](${SITE}/invest): Demo Day invitations and introductions to cohort companies for angels, funds, and family offices (the nonprofit itself does not sell equity)
- [Ventura County Startup Ecosystem Guide](${SITE}/ecosystem): verified directory of accelerators, capital, education, government, coworking, and communities
- [The HIVE Autonomous Innovation Center](${SITE}/hive-ventura-county): profile of the County of Ventura center at Camarillo Airport and the Area 805 flight test range
- [805 Startups, now Startmada](${SITE}/805-startups): profile of the founder community, its VIP Lunch, Meetup groups and membership
${COUNTY_POSTS.map((p) => `- [${ecoPlain(p.title)}](${SITE}/${p.file}): ${ecoPlain(p.desc)}`).join('\n')}
- [Impact](${SITE}/impact): traction and where donations go
- [Give](${SITE}/give): donate to fund the cohort (tax-deductible)
- [Partner](${SITE}/partner): sponsorship and public/foundation partnership
- [Mentor](${SITE}/mentor): mentor applications are open; apply at ${SITE}/mentor-signup with a short video and five questions
- [About](${SITE}/about): board, team, and story
- [Careers](${SITE}/careers): open roles and how to apply
- [FAQ](${SITE}/faq): common questions answered
- [News](${SITE}/news): announcements and updates
${BENEFIT_LIVE ? `- [Annual Benefit](${SITE}/benefit): Wednesday, December 9, 2026, 6 to 9 PM at the Transmission Brewing Rooftop in Ventura; ticketed; tickets and sponsorship levels\n` : ''}- [News feed (RSS)](${SITE}/feed.xml): every news post as RSS 2.0, full text
- [Contact](${SITE}/contact): get in touch

## Frequently asked questions
${FAQ_CATEGORIES.map((c) => `### ${c.title}\n${c.items.map(([q, a]) => `- ${faqPlain(q)} ${faqPlain(a)}`).join('\n')}`).join('\n\n')}
`;
fs.writeFileSync(path.join(OUT, 'llms.txt'), llmsTxt);

// IndexNow (added 2026-12-14): a key file at the site root lets us tell Bing, Yandex and the other
// IndexNow search engines that a page is new or changed, so they crawl it sooner. Google does not
// use IndexNow. The key is public by design: the search engine fetches this file to check that the
// request came from the site. It belongs to the OpenSEO project for startupventura.com; submit
// addresses from there after a push is live. The file holds the key and nothing else.
const INDEXNOW_KEY = '4ed42a09bff642748357d03b4dd06206';
fs.writeFileSync(path.join(OUT, INDEXNOW_KEY + '.txt'), INDEXNOW_KEY);

console.log('Generated', fs.readdirSync(OUT).length, 'files into preview/site/ (incl. sitemap.xml, robots.txt, feed.xml)', SEASON ? `| season: ${SEASON}` : '| no season');
