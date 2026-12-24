// FOUNDER APPLICATIONS: one date moves every mention on the site (2026-12-24).
// Before APPS_OPEN_AT the site says "Applications open January 11, 2027" and offers the
// first-access list. From the first build after it, every one of those lines says applications
// are open: the bar above the header, the home hero, Apply, Accelerator, FAQ, Press, the search
// descriptions and llms.txt. gen.mjs and faq-data.mjs both read the wording from AP below, so a
// line cannot be left behind.
//
// Still to decide (Luke): where founders apply. Until that is built, the open state keeps the
// same form on /apply and changes its promise to "we email you the application link". Someone
// has to send that link to each new sign-up.
//
// The site rebuilds once in the night and once in the morning (.github/workflows/nightly-rebuild.yml),
// and GitHub can run those hours late. To flip at a chosen moment, run that workflow by hand.
// See either state at any date: APPS_PHASE=open node preview/gen.mjs, or APPS_PHASE=first-access.
// Closing the window is still a manual step: set STATUS_PHASE in gen.mjs to 'closed' and write
// the closed wording here first.
export const APPS_OPEN_AT = '2027-01-11T00:00:00-08:00';
const forced = process.env.APPS_PHASE;
if (forced && !['first-access', 'open'].includes(forced)) throw new Error(`APPS_PHASE must be "first-access" or "open", not "${forced}"`);
export const APPS_PHASE = forced || (Date.now() < Date.parse(APPS_OPEN_AT) ? 'first-access' : 'open');
export const APPS_OPEN = APPS_PHASE === 'open';

const WORKSHOPS_LINE = 'The free <a href="workshops.html">workshop series</a> and <a href="resources.html">Founder Resources</a> stay open to anyone.';
const FIRST_ACCESS = {
  btn: 'Join the first-access list',
  btnFounder: 'Join the founder first-access list',
  formBtn: 'Join the first-access list',
  sentence: 'Applications for the Spring 2027 cohort open January 11, 2027.',
  head: 'Applications open January 11, 2027.',
  eyebrow: 'Applications open January 11',
  card: 'Applications open January 11, 2027',
  facts: 'Open January 11, 2027, close late February 2027.',
  clause: 'applications open January 11, 2027',
  window: 'Applications open January 11, 2027 and close late February 2027.',
  clauseWindow: 'applications open January 11, 2027 and close late February 2027',
  homeDesc: 'Spring 2027 applications open January 11, 2027.',
  band: 'Build it here. Join the first-access list.',
  listLine: 'Join the first-access list and we email you the application link that day.',
  founderFaq: 'Founder applications for the Spring 2027 cohort open January 11, 2027. <a href="apply.html">Join the first-access list</a> and we email you the application link that day.',
  programSub: 'Join the first-access list and you will hear the moment the window opens. Until then, come to the free workshop series and read the Founder Resources guides. The series is open to anyone and has no bearing on selection.',
  ecoCard: 'Join the first-access list for Startup Ventura&rsquo;s accelerator, and come to the free workshop series before then.',
  applyTitle: 'Apply: Applications Open January 11, 2027',
  applyDesc: 'Apply to Startup Ventura\'s free Spring 2027 accelerator. Applications open January 11, 2027 and close late February. No tuition, no fees, no equity.',
  applySub: 'The window closes late February 2027. Join the first-access list and we will email you the application link the day applications open. That is all the list does: it is not an application and it has no bearing on selection. The 12-week accelerator is free: no tuition, no fees, no equity.',
  timeline: [
    ['Today', `Join the first-access list below. ${WORKSHOPS_LINE}`],
    ['January 11, 2027', 'Applications open. We email the link to everyone on the list that day.'],
  ],
  listHead: ['First-access list', 'Get the link the day applications open.', 'Tell us what you are building. On January 11, 2027 we email you the application link.'],
  success: 'You are on the list. We will email you the application link the day applications open.',
  notify: 'You are on the list. We will email you the moment applications open.',
  thanks: { title: 'You Are on the List', eyebrow: 'First Access', h1: 'You are on the list.',
    desc: 'You are on the first-access list for Startup Ventura\'s Spring 2027 accelerator cohort.',
    lede: 'Applications for the Spring 2027 cohort open January 11, 2027 and close late February 2027. We will email you the application link the day they open. That is all the list does. Until then: keep building.' },
  faqWhen: 'Applications for the Spring 2027 cohort open on January 11, 2027 and close in late February 2027. Join the <a href="apply.html">first-access list</a> and we will send the link the day applications open.',
  faqHow: 'Through the application portal when it opens on January 11, 2027. Until then, the <a href="apply.html">first-access list</a> is the way in: we send the link the day applications open.',
};
const OPEN = {
  btn: 'Apply now',
  btnFounder: 'Apply as a founder',
  formBtn: 'Get the application link',
  sentence: 'Applications for the Spring 2027 cohort are open and close late February 2027.',
  head: 'Applications are open.',
  eyebrow: 'Applications are open',
  card: 'Applications are open',
  facts: 'Open now, close late February 2027.',
  clause: 'applications are open through late February 2027',
  window: 'Applications are open and close late February 2027.',
  clauseWindow: 'applications are open and close late February 2027',
  homeDesc: 'Spring 2027 applications are open through late February 2027.',
  band: 'Build it here. Apply for the Spring 2027 cohort.',
  listLine: 'Ask for the application link and we email it to you.',
  founderFaq: 'Founder applications for the Spring 2027 cohort are open and close late February 2027. <a href="apply.html">Ask for the application link</a> and we email it to you.',
  programSub: 'Ask for the application link and we email it to you. The free workshop series and the Founder Resources guides stay open to anyone and have no bearing on selection.',
  ecoCard: 'Apply to Startup Ventura&rsquo;s accelerator before late February 2027, and come to the free workshop series.',
  applyTitle: 'Apply: Applications Are Open',
  applyDesc: 'Apply to Startup Ventura\'s free Spring 2027 accelerator. Applications are open and close late February 2027. No tuition, no fees, no equity.',
  applySub: 'The window closes late February 2027. Ask for the application link below and we email it to you. Asking for the link is not an application and has no bearing on selection. The 12-week accelerator is free: no tuition, no fees, no equity.',
  timeline: [
    ['January 11, 2027', 'Applications opened.'],
    ['Today', `Ask for the application link below. ${WORKSHOPS_LINE}`],
  ],
  listHead: ['Application link', 'Get the application link.', 'Tell us what you are building and we email you the link.'],
  success: 'Thanks. We will email you the application link.',
  notify: 'Thanks. We will email you the application link.',
  thanks: { title: 'Your Request Is In', eyebrow: 'Applications', h1: 'Your request is in.',
    desc: 'Your request for the Startup Ventura Spring 2027 application link is in.',
    lede: 'Applications for the Spring 2027 cohort are open and close late February 2027. We will email you the application link. Asking for the link is not an application. Until it arrives: keep building.' },
  faqWhen: 'Applications for the Spring 2027 cohort opened on January 11, 2027 and close in late February 2027. <a href="apply.html">Ask for the application link</a> and we email it to you.',
  faqHow: 'Through the application portal. Ask for the link on the <a href="apply.html">Apply page</a> and we email it to you.',
};
export const AP = APPS_OPEN ? OPEN : FIRST_ACCESS;
