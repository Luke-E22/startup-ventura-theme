// The mentor application's lists and the shape the member portal takes it in. The labels are
// what people read on /mentor-signup (preview/gen.mjs draws the choices from here); the ids are
// the portal's (EXPERTISE, MENTOR_HELP_WAYS and MENTOR_TIME in its lib/lists.ts). The two
// change together: an id the portal does not know makes it refuse the application.
export const EXPERTISE = [
  ['fundraising', 'Fundraising'],
  ['go-to-market', 'Go-to-market'],
  ['sales', 'Sales'],
  ['marketing', 'Marketing'],
  ['product', 'Product'],
  ['engineering', 'Engineering'],
  ['hiring-and-people', 'Hiring and people'],
  ['finance-and-accounting', 'Finance and accounting'],
  ['legal', 'Legal'],
  ['operations', 'Operations'],
  ['manufacturing-and-hardware', 'Manufacturing and hardware'],
  ['design', 'Design'],
  ['government-and-public-sector', 'Government and public sector'],
  ['nonprofit-and-grants', 'Nonprofit and grants'],
  ['other', 'Other'],
];
export const HELP_WAYS = [
  ['lunch-and-learn', 'Lead a Lunch & Learn'],
  ['office-hours', 'Hold office hours with cohort founders'],
  ['demo-day', 'Help a team get Demo Day ready'],
  ['one-founder', 'Take one founder under your wing'],
  ['not-sure', 'Not sure yet'],
];
export const TIME = [
  ['hour-here-and-there', 'An hour here and there'],
  ['few-hours-a-month', 'A few hours a month'],
  ['few-hours-a-week', 'A few hours a week'],
  ['not-sure', 'Not sure yet'],
];
/** The longest answers the portal takes. The form's maxlength attributes use the same numbers. */
export const LIMITS = { name: 80, credential: 90, otherExpertise: 60, why: 400, years: 80 };

export const MENTOR_PATH = '/api/website/mentor-applications';

const idOf = (list, label) => (list.find(([, l]) => l === label) || [])[0];
const idsOf = (list, joined) => (joined || '').split(';').map((l) => idOf(list, l.trim())).filter(Boolean);

/** The posted fields of the form "mentor" as the portal's mentor application. */
export function mentorApplication(params) {
  const text = (k) => (params.get(k) || '').trim();
  return {
    email: text('email'),
    full_name: text('name'),
    linkedin_url: text('link') || null,
    credential: text('organization'),
    expertise: idsOf(EXPERTISE, text('expertise')),
    other_expertise: text('other_expertise') || null,
    help_ways: idsOf(HELP_WAYS, text('help')),
    time_commitment: idOf(TIME, text('time')) || null,
    years_experience: text('years'),
    why_mentor: text('why'),
    age_attested: text('age') === 'yes',
  };
}

/** What the notification email, the form list and the CRM note say about the portal. */
export function portalNote(result) {
  const outcome = result.data && result.data.outcome;
  if (result.ok && outcome === 'submitted') return 'In the portal\'s mentor list';
  if (result.ok && outcome === 'exists') return 'This address already has an application in the portal. That one stands, this one was not added';
  if (result.reason === 'timeout') return 'Not confirmed. The portal did not answer in time, so check its mentor list';
  return `NOT in the portal (${outcome || result.reason || `answer ${result.status}`}). Add this person by hand`;
}
