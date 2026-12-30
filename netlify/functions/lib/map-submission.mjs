// Pure mapping: Netlify form submission payload -> CRM intent (no IO), so it
// can be unit-tested locally without a Notion token. Option names MUST match
// the People / Interactions select options in Notion exactly.
//
// People.Interest options: Mentoring | Donating | Applying as a founder |
//   Attending events | Volunteering | Partnership / sponsorship
// People.Relationship Type options: Donor | Mentor | Prospect | Board Candidate |
//   Connector | Volunteer | Event Attendee | Board Member | Government | Vendor
// Interactions.Topics options: Mission | Donation | Mentoring | Intro | Event |
//   Partnership | Personal | Operations
//
// `subject` starts the subject line of the notification email, so the inbox says which
// form was sent. gen.mjs puts it in every form as a hidden field and submit.mjs adds
// who sent it: "Job application: Pat Lee". A form missing from this table is emailed
// but never reaches the CRM.

export const FORMS = {
  contact:             { label: 'Contact', subject: 'Contact message',                 interest: [],                          relationship: [],                 topics: ['Mission'] },
  connect:             { label: 'Connect (ad landing)', subject: 'Donor conversation request',    interest: ['Donating'],                relationship: ['Prospect'],       topics: ['Donation'] },
  apply:               { label: 'Founder first access', subject: 'Founder list sign-up',    interest: ['Applying as a founder'],   relationship: ['Prospect'],       topics: ['Mission'] },
  // Sent by founder-application.mjs once the member portal has the application: name, email and company only.
  'founder-application': { label: 'Founder application', subject: 'Founder application', interest: ['Applying as a founder'], relationship: ['Prospect'], topics: ['Mission'] },
  notify:              { label: 'Founder notify list', subject: 'Founder list sign-up',     interest: ['Applying as a founder'],   relationship: [],                 topics: ['Mission'] },
  mentor:              { label: 'Mentor application', subject: 'Mentor application',       interest: ['Mentoring'],               relationship: ['Mentor'],         topics: ['Mentoring'] },
  workshop:            { label: 'Workshop seat request', subject: 'Workshop invitations sign-up',   interest: ['Attending events'],        relationship: ['Event Attendee'], topics: ['Event'] },
  events:              { label: 'Events calendar signup', subject: 'Event invitations sign-up',  interest: ['Attending events'],        relationship: [],                 topics: ['Event'] },
  board:               { label: 'Board of Directors interest', subject: 'Board interest', interest: ['Volunteering'],        relationship: ['Board Candidate'], topics: ['Mission'] },
  invest:              { label: 'Investor inquiry', subject: 'Investor list sign-up',        interest: [],                          relationship: ['Connector'],      topics: ['Intro'] },
  careers:             { label: 'Job application', subject: 'Job application',         interest: [],                          relationship: [],                 topics: ['Operations'] },
  giving:              { label: 'Giving inquiry', subject: 'Giving inquiry', interest: ['Donating'], relationship: ['Prospect'], topics: ['Donation'] },
  'legacy-gift':       { label: 'Legacy gift meeting request', subject: 'Legacy gift meeting request', interest: ['Donating'],            relationship: ['Prospect'],       topics: ['Donation'] },
  newsletter:          { label: 'Newsletter signup', subject: 'Newsletter sign-up',       interest: [],                          relationship: [],                 topics: ['Mission'] },
  'partner-foundations': { label: 'Foundation partnership', subject: 'Sponsor inquiry', interest: ['Partnership / sponsorship'], relationship: ['Prospect'],    topics: ['Partnership'] },
  'soft-landing':        { label: 'Soft landing inquiry', subject: 'Soft landing inquiry',    interest: ['Partnership / sponsorship'], relationship: ['Prospect'],       topics: ['Partnership'] },
  'partner-government':  { label: 'Government partnership', subject: 'City or county session request', interest: ['Partnership / sponsorship'], relationship: ['Prospect', 'Government'], topics: ['Partnership'] },
};

// Per-form refinements driven by the "interest" dropdown value.
function refine(form, interest, out) {
  const v = (interest || '').toLowerCase();
  if (form === 'contact') {
    if (v.includes('major gifts')) { out.interest.push('Donating'); out.relationship.push('Prospect'); out.topics = ['Donation']; }
    else if (v.includes('sponsorship')) { out.interest.push('Partnership / sponsorship'); out.relationship.push('Prospect'); out.topics = ['Partnership']; }
    else if (v.includes('mentoring')) { out.interest.push('Mentoring'); out.topics = ['Mentoring']; }
    else if (v.includes('investor')) { out.relationship.push('Connector'); out.topics = ['Intro']; }
    else if (v.includes('cities') || v.includes('county') || v.includes('public agencies')) { out.interest.push('Partnership / sponsorship'); out.relationship.push('Government'); out.topics = ['Partnership']; }
  }
  if (form === 'connect' && v.includes('corporate')) { out.interest = ['Partnership / sponsorship']; out.topics = ['Partnership']; }
  if (form === 'connect' && v.includes('exploring')) { out.interest = []; out.relationship = ['Prospect']; }
  if (form === 'soft-landing') {
    if (v.includes('founder')) { out.interest = ['Applying as a founder']; out.topics = ['Mission']; }
    else if (v.includes('economic development')) { out.relationship.push('Government'); }
  }
  if (form === 'giving' && v.includes('sponsorship')) { out.interest = ['Partnership / sponsorship']; out.topics = ['Partnership']; }
  if (form === 'invest' && (v.includes('mentor') || v.includes('judge'))) { out.interest = ['Mentoring']; out.relationship = ['Mentor']; out.topics = ['Mentoring']; }
  // Newsletter "I am a" select (optional; blank leaves the email-only mapping as is).
  if (form === 'newsletter') {
    if (v.includes('founder')) { out.interest = ['Applying as a founder']; }
    else if (v.includes('investor')) { out.relationship = ['Connector']; out.topics = ['Intro']; }
    else if (v.includes('partner') || v.includes('sponsor')) { out.interest = ['Partnership / sponsorship']; out.relationship = ['Prospect']; out.topics = ['Partnership']; }
    else if (v.includes('supporter')) { out.interest = ['Donating']; }
  }
}

const SKIP = new Set(['form-name', 'bot-field', 'website', 'sv-verified', 'subject', 'cf-turnstile-response', 'ip', 'user_agent', 'referrer', 'g-recaptcha-response']);

export function mapSubmission(payload) {
  if (!payload || !payload.form_name) return null;
  const form = payload.form_name;
  const spec = FORMS[form];
  if (!spec) return null;
  const d = payload.data || {};
  const out = { form, formLabel: spec.label, interest: [...spec.interest], relationship: [...spec.relationship], topics: [...spec.topics] };
  refine(form, d.interest, out);

  const email = (d.email || '').trim().toLowerCase() || null;
  const name = (d.name || '').trim() || (email ? email.split('@')[0] : 'Website visitor');
  out.email = email;
  out.name = name;
  out.typedName = (d.name || '').trim() || null;
  out.phone = (d.phone || '').trim() || null;
  out.company = (d.org || d.organization || d.company || '').trim() || null;
  out.date = (payload.created_at || new Date().toISOString()).slice(0, 10);

  const detail = (d.interest || '').trim();
  out.detail = detail || null;
  out.summary = `Website: ${spec.label}${detail ? ` (${detail})` : ''}`;

  // Notes keep everything the person typed so nothing is lost in mapping.
  const lines = [];
  if (d.message) lines.push(d.message.trim());
  for (const [k, v] of Object.entries(d)) {
    if (SKIP.has(k) || ['name', 'email', 'phone', 'message'].includes(k)) continue;
    if (v && String(v).trim()) lines.push(`${k}: ${String(v).trim()}`);
  }
  lines.push(`Submitted via Netlify form "${form}"${payload.id ? ` (id ${payload.id})` : ''}${payload.site_url ? ` on ${payload.site_url}` : ''}`);
  out.notes = lines.join('\n');
  out.interest = [...new Set(out.interest)];
  out.relationship = [...new Set(out.relationship)];
  out.topics = [...new Set(out.topics)];
  return out;
}
