// The mentor application: what submit.mjs files in the portal, and what the copy in the form
// list says about it.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { handler as submit } from '../netlify/functions/submit.mjs';
import { EXPERTISE, HELP_WAYS, TIME, mentorApplication } from '../netlify/functions/lib/mentor-lists.mjs';

const realFetch = globalThis.fetch;
const FILE_URL = 'https://portal.example.test/api/website/mentor-applications';
const answers = {
  'form-name': 'mentor', subject: 'Mentor application', source: 'mentor sign-up', portal: 'typed by a visitor',
  expertise: 'Sales; Hiring and people; Other', other_expertise: 'Aquaponics', help: 'Lead a Lunch & Learn; Not sure yet',
  time: 'A few hours a month', why: 'To help.', name: 'Pat Lee', email: 'pat@example.org', organization: 'COO, Sample Company',
  years: '12', link: '', age: 'yes',
};
let calls;
// portal: the answer of the portal, or an error to throw. list: the status of Netlify Forms.
const site = (portal, list = 200) => {
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init.body });
    if (String(url) === FILE_URL) {
      if (portal instanceof Error) throw portal;
      return new Response(JSON.stringify(portal.json), { status: portal.status });
    }
    return new Response('', { status: list });
  };
};
const send = (fields = answers) => submit({ httpMethod: 'POST', headers: {}, body: new URLSearchParams(fields).toString() });
const copy = () => new URLSearchParams(calls.find((c) => c.url === 'https://example.test/').body);

beforeEach(() => {
  calls = [];
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.DEPLOY_PRIME_URL;
  process.env.URL = 'https://example.test';
  process.env.PORTAL_URL = 'https://portal.example.test';
  process.env.WEBSITE_INTAKE_SECRET = `whsec_${Buffer.from('fictional').toString('base64')}`;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.PORTAL_URL;
  delete process.env.WEBSITE_INTAKE_SECRET;
});

test('the answers become the application the portal takes', () => {
  assert.deepEqual(mentorApplication(new URLSearchParams(answers)), {
    email: 'pat@example.org', full_name: 'Pat Lee', linkedin_url: null, credential: 'COO, Sample Company',
    expertise: ['sales', 'hiring-and-people', 'other'], other_expertise: 'Aquaponics', help_ways: ['lunch-and-learn', 'not-sure'],
    time_commitment: 'few-hours-a-month', years_experience: '12', why_mentor: 'To help.', age_attested: true,
  });
});

test('no label holds the mark that joins them', () => {
  for (const [, label] of [...EXPERTISE, ...HELP_WAYS, ...TIME]) assert.doesNotMatch(label, /;/);
});

test('the application goes to the portal, then a copy to the form list', async () => {
  site({ status: 200, json: { outcome: 'submitted' } });
  const res = await send();
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls.map((c) => c.url), [FILE_URL, 'https://example.test/']);
  assert.equal(copy().get('portal'), 'In the portal\'s mentor list');
  assert.equal(copy().get('subject'), 'Mentor application: Pat Lee');
  assert.equal(copy().get('why'), 'To help.');
});

test('a second application is said to be one', async () => {
  site({ status: 200, json: { outcome: 'exists' } });
  assert.equal((await send()).statusCode, 200);
  assert.match(copy().get('portal'), /already has an application/);
});

test('when the portal does not take it, the person is not blocked and the subject says so', async () => {
  const late = Object.assign(new Error('late'), { name: 'TimeoutError' });
  for (const [portal, note] of [[{ status: 500, json: { outcome: 'failed' } }, /NOT in the portal \(failed\)/], [{ status: 502, json: null }, /answer 502/], [late, /Not confirmed/], [new TypeError('x'), /network/]]) {
    calls = [];
    site(portal);
    assert.equal((await send()).statusCode, 200);
    assert.match(copy().get('portal'), note);
    assert.equal(copy().get('subject'), 'CHECK, not in the portal. Mentor application: Pat Lee');
  }
});

test('without the portal settings it still reaches the form list', async () => {
  delete process.env.PORTAL_URL;
  site({ status: 200, json: {} });
  assert.equal((await send()).statusCode, 200);
  assert.equal(calls.length, 1);
  assert.match(copy().get('portal'), /not-configured/);
});

test('the person is told it failed only when both places failed', async () => {
  site({ status: 200, json: { outcome: 'submitted' } }, 500);
  assert.equal((await send()).statusCode, 200);
  site({ status: 500, json: { outcome: 'failed' } }, 500);
  assert.equal((await send()).statusCode, 502);
});

test('no other form goes to the portal', async () => {
  site({ status: 200, json: { outcome: 'submitted' } });
  await send({ 'form-name': 'contact', email: 'pat@example.org', name: 'Pat', message: 'Hi' });
  assert.deepEqual(calls.map((c) => c.url), ['https://example.test/']);
});
