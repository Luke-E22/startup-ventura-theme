// Pulls the events schedule from the Notion CRM "Events" database into
// preview/events-data.json, which gen.mjs renders on /events, /workshops and in the
// calendar feeds (preview/calendar.mjs).
//
// Design: fail-soft. This script NEVER breaks the build. If NOTION_TOKEN is missing (local
// dev) or Notion errors, it falls back to the list the live site published last, and only
// then to the committed snapshot. The live list comes first because an old snapshot would
// silently drop events from every subscriber's calendar until the next good build.
//
// Source of truth: Notion > Startup Ventura CRM > "Events", the SAME database the CRM uses
// for RSVPs and outreach, so there is exactly one events list.
//   Upcoming, Registration Open: on the site, and in the feeds once the row has a Date.
//   Cancelled: marked as cancelled on the site and in the feeds, then dropped. Use this
//     instead of deleting a row, so subscribers see that it is off.
//   Completed: off the site, kept in the feeds for a year so it stays in people's calendars.
//   Draft, Planning: internal.
// Rows also need Audience = Public. Event Type "Workshop Series" is a workshop, everything
// else a community event. "Website Category" is the tag pill on the site (optional).
// Repeating events: Repeats, Repeat Until and Skip Dates (optional; one-time without them).
// Rebuilds nightly via .github/workflows/nightly-rebuild.yml -> Netlify hook.
//
// Requires (Netlify env): NOTION_TOKEN, an internal integration secret with read access,
// connected to the Events database in Notion.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fromNotion, NOTION_STATUSES, SITE_ORIGIN } from '../preview/calendar.mjs';

const DB_ID = '5ae3efc8789848eba86180096ffd78ef'; // CRM "Events" DB (not secret)
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'preview', 'events-data.json');
export const LIVE_LIST = `${SITE_ORIGIN}/calendar/events.json`;

/** The list the live site published last, or null (not launched yet, offline, bad data). */
export async function lastPublished() {
  try {
    const res = await fetch(LIVE_LIST, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const list = await res.json();
    return Array.isArray(list) && list.length && list.every((e) => e && e.id && e.title && 'start' in e) ? list : null;
  } catch { return null; }
}

/** Every publishable row in Notion. Throws on any problem. */
export async function fromNotionDb(token) {
  const pages = [];
  let cursor;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${DB_ID}/query`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filter: { or: NOTION_STATUSES.map((name) => ({ property: 'Status', select: { equals: name } })) },
        sorts: [{ property: 'Date', direction: 'ascending' }],
        page_size: 100,
        ...(cursor ? { start_cursor: cursor } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Notion API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    pages.push(...(data.results || []));
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  const events = pages.map(fromNotion).filter(Boolean);
  if (!events.length) throw new Error('query returned zero publishable events');
  return events;
}

/** The list to build with, and where it came from. list is null when the snapshot should stay. */
export async function loadEvents(token) {
  const live = await lastPublished();
  if (token) {
    try {
      const rows = await fromNotionDb(token);
      // An event cancelled before the public ever saw it is nobody's business.
      const list = live ? rows.filter((e) => e.status !== 'cancelled' || live.some((l) => l.id === e.id)) : rows;
      return { list, from: 'Notion' };
    } catch (err) {
      console.warn(`events: Notion fetch failed (${err.message}).`);
    }
  } else console.log('events: NOTION_TOKEN not set.');
  return { list: live, from: live ? 'the live site' : 'the committed snapshot' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let { list, from } = await loadEvents(process.env.NOTION_TOKEN);
  // TEMPORARY, remove before merging: made-up events so the pull request preview has dates to try.
  if (process.env.CONTEXT === 'deploy-preview') list = [...(list || JSON.parse(fs.readFileSync(OUT, 'utf8'))), ...JSON.parse(fs.readFileSync(path.join(path.dirname(OUT), 'events-sample.json'), 'utf8'))];
  if (list) fs.writeFileSync(OUT, JSON.stringify(list, null, 2) + '\n');
  console.log(`events: using ${from}${list ? ` (${list.length} events)` : ''}.`);
  for (const e of list || []) {
    if (e.start.includes('T') && !e.end) console.warn(`events: "${e.title}" has no end time; the calendar shows one hour.`);
    if (e.until && !e.repeat) console.warn(`events: "${e.title}" has Repeat Until but no Repeats value.`);
  }
}
