// The founder application: what its function sends where, and that the page and the portal's list of
// questions agree. Run with: npm test
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../netlify/functions/founder-application.mjs';
import { isSignedSubmission } from '../netlify/functions/lib/turnstile.mjs';
import { mapSubmission } from '../netlify/functions/lib/map-submission.mjs';
import { FORM, SCREENS, founderStage } from '../preview/founder-application.mjs';

const CHECK = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const PORTAL = 'https://portal.test/api/website/founder-applications';
const DECK = 'https://portal.test/api/website/founder-deck';
const realFetch = globalThis.fetch;
let calls = [], replies = {};
const fields = { founder_1_full_name: 'Test Person', founder_1_email: 'Test@Example.org', company_name: 'Test Company', description: 'A private answer' };
const post = (body) => handler({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '203.0.113.9' }, body: JSON.stringify(body) });
const submit = (extra = {}) => post({ action: 'submit', token: 'good', website: '', fields, ...extra });
const read = (res) => JSON.parse(res.body);

beforeEach(() => {
  calls = [];
  replies = { [CHECK]: { status: 200, json: { success: true } }, [PORTAL]: { status: 200, json: { status: 'received' } } };
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: 'test-secret', URL: 'https://example.test', PORTAL_URL: 'https://portal.test', WEBSITE_INTAKE_SECRET: `whsec_${Buffer.from('test').toString('base64')}` });
  delete process.env.DEPLOY_PRIME_URL;
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), body: String(opts.body || ''), headers: opts.headers });
    const reply = replies[String(url)] || { status: 200, json: {} };
    if (reply.throws) throw Object.assign(new Error('x'), { name: reply.throws });
    return { ok: reply.status < 400, status: reply.status, json: async () => reply.json };
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

test('an accepted application: all answers to the portal, only name, email and company to Netlify Forms', async () => {
  const res = await submit();
  assert.deepEqual([res.statusCode, read(res)], [200, { status: 'received' }]);
  assert.deepEqual(calls.map((c) => c.url), [CHECK, PORTAL, 'https://example.test/']);
  assert.deepEqual(JSON.parse(calls[1].body), { clientAddress: '203.0.113.9', fields });
  assert.ok(calls[1].headers['svix-signature']);
  const sent = Object.fromEntries(new URLSearchParams(calls[2].body));
  assert.deepEqual(Object.keys(sent).sort(), ['company', 'email', 'form-name', 'name', 'source', 'subject', 'sv-verified']);
  assert.equal(sent.subject, 'Founder application: Test Person, Test Company');
  assert.ok(!calls[2].body.includes('private'));
  assert.ok(isSignedSubmission('founder-application', sent.email, sent['sv-verified']));
  const crm = mapSubmission({ form_name: 'founder-application', data: sent });
  assert.equal(crm.email, 'test@example.org');
  assert.equal(crm.company, 'Test Company');
});

test('a failed record does not tell the founder that the application failed', async () => {
  replies['https://example.test/'] = { throws: 'TimeoutError' };
  assert.deepEqual(read(await submit()), { status: 'received' });
});

test('a rejected token and a filled honeypot never reach the portal', async () => {
  replies[CHECK] = { status: 200, json: { success: false } };
  const res = await submit();
  assert.equal(res.statusCode, 400);
  assert.match(read(res).error, /person/);
  assert.deepEqual(read(await submit({ website: 'x' })), { status: 'received' });
  assert.deepEqual(calls.map((c) => c.url), [CHECK]);
});

test('what the portal refuses goes back by name, and no record is filed', async () => {
  replies[PORTAL].json = { status: 'refused', message: 'Work through the list.', fieldErrors: { website_url: 'Wrong.' }, missing: [{ field: 'users', label: 'Users' }] };
  assert.deepEqual(read(await submit()), replies[PORTAL].json);
  assert.equal(calls.length, 2);
});

test('a portal that is down, answers a page, or is not set up keeps the answers in the browser', async () => {
  for (const reply of [{ status: 503, json: null }, { status: 200, json: null }, { throws: 'TypeError' }]) {
    replies[PORTAL] = reply; calls = [];
    const res = await submit();
    assert.equal(res.statusCode, 502);
    assert.match(read(res).error, /safe in this browser/);
    assert.equal(calls.length, 2);
  }
  replies[PORTAL] = { throws: 'TimeoutError' };
  assert.match(read(await submit()).error, /cannot say yet/);
  delete process.env.WEBSITE_INTAKE_SECRET;
  assert.equal((await submit()).statusCode, 502);
});

test('the deck: an upload address, then a check, and refusals pass through', async () => {
  replies[DECK] = { status: 200, json: { status: 'ready', path: 'open/a.pdf', uploadUrl: 'https://storage.test/a' } };
  assert.deepEqual(read(await post({ action: 'deck-sign' })), replies[DECK].json);
  assert.deepEqual(JSON.parse(calls[0].body), { action: 'sign', clientAddress: '203.0.113.9' });
  replies[DECK].json = { status: 'refused', message: 'That file is not a PDF.' };
  assert.deepEqual(read(await post({ action: 'deck-confirm', path: 'open/a.pdf' })), replies[DECK].json);
  replies[DECK] = { status: 503, json: null };
  assert.equal((await post({ action: 'deck-sign' })).statusCode, 502);
});

test('anything else is refused', async () => {
  assert.equal((await handler({ httpMethod: 'GET', headers: {} })).statusCode, 405);
  assert.equal((await handler({ httpMethod: 'POST', headers: {}, body: '{' })).statusCode, 400);
  for (const body of [null, {}, { action: 'x' }, { action: 'submit' }, { action: 'submit', fields: { a: 1 } }]) assert.equal((await post(body)).statusCode, 400);
  assert.equal(calls.length, 0);
});

test('the page has one control for every name the portal reads', () => {
  const html = founderStage({ A: '', gsPhoto: () => '', submitLabel: (x) => x, turnstile: '', honeypot: '', film: {}, findUrl: '', openAt: '2027-01-11T00:00:00-08:00', closeAt: '2027-02-26T23:59:00-08:00', graceHours: 24, preview: false });
  const app = html.slice(0, html.indexOf('<form name="founder-application"'));
  const names = [...FORM.fields.map((f) => f.key), 'age_attested', 'confirm_true'];
  for (let n = 1; n <= FORM.founder.max; n += 1) for (const q of FORM.founder.questions) {
    if (!['education', 'work'].includes(q.key)) { names.push(`founder_${n}_${q.key}`); continue; }
    for (let i = 0; i < FORM.founder[q.key].max; i += 1) for (const c of FORM.founder[q.key].columns) names.push(`founder_${n}_${q.key}_${i}_${c.key}`);
  }
  for (const n of names) {
    assert.ok(app.includes(` name="${n}"`), n);
    assert.equal(app.split(`id="fa-${n}"`).length, 2, `${n} has one control`);
    assert.equal(app.split(`data-field="${n}"`).length, 2, `${n} has one field`);
  }
  assert.equal(SCREENS.length, 13, 'the wording says thirteen');
});
