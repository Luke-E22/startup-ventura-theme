// The calendar feeds: what Notion rows become, and that edits and cancellations reach
// subscribers as updates of the same event. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEEDS, calendarText, feedEvents, fromNotion, fromWall, googleCopyUrl, nextOccurrence, notionToWall, parseDates, repeatLabel, rruleFor, singleText, subscribeLinks, timeLabel, uidFor } from '../preview/calendar.mjs';
import { loadEvents } from '../scripts/fetch-events.mjs';

const NOW = Date.parse('2027-01-15T18:00:00Z');
const base = { id: '3a1b850d-eb8d-81ef-82d3-cd325246356e', num: 2, kind: 'workshop', status: 'confirmed', title: 'Google Maps, search; and you', desc: 'Line one.\nLine two.', tag: '', start: '2027-03-09T18:00', end: '2027-03-09T19:30', location: '1 Main St, Ventura', link: '', repeat: '', until: '', skip: [], edited: '2027-01-10T12:00:00.000Z' };
const ev = (o = {}) => ({ ...base, ...o });
const [ALL, WORKSHOPS, COMMUNITY] = FEEDS;
const unfold = (s) => s.replace(/\r\n /g, '');
const feed = (events, f = ALL) => unfold(calendarText(f, feedEvents(events, NOW)));
const line = (ics, name) => ics.split('BEGIN:VEVENT')[1]?.split('\r\n').find((l) => l.startsWith(name));

test('the feed addresses never change', () => {
  assert.deepEqual(FEEDS.map((f) => subscribeLinks(f).copy), ['https://startupventura.com/calendar/all.ics', 'https://startupventura.com/calendar/workshops.ics', 'https://startupventura.com/calendar/community.ics']);
});

test('the UID depends on the Notion page only', () => {
  assert.equal(uidFor(base), '3a1b850deb8d81ef82d3cd325246356e@startupventura.com');
  assert.equal(uidFor(ev({ title: 'New name', start: '2027-05-01T09:00', num: 99 })), uidFor(base));
});

test('an edit keeps the UID and raises the sequence', () => {
  const before = feed([base]); const after = feed([ev({ start: '2027-03-10T18:00', end: '', title: 'Moved', edited: '2027-01-11T12:00:00.000Z' })]);
  assert.equal(line(before, 'UID'), line(after, 'UID'));
  assert.ok(Number(line(after, 'SEQUENCE').slice(9)) > Number(line(before, 'SEQUENCE').slice(9)));
  assert.equal(line(after, 'DTSTART'), 'DTSTART;TZID=America/Los_Angeles:20270310T180000');
  assert.equal(line(after, 'DTEND'), 'DTEND;TZID=America/Los_Angeles:20270310T190000');
});

test('an unchanged list gives a byte-identical feed on the next build', () => {
  assert.equal(calendarText(ALL, feedEvents([base], NOW)), calendarText(ALL, feedEvents([base], NOW + 864e5)));
});

test('a cancelled event is marked, then dropped 30 days after its date', () => {
  const off = ev({ status: 'cancelled' });
  const ics = feed([off]);
  assert.equal(line(ics, 'STATUS'), 'STATUS:CANCELLED');
  assert.match(line(ics, 'SUMMARY'), /^SUMMARY:Cancelled: /);
  assert.equal(line(ics, 'UID'), line(feed([base]), 'UID'));
  assert.equal(feedEvents([off], Date.parse('2027-04-07T00:00:00Z')).length, 1);
  assert.equal(feedEvents([off], Date.parse('2027-04-10T00:00:00Z')).length, 0);
  const endless = ev({ status: 'cancelled', repeat: 'weekly' });
  assert.equal(feedEvents([endless], Date.parse('2027-03-01T00:00:00Z')).length, 1);
  assert.equal(feedEvents([endless], Date.parse('2027-03-20T00:00:00Z')).length, 0);
});

test('past events stay in the feed for a year', () => {
  assert.equal(feedEvents([ev({ status: 'completed' })], Date.parse('2028-03-01T00:00:00Z')).length, 1);
  assert.equal(feedEvents([base], Date.parse('2028-04-01T00:00:00Z')).length, 0);
});

test('undated rows stay out, and an empty feed is still a whole calendar', () => {
  const ics = feed([ev({ start: '', end: '' })]);
  assert.ok(!ics.includes('BEGIN:VEVENT'));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n[\s\S]*BEGIN:VTIMEZONE[\s\S]*END:VCALENDAR\r\n$/);
});

test('each feed carries its own kind', () => {
  const list = [base, ev({ id: 'c', kind: 'community' })];
  const count = (f) => feed(list, f).split('BEGIN:VEVENT').length - 1;
  assert.deepEqual([count(ALL), count(WORKSHOPS), count(COMMUNITY)], [2, 1, 1]);
});

test('Notion times land on the Ventura clock in winter and summer', () => {
  assert.equal(notionToWall('2027-01-13T02:00:00.000Z'), '2027-01-12T18:00');
  assert.equal(notionToWall('2027-07-14T01:00:00.000+00:00'), '2027-07-13T18:00');
  assert.equal(notionToWall('2027-07-13T18:00:00.000-07:00'), '2027-07-13T18:00');
  assert.equal(notionToWall('2027-07-13T21:00:00', 'America/New_York'), '2027-07-13T18:00');
  assert.equal(notionToWall('2027-07-13'), '2027-07-13');
  assert.equal(new Date(fromWall('2027-03-09T18:00')).toISOString(), '2027-03-10T02:00:00.000Z');
  assert.equal(new Date(fromWall('2027-03-16T18:00')).toISOString(), '2027-03-17T01:00:00.000Z');
});

test('repeating events: rules, last date, skipped dates', () => {
  const weekly = ev({ repeat: 'weekly', until: '2027-04-06', skip: ['2027-03-23'] });
  const ics = feed([weekly]);
  assert.equal(line(ics, 'RRULE'), 'RRULE:FREQ=WEEKLY;UNTIL=20270407T065900Z');
  assert.equal(line(ics, 'EXDATE'), 'EXDATE;TZID=America/Los_Angeles:20270323T180000');
  assert.equal(rruleFor(ev({ repeat: 'monthly-weekday' })), 'FREQ=MONTHLY;BYDAY=2TU');
  assert.equal(rruleFor(ev({ repeat: 'monthly-weekday', start: '2027-03-30T18:00' })), 'FREQ=MONTHLY;BYDAY=-1TU');
  const at = (e, iso) => nextOccurrence(e, Date.parse(iso))?.start;
  assert.equal(at(weekly, '2027-03-17T12:00:00Z'), '2027-03-30T18:00'); // the 23rd is skipped
  assert.equal(at(weekly, '2027-04-08T12:00:00Z'), undefined);
  assert.equal(at(ev({ repeat: 'monthly-weekday', start: '2027-03-30T18:00' }), '2027-04-10T12:00:00Z'), '2027-04-27T18:00');
  assert.equal(at(ev({ repeat: 'monthly-date', start: '2027-01-31T18:00', end: '' }), '2027-02-02T12:00:00Z'), '2027-03-31T18:00');
  assert.equal(repeatLabel(weekly), 'Every Tuesday until Apr 6');
  assert.deepEqual(parseDates('2027-03-23, 4/6/2027 (spring break)'), ['2027-03-23', '2027-04-06']);
});

test('all-day events end the day after, as calendars expect', () => {
  const ics = feed([ev({ start: '2027-06-10', end: '2027-06-11' })]);
  assert.equal(line(ics, 'DTSTART'), 'DTSTART;VALUE=DATE:20270610');
  assert.equal(line(ics, 'DTEND'), 'DTEND;VALUE=DATE:20270612');
});

test('text is escaped, and lines fold at 75 octets without splitting a character', () => {
  const ics = calendarText(ALL, feedEvents([ev({ desc: 'Café ☕ and more, '.repeat(20) })], NOW));
  assert.match(unfold(ics), /SUMMARY:Google Maps\\, search\\; and you\r\n/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75 && !l.includes('\ufffd')));
  assert.ok(!/[^\r]\n/.test(ics));
});

test('subscribe links subscribe, copies are single events', () => {
  const l = subscribeLinks(WORKSHOPS);
  assert.equal(l.apple, 'webcal://startupventura.com/calendar/workshops.ics');
  assert.equal(l.google, 'https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fstartupventura.com%2Fcalendar%2Fworkshops.ics');
  assert.match(l.outlook, /^https:\/\/outlook\.live\.com\/calendar\/0\/addfromweb\?url=https%3A%2F%2Fstartupventura\.com%2Fcalendar%2Fworkshops\.ics&name=Startup%20Ventura%20workshops$/);
  assert.match(l.office, /^https:\/\/outlook\.office\.com\/calendar\/0\/addfromweb\?/);
  assert.equal(singleText(base).split('BEGIN:VEVENT').length, 2);
  assert.equal(new URL(googleCopyUrl(base, { start: base.start, end: base.end })).searchParams.get('dates'), '20270309T180000/20270309T193000');
});

test('time labels read naturally', () => {
  assert.equal(timeLabel({ start: '2027-03-09T18:00', end: '2027-03-09T19:30' }), '6 to 7:30 PM');
  assert.equal(timeLabel({ start: '2027-03-09T11:00', end: '2027-03-09T13:00' }), '11 AM to 1 PM');
  assert.equal(timeLabel({ start: '2027-03-09', end: '2027-03-09' }), '');
});

// ---- Notion rows and the fallbacks
const page = (o = {}) => ({ id: base.id, last_edited_time: '2027-01-10T12:00:00.000Z', properties: {
  'Event Name': { title: [{ plain_text: o.title || 'Search and Maps' }] }, Status: { select: { name: o.status || 'Upcoming' } }, Audience: { select: 'audience' in o ? o.audience && { name: o.audience } : { name: 'Public' } },
  Date: { date: 'date' in o ? o.date : { start: '2027-03-09T18:00:00.000-08:00', end: '2027-03-09T19:30:00.000-08:00', time_zone: null } }, 'Event Type': { select: { name: o.type || 'Workshop Series' } },
  'Event ID': { unique_id: { prefix: 'EVT', number: 2 } }, Description: { rich_text: [] }, Location: { rich_text: [{ plain_text: 'Ventura' }] }, Link: { url: o.link ?? null }, 'Website Category': { select: null } } });

test('only public, published rows come through', () => {
  assert.equal(fromNotion(page()).start, '2027-03-09T18:00');
  assert.equal(fromNotion(page({ type: 'General / Mixed' })).kind, 'community');
  assert.equal(fromNotion(page({ audience: 'Cohort' })), null);
  assert.equal(fromNotion(page({ audience: null })), null);
  assert.equal(fromNotion(page({ status: 'Draft' })), null);
  assert.equal(fromNotion(page({ status: 'Cancelled', date: null })), null);
  assert.equal(fromNotion(page({ link: 'javascript:alert(1)' })).link, '');
});

const withFetch = async (notion, live, run) => {
  const real = globalThis.fetch; const warn = console.warn; console.warn = () => {};
  globalThis.fetch = async (url) => { const r = String(url).includes('notion.com') ? notion : live; if (!r) throw new Error('offline'); return { ok: r.status === 200, status: r.status, json: async () => r.json, text: async () => '' }; };
  try { return await run(); } finally { globalThis.fetch = real; console.warn = warn; }
};
const ok = (json) => ({ status: 200, json });
test('when Notion is down the last published list is used, so subscribers lose nothing', async () => {
  assert.deepEqual(await withFetch({ status: 500 }, ok([base]), () => loadEvents('t')), { list: [base], from: 'the live site' });
  assert.equal((await withFetch(null, { status: 404 }, () => loadEvents('t'))).list, null);
  assert.equal((await withFetch(ok({ results: [] }), ok([base]), () => loadEvents('t'))).from, 'the live site');
});
test('an event cancelled before it was ever public is never shown', async () => {
  const off = ok({ results: [page({ status: 'Cancelled' })] });
  assert.equal((await withFetch(off, ok([ev({ id: 'other' })]), () => loadEvents('t'))).list.length, 0);
  assert.equal((await withFetch(off, ok([base]), () => loadEvents('t'))).list[0].status, 'cancelled');
});
