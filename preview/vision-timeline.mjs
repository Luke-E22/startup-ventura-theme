// The vision timeline on the Impact page (2026-12-27): six line drawings a visitor taps through.
// This file holds every word and number. vision.js draws the pictures and runs the taps;
// vision.css holds the look. Both load only on the page that shows the timeline.
// Without JavaScript the six steps show in order as plain text, with the numbers in a table.
// Site voice: no em dashes, and no number without a source in the note below it.

// What a US startup looks like at each funding round. These are national figures, not our cohort's.
//   revenue: yearly revenue (trailing four quarters) at the time of the raise that puts a company in the
//            top quarter (75th percentile). US tech companies that raised in 2024 and 2025. Silicon Valley
//            Bank, State of the Markets H1 2026, page 28. Its medians: $220K, $2.5M, $6M, $14.6M, $22M.
//   raise:   median round for software startups in the six months to July 2026. Carta, July 10, 2026.
//   team:    Carta. Seed is a median and leaves out founders (H2 2025 pay report). B and D are 2025
//            averages from the same report. A (15.6) and C (83.3) are 2024 averages (Carta, July 26, 2024).
const ROUNDS = [
  { name: 'Seed', short: 'Seed', revenue: 0.774, revenueText: '$774K', raise: '$4.1M', team: 4 },
  { name: 'Series A', short: 'A', revenue: 6.5, revenueText: '$6.5M', raise: '$14.4M', team: 16 },
  { name: 'Series B', short: 'B', revenue: 12.1, revenueText: '$12.1M', raise: '$25M', team: 45 },
  { name: 'Series C', short: 'C', revenue: 32.4, revenueText: '$32.4M', raise: '$40M', team: 83 },
  { name: 'Series D', short: 'D', revenue: 54.6, revenueText: '$54.6M', raise: '$63M', team: 131 },
];
const src = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
const SVB = src('https://innovation.firstcitizens.com/content/dam/innovation/pdfs/trends-insights/state-of-the-markets-h1-2026.pdf', 'Silicon Valley Bank');
const CARTA_RAISE = src('https://carta.com/data/linkedin-vc-fundraising-benchmarks-2026/', 'Carta');
const TEAM_2024 = src('https://carta.com/data/linkedin-startup-smaller-teams-faster-2024/', '2024');
const TEAM_2025 = src('https://carta.com/data/startup-compensation-h2-2025/', '2025');

const STEPS = [
  { art: 'community', tag: 'Community', h: 'The community comes together.',
    p: 'Mentors give their time. Investors, sponsors and the City of Ventura back one program for local founders.' },
  { art: 'founders', tag: 'Founders', h: 'Founders join for free.',
    p: 'They bring early-stage companies from across Ventura County to a 12-week accelerator. We charge no tuition and take no equity.' },
  { art: 'capital', tag: 'Capital', h: 'They find mentors and raise capital.',
    p: 'Mentors coach them through the 12 weeks, and we introduce them to investors before Demo Day.',
    note: 'Founders raise from outside investors. Startup Ventura does not invest.' },
  { art: 'growth', tag: 'Growth', h: 'They grow revenue and hire.',
    p: 'A typical startup raises $4.1 million in its seed round with a team of four. By Series D it raises $63 million and employs 131 people.',
    note: `These are national figures. Our first cohort starts in Spring 2027. Revenue: ${SVB}, tech companies that raised in 2024 and 2025. Raise: ${CARTA_RAISE}, software startups, 2026. Team: Carta, ${TEAM_2024} and ${TEAM_2025}; the seed figure leaves out founders.` },
  { art: 'scale', tag: 'Scale', h: 'A few grow large.',
    p: 'Most startups stay small. A few go on to employ thousands of people.' },
  { art: 'home', tag: 'Home', h: 'People can afford to stay.',
    p: 'Those companies hire here, at wages that cover the cost of living here. Kids who grow up in Ventura County can build their lives in it.' },
];

const roundsTable = `<table class="vz-table"><caption>US startups by funding round</caption>
      <thead><tr><th scope="col">Round</th><th scope="col">Yearly revenue, top quarter</th><th scope="col">Typical raise</th><th scope="col">Typical team</th></tr></thead>
      <tbody>${ROUNDS.map((r) => `<tr><th scope="row">${r.name}</th><td>${r.revenueText} or more</td><td>${r.raise}</td><td>${r.team} people</td></tr>`).join('')}</tbody></table>`;

const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export const visionTimeline = (A) => `<link rel="stylesheet" href="${A}/css/vision.css?v=1">
<section class="vz" id="vision" aria-labelledby="vz-title" aria-roledescription="carousel" data-logo="${A}/img/logo-mark-white.png" data-rounds='${JSON.stringify(ROUNDS.map(({ short, revenue, revenueText, raise, team }) => [short, revenue, revenueText, raise, team]))}'>
  <script>document.getElementById('vision').classList.add('is-live')</script>
  <div class="vz-top"><h2 class="vz-kicker" id="vz-title">Our vision</h2><span class="vz-count" aria-hidden="true"><b data-vz-count>01</b> / 0${STEPS.length}</span></div>
  <div class="vz-deck" aria-live="polite">
${STEPS.map((s, i) => `    <div class="vz-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${STEPS.length}">
      <div class="vz-copy"><p class="vz-step">Step ${i + 1} &middot; ${s.tag}</p><h3 class="vz-h">${s.h}</h3><p class="vz-p">${s.p}</p>${s.art === 'growth' ? roundsTable : ''}${s.note ? `<p class="vz-note">${s.note}</p>` : ''}${i === STEPS.length - 1 ? '<button type="button" class="vz-again" data-go="0">See it again</button>' : ''}</div>
      <div class="vz-art" data-art="${s.art}" aria-hidden="true"></div>
    </div>`).join('\n')}
  </div>
  <div class="vz-foot">
    <button class="vz-arrow" type="button" data-vz-prev aria-label="Previous step" disabled>${arrow('M19 12H5M11 6l-6 6 6 6')}</button>
    <div class="vz-track"><span class="vz-hint" aria-hidden="true"><i></i>Tap to continue</span><ol class="vz-line">${STEPS.map((s, i) => `<li><button type="button" class="vz-dot" data-go="${i}" aria-label="Step ${i + 1}: ${s.tag}"><i></i><span>${s.tag}</span></button></li>`).join('')}</ol></div>
    <button class="vz-arrow" type="button" data-vz-next aria-label="Next step">${arrow('M5 12h14M13 6l6 6-6 6')}</button>
  </div>
</section>
<script src="${A}/js/vision.js?v=1" onerror="document.getElementById('vision').classList.remove('is-live')"></script>`;
