// THE FOUNDER APPLICATION → /founder-application (2026-12-30). Luke: "lets move the founder
// application to the website as well and have it ready for the 11th", in the look of the mentor
// sign-up. The Give page's dark stage, a few questions a screen, then one page to check and send.
//
// The questions, limits and choices come from founder-form.json, which the member portal's repo
// writes (scripts/website-form.ts there) from the rules its database checks. Never edit the JSON
// here: change the question in the portal and copy the new file over, or a founder can fill in an
// answer the portal then refuses. SCREENS below only says which question sits on which screen, and
// the build stops when a question has no screen.
//
// founder-stage.js keeps the answers in the visitor's browser, checks them and sends them to
// netlify/functions/founder-application.mjs, which passes them to the portal in a signed request.
// The answers never go to Netlify Forms. Once the portal has them, that function files a short
// record (name, email, company) under the hidden form at the end of the page, so the inbox, the CRM
// and Klaviyo hear about it like any other form.
import fs from 'fs';

export const FORM = JSON.parse(fs.readFileSync(new URL('./founder-form.json', import.meta.url), 'utf8'));
const FIELDS = new Map(FORM.fields.map((f) => [f.key, f]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- the screens ---------- */
const side = (key, focus = '50% 40%', phone = '50% 30%') => ({ key, kind: 'side', focus, phone });
export const SCREENS = [
  { id: 'commitment', name: 'Commitment', title: 'Can you build it here?', lead: 'The program is 12 weeks, 8 to 12 hours a week, with one in-person day a week in Ventura County.', photo: side('laughing'),
    keys: ['based_in_county', 'based_in_county_note', 'can_attend_weekly', 'can_commit_hours', 'time_plan', 'incorporation_ack'] },
  { id: 'you', name: 'You', title: 'Who are you?', lead: 'Start with the lead founder. That is the person we write to.', photo: side('stringLightLaugh', '62% 30%', '60% 20%'),
    founder: ['full_name', 'email', 'role', 'linkedin_url', 'lives_in', 'full_time', 'full_time_since'] },
  { id: 'background', name: 'Your background', title: 'What have you done so far?', lead: 'We weight the founder over the idea.', photo: side('barFriends'),
    founder: ['impressive', 'education', 'work'] },
  { id: 'team', name: 'Your team', title: 'Who is building it with you?', lead: 'We prefer two or more founders with complementary skills. Strong solo founders should still apply.', photo: side('circleTalk'),
    others: true, keys: ['technical_work', 'seeking_cofounder', 'seeking_cofounder_skills'] },
  { id: 'company', name: 'The company', title: 'What is the company?', lead: 'The basics. A working name is fine.', photo: side('holidaySweater'),
    keys: ['company_name', 'one_liner', 'sector', 'website_url', 'product_url'] },
  { id: 'product', name: 'The product', title: 'What are you making?', lead: 'Plain words are best.', photo: side('handTalk'),
    keys: ['description', 'tech_stack'] },
  { id: 'idea', name: 'The idea', title: 'Why this idea?', lead: 'Tell us how you know that people need it.', photo: side('barGroup'),
    keys: ['why_idea', 'competitors', 'other_ideas'] },
  { id: 'progress', name: 'Progress', title: 'How far along are you?', lead: 'Idea stage is fine. Tell us what exists today.', photo: side('tapWallTalk'),
    keys: ['progress', 'time_spent', 'headcount'] },
  { id: 'traction', name: 'Users and revenue', title: 'Who uses it, and who pays?', lead: 'Traction helps, but it is not required.', photo: side('tableTalk'),
    keys: ['users', 'revenue', 'business_model'] },
  { id: 'funding', name: 'Entity and funding', title: 'Where does the money stand?', lead: 'You do not need to be incorporated, and you do not need to have raised.', photo: side('closeTalk'),
    keys: ['has_entity', 'entity_details', 'has_investment', 'investment_details', 'is_raising', 'raising_details'] },
  { id: 'place', name: 'Ventura County', title: 'Why here, and why us?', lead: 'We are building this so that founders can stay.', photo: side('crowd'),
    keys: ['base_location', 'location_reason', 'why_apply'] },
  { id: 'history', name: 'Other programs', title: 'Have you done this before?', lead: 'Earlier applications and other programs do not count against you.', photo: side('tableGroup'),
    keys: ['applied_before', 'other_programs', 'heard_from', 'heard_detail'] },
  { id: 'video', name: 'Video and deck', title: 'Let us meet you.', lead: 'A phone video is fine. The deck is optional.', photo: side('smilingCrowd'),
    keys: ['video_url'], deck: true },
];
{
  const placed = SCREENS.flatMap((s) => s.keys || []);
  const founderPlaced = SCREENS.flatMap((s) => s.founder || []);
  const wrong = [
    ...FORM.fields.map((f) => f.key).filter((k) => placed.filter((p) => p === k).length !== 1),
    ...FORM.founder.questions.map((q) => q.key).filter((k) => founderPlaced.filter((p) => p === k).length !== 1),
    ...placed.filter((k) => !FIELDS.has(k)),
    ...founderPlaced.filter((k) => !FORM.founder.questions.some((q) => q.key === k)),
  ];
  if (wrong.length) throw new Error(`founder application: these questions are not on exactly one screen, or do not exist: ${wrong.join(', ')}`);
}

/* ---------- one question ---------- */
const optionalMark = '<em>(optional)</em>';
const errLine = (name) => `<p class="fa-err" id="fa-${name}-err" hidden></p>`;
const described = (name, hint) => `aria-describedby="${hint ? `fa-${name}-hint ` : ''}fa-${name}-err"`;
const hintLine = (name, hint) => (hint ? `<p class="fa-hint" id="fa-${name}-hint">${esc(hint)}</p>` : '');
const wrap = (name, { kind, req, when, max, half }, inner, tag = 'div') => `<${tag} class="fa-field${half ? ' fa-field--half' : ''}" data-field="${name}" data-kind="${kind}"${req ? ' data-req' : ''}${when ? ` data-when="${when.key}=${when.value}" hidden` : ''}${max ? ` data-max="${max}"` : ''}>${inner}</${tag}>`;

const AUTO = { full_name: 'name', email: 'email', linkedin_url: 'url', website_url: 'url', company_name: 'organization' };
const box = (name, key, { kind, label, hint, max, req, when, half }) => {
  const long = kind === 'text' && max > 200;
  const count = kind === 'text' && max >= 200 ? `<p class="fa-count" data-count aria-hidden="true"></p>` : '';
  const attrs = `id="fa-${name}" name="${name}" ${described(name, hint)}${req ? ' aria-required="true"' : ''}`;
  const type = kind === 'email' ? 'type="email" inputmode="email" autocapitalize="off"' : kind === 'url' || kind === 'video' ? 'type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://"' : kind === 'int' ? 'type="text" inputmode="numeric" maxlength="3"' : 'type="text"';
  const auto = AUTO[key] && /^(founder_1_|website|company)/.test(name) ? ` autocomplete="${AUTO[key]}"` : ' autocomplete="off"';
  const control = long
    ? `<textarea ${attrs} rows="${max > 1000 ? 7 : max > 500 ? 5 : 3}"></textarea>`
    : `<input ${attrs} ${type}${auto}>`;
  return wrap(name, { kind, req, when, max, half }, `<label for="fa-${name}">${esc(label)}${req || when ? '' : ` ${optionalMark}`}</label>${hintLine(name, hint)}${control}<div class="fa-under">${errLine(name)}${count}</div>`);
};
const pick = (name, { kind, label, hint, req, when, choices, stacked, half }) => wrap(name, { kind, req, when, half }, `<legend>${esc(label)}${req || when ? '' : ` ${optionalMark}`}</legend>${hintLine(name, hint)}<div class="fa-opts${stacked ? ' fa-opts--stack' : ''}">${choices.map((c, i) => `<label class="fa-opt"><input type="radio" id="fa-${name}${i ? `-${c.value}` : ''}" name="${name}" value="${esc(c.value)}" ${described(name, hint)}><span>${esc(c.label)}</span></label>`).join('')}</div>${errLine(name)}`, 'fieldset');
const list = (name, { kind, label, hint, req, when, choices }) => wrap(name, { kind, req, when }, `<label for="fa-${name}">${esc(label)}${req || when ? '' : ` ${optionalMark}`}</label>${hintLine(name, hint)}<select id="fa-${name}" name="${name}" ${described(name, hint)}><option value="">Choose one</option>${choices.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('')}</select>${errLine(name)}`);
const tick = (name, label, { note = '' } = {}) => wrap(name, { kind: 'ack', req: true }, `<label class="fa-opt"><input type="checkbox" id="fa-${name}" name="${name}" value="yes" ${described(name, note)}><span>${esc(label)}</span></label>${hintLine(name, note)}${errLine(name)}`);

const question = (key) => {
  const f = FIELDS.get(key);
  const o = { kind: f.kind, label: f.label, hint: f.hint, max: f.max, req: f.required, when: f.requiredWhen, choices: f.choices };
  if (f.kind === 'ack') return tick(key, f.label);
  if (f.kind === 'yesno') return pick(key, { ...o, choices: FORM.yesno });
  if (f.kind === 'choice') return f.choices.length > 4 ? list(key, o) : pick(key, { ...o, stacked: true });
  return box(key, key, o);
};

/* ---------- one founder ---------- */
const FQ = new Map(FORM.founder.questions.map((q) => [q.key, q]));
const HALF = new Set(['full_name', 'email', 'role', 'linkedin_url', 'lives_in', 'full_time_since']);
const rows = (n, key) => {
  const q = FQ.get(key), spec = FORM.founder[key], noun = key === 'education' ? 'a school' : 'a job';
  return `<fieldset class="fa-field fa-rows" data-rows="founder_${n}_${key}"><legend>${esc(q.label)} ${optionalMark}</legend>${Array.from({ length: spec.max }, (_, i) => `<div class="fa-row" data-row="${i}"${i ? ' hidden' : ''}>${spec.columns.map((c) => {
    const name = `founder_${n}_${key}_${i}_${c.key}`;
    return `<div class="fa-cell" data-field="${name}" data-kind="text" data-max="${FORM.founder.rowTextMax}"><label for="fa-${name}">${esc(c.label)}</label><input id="fa-${name}" name="${name}" type="text" autocomplete="off" aria-describedby="fa-${name}-err">${errLine(name)}</div>`;
  }).join('')}</div>`).join('')}<button class="fa-add" type="button" data-add-row>Add ${noun}</button></fieldset>`;
};
const founderQuestion = (n, key) => {
  if (key === 'education' || key === 'work') return rows(n, key);
  const q = FQ.get(key), name = `founder_${n}_${key}`;
  const label = n === 1 ? ({ impressive: 'The most impressive thing you have built or achieved', full_time: 'Are you full time on the company?', lives_in: 'Where you live now' }[key] || q.label) : q.label;
  const hint = key === 'email' && n === 1 ? FORM.leadEmailHint : q.hint;
  const req = FORM.founder.required.includes(key);
  if (key === 'full_time') return pick(name, { kind: 'yesno', label, hint, req, choices: FORM.yesno, half: n > 1 });
  return box(name, key, { kind: key === 'email' ? 'email' : key === 'linkedin_url' ? 'url' : 'text', label, hint, max: q.max, req, half: HALF.has(key) });
};
const otherFounder = (n) => `<fieldset class="fa-founder" data-founder="${n}" hidden><legend>Founder ${n}</legend><div class="fa-grid">${['full_name', 'email', 'role', 'linkedin_url', 'lives_in', 'full_time_since', 'full_time', 'impressive'].map((k) => founderQuestion(n, k)).join('')}</div>${rows(n, 'education')}${rows(n, 'work')}<button class="fa-add fa-add--quiet" type="button" data-remove-founder="${n}" data-sure="Remove founder ${n} and everything typed for them?">Remove founder ${n}</button></fieldset>`;

const deckBox = () => `<div class="fa-field fa-deck" data-field="deck_path" data-deck>
  <p class="fa-label" id="fa-deck-label">Pitch deck ${optionalMark}</p><p class="fa-hint" id="fa-deck_path-hint">A PDF, up to ${FORM.deck.maxBytes / 1048576} MB. The upload starts when you choose the file.</p>
  <div class="fa-deck__row"><label class="fa-file"><input id="fa-deck_path" type="file" accept="application/pdf,.pdf" aria-labelledby="fa-deck-label" aria-describedby="fa-deck_path-hint fa-deck_path-err"><span data-deck-label>Choose a PDF</span></label><button class="fa-add fa-add--quiet" type="button" data-deck-remove hidden>Remove the deck</button></div>
  <p class="fa-deck__state" data-deck-state role="status" aria-live="polite"></p>${errLine('deck_path')}</div>`;

/* ---------- the page ---------- */
const DAY = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });
/** What happens after a founder applies. Also on the thank-you page. */
export const founderTimeline = (closeAt, cls, { sent = false } = {}) => `<ol class="${cls}">${[
  sent ? '<b>Check your email.</b> We write to the lead founder&rsquo;s address.' : `<b>Send your application</b> by ${DAY.format(new Date(closeAt))}. We confirm it by email.`,
  '<b>Follow it in the member portal.</b> An account is optional. Use the same email address.',
  '<b>Screening call,</b> then a founder deep-dive with the teams that move forward.',
  '<b>A decision</b> four to six weeks after a complete application. Every applicant hears back.',
  '<b>Spring 2027:</b> the 12 weeks begin and end with Demo Day in Ventura.',
].map((l) => `<li>${l}</li>`).join('')}</ol>`;

/**
 * h: the pieces of gen.mjs the page needs. openAt, closeAt, graceHours: when it takes applications.
 * preview: true on a deploy preview, where the dates are not checked, so it can be looked at early.
 */
export const founderStage = ({ A, gsPhoto, submitLabel, turnstile, honeypot, film, findUrl, openAt, closeAt, graceHours, preview }) => {
  const photos = Object.fromEntries(SCREENS.map((s) => [s.id, s.photo]));
  const total = SCREENS.length;
  const first = SCREENS[0].id;
  const screen = (s, i) => {
    const up = i ? SCREENS[i - 1].id : 'welcome', next = i + 1 < total ? SCREENS[i + 1].id : 'review';
    const inner = [
      ...(s.founder ? [`<div class="fa-grid">${s.founder.map((k) => founderQuestion(1, k)).join('')}</div>`] : []),
      ...(s.others ? [`<div class="fa-founders">${[2, 3, 4].map(otherFounder).join('')}<button class="fa-add" type="button" data-add-founder>Add a co-founder</button><p class="fa-hint">Up to ${FORM.founder.max} founders in all. Building alone? Go on to the next question.</p></div>`] : []),
      ...(s.keys || []).map(question),
      ...(s.deck ? [deckBox()] : []),
    ].join('\n');
    return `<section class="gs-screen" id="${s.id}" data-screen="${s.id}" data-up="${up}" data-step="${i + 1}" data-name="${s.name}" data-photo="side" aria-labelledby="gs-${s.id}">
<div class="gs-head"><p class="fa-step">Step ${i + 1} of ${total}</p><h2 class="gs-h gs-h--q" id="gs-${s.id}" tabindex="-1">${s.title}</h2><p class="gs-lead">${s.lead}</p></div>
<div class="fa-q">${inner}
<div class="fa-act"><a class="gs-btn fa-btn" href="#${next}" data-next>${next === 'review' ? 'Check my answers' : 'Next'}</a>${next === 'review' ? '' : '<a class="gs-link" href="#review">See every section</a>'}</div><p class="fa-saved" data-saved></p></div>
</section>`;
  };
  return `<a class="gs-skip" href="#main">Skip to content</a>
<div class="gs fa" data-at="welcome" data-open="${preview ? 0 : Date.parse(openAt)}" data-close-at="${preview ? 0 : Date.parse(closeAt)}" data-grace-hours="${graceHours}" data-cohort="${FORM.cohort}" data-steps="${total}">
${SCREENS.map((s) => gsPhoto(s.id, photos)).join('\n')}
<header class="gs-top"><a class="gs-logo" href="index.html"><img src="${A}/img/logo-white-notag.png" alt="Startup Ventura, home"></a><div class="gs-top__end"><a class="gs-ctl" href="#welcome" data-back hidden>Back</a><a class="gs-ctl gs-ctl--x" href="apply.html" data-close aria-label="Close and leave the application"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></a></div><div class="fa-bar" aria-hidden="true"><i data-bar></i></div></header>
<main class="gs-main" id="main">
<form class="fa-form" novalidate data-max-founders="${FORM.founder.max}" data-founder-required="${FORM.founder.required.join(' ')}" data-deck-max="${FORM.deck.maxBytes}" data-deck-hours="${FORM.deck.keptHours}" data-url-max="${FIELDS.get('website_url').max}" data-video-hosts="${FORM.videoHosts.join(' ')}">
${honeypot}
<section class="gs-screen" id="welcome" data-screen="welcome" data-up="" data-photo="none" aria-labelledby="gs-welcome">
<div class="gs-head"><p class="fa-step">Founder application, Spring 2027</p><h1 class="gs-h" id="gs-welcome" tabindex="-1">Build it <span class="gs-grad">here.</span></h1><p class="gs-lead">The 12-week accelerator for Ventura County founders. No tuition, no fees, no equity.</p>${preview ? '<p class="fa-note">This is a preview. On the live site the application opens January 11, 2027.</p>' : ''}</div>
<div class="fa-first">
<div><video class="fa-video" controls playsinline preload="none" poster="${film.poster}-1280.webp" width="1280" height="720" aria-label="${film.title}, ${film.spoken}"><source src="${film.file}" type="video/mp4"></video><p class="fa-video-note">${film.spoken}. The 12 weeks, from week one to Demo Day.</p></div>
<div class="fa-expect"><h2>What happens after you apply</h2>${founderTimeline(closeAt, 'fa-steps')}</div>
</div>
<div class="fa-open" data-when-open><div class="fa-act"><a class="gs-btn fa-btn" href="#${first}" data-start data-cta="founder-application" data-cta-location="founder-application-start">Start the application</a><button class="fa-add fa-add--quiet" type="button" data-clear data-sure="Clear every answer in this browser?" hidden>Start over</button></div>
<p class="fa-hint" data-resume-hide>${total} short steps. Your answers stay in this browser as you go, so you can stop and come back on the same device. Have a link to a short video with every founder on camera ready for the last step.</p><p class="fa-hint" data-resume hidden></p></div>
<div class="fa-shut" data-when-before hidden><p class="fa-note">Applications open ${DAY.format(new Date(openAt))}.</p><div class="fa-act"><a class="gs-btn fa-btn" href="apply.html">Get the link that day</a></div></div>
<div class="fa-shut" data-when-closed hidden><p class="fa-note">Applications for this cohort closed on ${DAY.format(new Date(closeAt))}.</p><div class="fa-act"><a class="gs-btn fa-btn" href="apply.html">See the Apply page</a></div></div>
<p class="fa-hint">Already applied? <a href="${findUrl}">Find your application</a> in the member portal.</p>
<noscript><p class="fa-note">The application needs JavaScript. Turn it on and reload this page, or write to <a href="mailto:info@startupventura.com">info@startupventura.com</a>.</p></noscript>
</section>
${SCREENS.map(screen).join('\n')}
<section class="gs-screen" id="review" data-screen="review" data-up="${SCREENS[total - 1].id}" data-photo="none" aria-labelledby="gs-review">
<div class="gs-head"><p class="fa-step">Check and send</p><h2 class="gs-h gs-h--q" id="gs-review" tabindex="-1" data-review-title>Check your application.</h2><p class="gs-lead" data-review-lead></p></div>
<div class="fa-q fa-q--wide">
<ol class="fa-sections" data-sections>${SCREENS.map((s) => `<li data-section="${s.id}"><a href="#${s.id}"><b>${s.name}</b><span data-state></span></a><ul data-left></ul></li>`).join('')}</ol>
<div class="fa-finish">${tick('age_attested', FORM.age)}${tick('confirm_true', FORM.confirmTrue, { note: FORM.confirmTrueNote })}
${turnstile}
<div class="fa-act"><button class="gs-btn fa-btn" type="submit">${submitLabel('Send my application')}</button></div>
<div class="fa-status" data-status role="status" aria-live="polite" tabindex="-1"></div>
<p class="fa-hint">We use your answers to review the application. <a href="https://app.startupventura.com/legal/privacy" target="_blank" rel="noopener">How we keep them</a>.</p></div>
<p class="fa-saved" data-saved></p></div>
</section>
</form>
<form name="founder-application" method="POST" data-netlify="true" data-netlify-honeypot="website" hidden aria-hidden="true"><input type="hidden" name="form-name" value="founder-application"><input type="hidden" name="subject" value="Founder application"><input type="hidden" name="name"><input type="hidden" name="email"><input type="hidden" name="company"><input type="hidden" name="source"><input type="hidden" name="sv-verified"></form>
</main></div>`;
};
