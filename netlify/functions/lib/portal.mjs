// Files an application in the member portal (app.startupventura.com). The body is signed
// the way Svix signs a webhook, so the portal can tell it came from this site's server:
//   svix-signature: v1,<base64 HMAC-SHA256 of "id.timestamp.body">
// with the shared secret WEBSITE_INTAKE_SECRET ("whsec_" plus base64, the same value in
// both Netlify projects). PORTAL_URL is the portal's address for the deploy context.
// With either one unset nothing is sent. Never throws, and never logs a field value.
import { createHmac, randomUUID } from 'node:crypto';

const TIMEOUT_MS = 7000;

/** The three headers that prove who sent `body`. Exported for the tests. */
export function signPortalBody(body, { secret, id = `msg_${randomUUID()}`, now = Date.now() }) {
  const timestamp = String(Math.floor(now / 1000));
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const signature = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
  return { 'svix-id': id, 'svix-timestamp': timestamp, 'svix-signature': `v1,${signature}` };
}

/**
 * POST `payload` as JSON to a path of the portal, such as "/api/website/mentor-applications".
 * Returns { ok, status, data }: `ok` for a 2xx answer, `status` 0 when nothing was sent or
 * nothing came back, `data` the answer's JSON ({ outcome: "submitted" }) or null. A failure
 * with status 0 also has `reason`: "not-configured", "timeout" or "network". After a timeout
 * the portal may still have filed it.
 */
export async function postToPortal(path, payload, { timeoutMs = TIMEOUT_MS } = {}) {
  const secret = process.env.WEBSITE_INTAKE_SECRET || '';
  const base = (process.env.PORTAL_URL || '').replace(/\/+$/, '');
  if (!secret || !base) return { ok: false, status: 0, data: null, reason: 'not-configured' };
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'startupventura-submit', ...signPortalBody(body, { secret }) },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, reason: err.name === 'TimeoutError' ? 'timeout' : 'network' };
  }
}
