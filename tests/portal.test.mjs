import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { afterEach, test } from 'node:test';
import { postToPortal, signPortalBody } from '../netlify/functions/lib/portal.mjs';

const SECRET = `whsec_${Buffer.from('a fictional secret for the tests').toString('base64')}`;
const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.WEBSITE_INTAKE_SECRET;
  delete process.env.PORTAL_URL;
});

test('the signature is over the id, the timestamp and the body', () => {
  const headers = signPortalBody('{"a":1}', { secret: SECRET, id: 'msg_1', now: 1_800_000_000_500 });
  const expected = createHmac('sha256', 'a fictional secret for the tests').update('msg_1.1800000000.{"a":1}').digest('base64');
  assert.deepEqual(headers, { 'svix-id': 'msg_1', 'svix-timestamp': '1800000000', 'svix-signature': `v1,${expected}` });
});

test('sends nothing without the secret or the address', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; };
  process.env.PORTAL_URL = 'https://portal.example.test';
  assert.deepEqual(await postToPortal('/api/x', {}), { ok: false, status: 0, data: null, reason: 'not-configured' });
  delete process.env.PORTAL_URL;
  process.env.WEBSITE_INTAKE_SECRET = SECRET;
  assert.equal((await postToPortal('/api/x', {})).reason, 'not-configured');
  assert.equal(calls, 0);
});

test('returns the answer of the portal, and never throws', async () => {
  process.env.PORTAL_URL = 'https://portal.example.test/';
  process.env.WEBSITE_INTAKE_SECRET = SECRET;
  let seen;
  globalThis.fetch = async (url, init) => { seen = { url, init }; return new Response('{"outcome":"submitted"}', { status: 200 }); };
  assert.deepEqual(await postToPortal('/api/x', { a: 1 }), { ok: true, status: 200, data: { outcome: 'submitted' } });
  assert.equal(seen.url, 'https://portal.example.test/api/x');
  assert.equal(seen.init.body, '{"a":1}');
  globalThis.fetch = async () => new Response('no json', { status: 503 });
  assert.deepEqual(await postToPortal('/api/x', {}), { ok: false, status: 503, data: null });
  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
  assert.equal((await postToPortal('/api/x', {})).reason, 'network');
  globalThis.fetch = async () => { throw Object.assign(new Error('late'), { name: 'TimeoutError' }); };
  assert.equal((await postToPortal('/api/x', {})).reason, 'timeout');
});
