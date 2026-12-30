// Bot checks on the form front door (netlify/functions/submit.mjs) and the CRM sync
// gate (submission-created.mjs). Run with: npm test
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handler as submit } from '../netlify/functions/submit.mjs';
import { signSubmission } from '../netlify/functions/lib/turnstile.mjs';

const realFetch = globalThis.fetch;
const calls = [];
const fakeFetch = (replies) => async (url, opts = {}) => {
  calls.push({ url: String(url), body: String(opts.body || '') });
  const reply = replies[String(url)] || { status: 200, json: {} };
  return { ok: reply.status < 400, status: reply.status, json: async () => reply.json, text: async () => JSON.stringify(reply.json) };
};
const post = (fields) => ({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '203.0.113.9' }, body: new URLSearchParams(fields).toString() });
const fields = { 'form-name': 'contact', name: 'Test Person', email: 'test@example.org', message: 'Hello' };

beforeEach(() => {
  calls.length = 0;
  process.env.TURNSTILE_SECRET_KEY = 'test-secret';
  process.env.URL = 'https://example.test';
  delete process.env.DEPLOY_PRIME_URL;
});
afterEach(() => { globalThis.fetch = realFetch; });

test('a filled honeypot answers ok and forwards nothing', async () => {
  globalThis.fetch = fakeFetch({});
  const res = await submit(post({ ...fields, website: 'http://spam.example' }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { ok: true });
  assert.equal(calls.length, 0);
});

test('a missing token is refused before anything is forwarded', async () => {
  globalThis.fetch = fakeFetch({});
  const res = await submit(post(fields));
  assert.equal(res.statusCode, 400);
  assert.match(JSON.parse(res.body).error, /person/i);
  assert.equal(calls.length, 0);
});

test('a token Cloudflare rejects is refused with the same message', async () => {
  globalThis.fetch = fakeFetch({ 'https://challenges.cloudflare.com/turnstile/v0/siteverify': { status: 200, json: { success: false, 'error-codes': ['invalid-input-response'] } } });
  const res = await submit(post({ ...fields, 'cf-turnstile-response': 'bad' }));
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 1, 'only Cloudflare was called');
  assert.match(calls[0].body, /remoteip=203\.0\.113\.9/);
});

test('a valid token is forwarded to Netlify Forms, signed, without the token', async () => {
  globalThis.fetch = fakeFetch({ 'https://challenges.cloudflare.com/turnstile/v0/siteverify': { status: 200, json: { success: true } } });
  const res = await submit(post({ ...fields, 'cf-turnstile-response': 'good', website: '' }));
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://example.test/');
  const sent = new URLSearchParams(calls[1].body);
  assert.equal(sent.get('form-name'), 'contact');
  assert.equal(sent.get('message'), 'Hello');
  assert.equal(sent.get('cf-turnstile-response'), null);
  assert.equal(sent.get('website'), null);
  assert.equal(sent.get('sv-verified'), signSubmission('contact', 'test@example.org'));
});

test('a form with a subject field gets the sender name in the notification subject', async () => {
  globalThis.fetch = fakeFetch({ 'https://challenges.cloudflare.com/turnstile/v0/siteverify': { status: 200, json: { success: true } } });
  const res = await submit(post({ 'form-name': 'giving', name: ' Pat\r\nLee ', email: 'pat@example.org', interest: 'Not sure yet', subject: 'Giving inquiry', source: 'giving page', 'cf-turnstile-response': 'good' }));
  assert.equal(res.statusCode, 200);
  const sent = new URLSearchParams(calls[1].body);
  assert.equal(sent.get('subject'), 'Giving inquiry: Pat Lee');
  assert.equal(sent.get('source'), 'giving page');
  assert.equal(sent.get('interest'), 'Not sure yet');
});

test('the sync ignores a submission that did not come through submit', async () => {
  const { handler: sync } = await import('../netlify/functions/submission-created.mjs');
  globalThis.fetch = fakeFetch({});
  process.env.NOTION_TOKEN = 'secret_test';
  const payload = { form_name: 'contact', data: { name: 'Test Person', email: 'test@example.org', message: 'Hello' }, created_at: '2026-11-01T12:00:00Z' };
  const unsigned = await sync({ body: JSON.stringify({ payload }) });
  assert.equal(unsigned.body, 'ignored');
  assert.equal(calls.length, 0, 'no Notion or Klaviyo call');
  payload.data['sv-verified'] = signSubmission('contact', 'test@example.org');
  const signed = await sync({ body: JSON.stringify({ payload }) });
  assert.notEqual(signed.body, 'ignored');
  assert.ok(calls.some((c) => c.url.includes('api.notion.com')), 'Notion was called for the signed one');
});

test('a form without a name field gets the email in the notification subject', async () => {
  globalThis.fetch = fakeFetch({ 'https://challenges.cloudflare.com/turnstile/v0/siteverify': { status: 200, json: { success: true } } });
  await submit(post({ 'form-name': 'newsletter', email: 'pat@example.org', subject: 'Newsletter sign-up', 'cf-turnstile-response': 'good' }));
  assert.equal(new URLSearchParams(calls[1].body).get('subject'), 'Newsletter sign-up: pat@example.org');
});

const KLAVIYO = 'https://a.klaviyo.com/api/';
const syncOne = async (form_name, data, replies = {}) => {
  const { handler: sync } = await import('../netlify/functions/submission-created.mjs');
  process.env.NOTION_TOKEN = 'secret_test';
  process.env.KLAVIYO_PRIVATE_KEY = 'pk_test';
  process.env.KLAVIYO_LIST_ID = 'LIST';
  globalThis.fetch = fakeFetch({ [`${KLAVIYO}profile-subscription-bulk-create-jobs`]: { status: 202, json: {} }, [`${KLAVIYO}profile-import`]: { status: 201, json: { data: { id: 'P1' } } }, ...replies });
  try {
    const res = await sync({ body: JSON.stringify({ payload: { form_name, data: { ...data, 'sv-verified': signSubmission(form_name, data.email) }, created_at: '2026-12-30T12:00:00Z' } }) });
    const klaviyo = calls.filter((c) => c.url.startsWith(KLAVIYO)).map((c) => ({ path: c.url.slice(KLAVIYO.length), data: JSON.parse(c.body).data }));
    const interaction = calls.filter((c) => c.url.endsWith('/v1/pages')).map((c) => JSON.parse(c.body).properties).find((p) => p.Notes);
    return { res, klaviyo, notes: interaction?.Notes.rich_text[0].text.content };
  } finally { delete process.env.KLAVIYO_PRIVATE_KEY; delete process.env.KLAVIYO_LIST_ID; }
};

test('every form adds the person to the Klaviyo list, and only the newsletter subscribes', async () => {
  const job = await syncOne('careers', { name: 'Pat van Lee', email: 'pat@example.org', message: 'Hi', subject: 'Job application: Pat van Lee' });
  assert.deepEqual(job.klaviyo.map((c) => c.path), ['profile-import', 'lists/LIST/relationships/profiles']);
  assert.deepEqual(job.klaviyo[1].data, [{ type: 'profile', id: 'P1' }]);
  assert.deepEqual(job.klaviyo[0].data.attributes, { email: 'pat@example.org', properties: { 'Website form: Job application': '2026-12-30' }, first_name: 'Pat', last_name: 'van Lee' });
  assert.match(job.notes, /\nKlaviyo: added to the Email List$/);
  assert.doesNotMatch(job.notes, /subject:/);
  calls.length = 0;
  const news = await syncOne('newsletter', { email: 'sam@example.org', interest: 'Founder' });
  assert.deepEqual(news.klaviyo.map((c) => c.path), ['profile-import', 'profile-subscription-bulk-create-jobs']);
  assert.equal(news.klaviyo[0].data.attributes.properties.interest, 'Founder');
  assert.equal(news.klaviyo[0].data.attributes.first_name, undefined);
  assert.equal(news.klaviyo[1].data.relationships.list.data.id, 'LIST');
  assert.match(news.notes, /\nKlaviyo: subscribed/);
});

test('a Klaviyo failure still files the person in the CRM and says so in the notes', async () => {
  const r = await syncOne('contact', { name: 'Pat Lee', email: 'pat@example.org', message: 'x'.repeat(5000) }, { [`${KLAVIYO}profile-import`]: { status: 403, json: { errors: [] } } });
  assert.equal(r.res.body, 'synced');
  assert.match(r.notes, /\nKlaviyo: FAILED, not added$/);
  assert.ok(r.notes.length <= 2000);
});

test('a giving inquiry reaches the CRM', async () => {
  const r = await syncOne('giving', { name: 'Pat Lee', email: 'pat@example.org', message: 'Hi', interest: 'An individual gift' });
  assert.equal(r.res.body, 'synced');
  assert.ok(r.notes);
});
