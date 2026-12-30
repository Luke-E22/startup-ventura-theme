// POST /.netlify/functions/founder-application: the founder application's way to the member portal.
// The page (assets/js/founder-stage.js) posts JSON with an `action`:
//   submit        the whole application. Checked for a person, then sent to the portal in a signed
//                 request (lib/portal.mjs). The portal checks every answer again and stores it.
//   deck-sign     asks the portal for an address the browser uploads the pitch deck to.
//   deck-confirm  asks the portal to check the file that arrived there.
// The answers go to the portal and nowhere else. Once it has them, a short record (name, email,
// company) goes to the Netlify form "founder-application", signed like every other form, so the
// notification email, the CRM and Klaviyo hear about it. If that record fails the founder is not
// told: the application is in. If the portal cannot be reached, nothing is stored anywhere, the
// answers stay in the founder's browser, and the page asks them to send again. Sending twice is
// safe: the portal keeps one application per address.
// Logs carry the action and a reason, never an answer.
import { postToPortal } from './lib/portal.mjs';
import { HONEYPOT_FIELD, NOT_A_PERSON, SIGNATURE_FIELD, clientIp, signSubmission, verifyTurnstile } from './lib/turnstile.mjs';
import { FORMS } from './lib/map-submission.mjs';

const FORM = 'founder-application';
const SUBMIT_PATH = '/api/website/founder-applications';
const DECK_PATH = '/api/website/founder-deck';
const MAX_BODY = 260000;
const SUBMIT_TIMEOUT_MS = 20000; // the portal stores the application and sends an email before it answers
const MAIL = 'info@startupventura.com';
const DOWN = `We could not send your application. Your answers are safe in this browser. Please try again in a few minutes, or write to ${MAIL}.`;
const SLOW = 'We did not hear back in time, so we cannot say yet whether your application arrived. Look for our email. If it is not there in ten minutes, send again. Sending twice is safe.';
const NO_DECK = 'The deck did not upload. Please try again in a few minutes. You can also send the application without it.';

const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
const oneLine = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The short record in Netlify Forms. Never throws. */
async function record(fields) {
  const site = process.env.DEPLOY_PRIME_URL || process.env.URL;
  if (!site) { console.error('founder-application: no site URL in the environment; no record filed'); return; }
  const name = oneLine(fields.founder_1_full_name, 80), email = oneLine(fields.founder_1_email, 254).toLowerCase(), company = oneLine(fields.company_name, 80);
  const body = new URLSearchParams({
    'form-name': FORM, subject: `${FORMS[FORM].subject}: ${[name, company].filter(Boolean).join(', ')}`,
    name, email, company, source: 'The full application is in the member portal.', [SIGNATURE_FIELD]: signSubmission(FORM, email),
  });
  try {
    const res = await fetch(`${site}/`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'startupventura-submit' },
      body: body.toString(), signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`founder-application: record refused by Netlify Forms (${res.status})`);
  } catch (err) {
    console.error(`founder-application: record failed (${err.name})`);
  }
}

async function submit(input, ip) {
  if (typeof input[HONEYPOT_FIELD] === 'string' && input[HONEYPOT_FIELD].trim()) {
    console.log('founder-application: honeypot filled, ignored');
    return json(200, { status: 'received' });
  }
  const { fields } = input;
  if (!fields || typeof fields !== 'object' || Array.isArray(fields) || Object.values(fields).some((v) => typeof v !== 'string')) return json(400, { error: 'Invalid request' });
  const person = await verifyTurnstile(input.token, ip);
  if (!person.ok) {
    console.warn(`founder-application: turnstile rejected (${person.reason})`);
    return json(400, { error: NOT_A_PERSON });
  }
  const answer = await postToPortal(SUBMIT_PATH, { clientAddress: ip, fields }, { timeoutMs: SUBMIT_TIMEOUT_MS });
  if (answer.ok && answer.data?.status === 'received') {
    await record(fields);
    return json(200, { status: 'received' });
  }
  if (answer.ok && answer.data?.status === 'refused') {
    const { message, fieldErrors, missing } = answer.data;
    console.log('founder-application: the portal asked for changes');
    return json(200, { status: 'refused', message, fieldErrors, missing });
  }
  console.error(`founder-application: submit failed (${answer.reason || answer.status || 'unexpected answer'})`);
  return json(502, { error: answer.reason === 'timeout' ? SLOW : DOWN });
}

async function deck(payload, ip) {
  const answer = await postToPortal(DECK_PATH, { ...payload, clientAddress: ip }, { timeoutMs: 15000 });
  const { status, path, uploadUrl, message } = answer.data || {};
  if (answer.ok && status === 'ready') return json(200, { status, path, uploadUrl });
  if (answer.ok && status === 'ok') return json(200, { status });
  if (answer.ok && status === 'refused') return json(200, { status, message });
  console.error(`founder-application: deck ${payload.action} failed (${answer.reason || answer.status || 'unexpected answer'})`);
  return json(502, { error: NO_DECK });
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  let input;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
    if (raw.length > MAX_BODY) return json(413, { error: 'Your answers are too long to send. Shorten the longest ones, then send again.' });
    input = JSON.parse(raw);
  } catch {
    return json(400, { error: 'Invalid request' });
  }
  const ip = clientIp(event.headers);
  if (input?.action === 'submit') return submit(input, ip);
  if (input?.action === 'deck-sign') return deck({ action: 'sign' }, ip);
  if (input?.action === 'deck-confirm' && typeof input.path === 'string') return deck({ action: 'confirm', path: input.path }, ip);
  return json(400, { error: 'Invalid request' });
};
