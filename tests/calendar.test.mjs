// The calendar feeds: what the Google calendar becomes, and that edits and cancellations
// reach subscribers as updates of the same event. Run with: npm install && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ICAL from 'ical.js';
import { FEEDS, anchorFor, calendarText, feedEvents, fromWall, googleCopyUrl, nextOccurrence, repeatLabel, singleText, subscribeLinks, timeLabel, toWall } from '../preview/calendar.mjs';
import { loadEvents, readCalendar, reconcile, splitLink } from '../scripts/fetch-events.mjs';

const NOW = Date.parse('2027-01-15T18:00:00Z');
const [ALL, WORKSHOPS, COMMUNITY] = FEEDS;
const unfold = (s) => s.replace(/\r\n /g, '');
const feed = (events, f = ALL, now = NOW) => unfold(calendarText(f, feedEvents(events, now)));
const line = (ics, name, n = 1) => ics.split('BEGIN:VEVENT')[n]?.split('\r\n').find((l) => l.startsWith(name));

// Files shaped the way Google writes them: one-time events in UTC, series with a TZID.
const gcal = (...events) => ['BEGIN:VCALENDAR', 'PRODID:-//Google Inc//Google Calendar 70.9054//EN', 'VERSION:2.0', 'X-WR-TIMEZONE:America/Los_Angeles', ...events.flat(), 'END:VCALENDAR', ''].join('\r\n');
const vevent = (o = {}) => Object.entries({ 'DTSTART': '20270310T020000Z', 'DTEND': '20270310T033000Z', DTSTAMP: '20270115T000000Z', UID: 'abc123@google.com', 'LAST-MODIFIED': '20270110T120000Z', SEQUENCE: '0', STATUS: 'CONFIRMED', SUMMARY: 'Founder night', DESCRIPTION: 'Bring a question.', LOCATION: '1 Main St\\, Ventura', ...o })
  .filter(([, v]) => v !== null).reduce((l, [k, v]) => [...l, `${k}:${v}`], ['BEGIN:VEVENT']).concat('END:VEVENT');
const LA = ';TZID=America/Los_Angeles';
const series = (rrule, o = {}) => vevent({ DTSTART: null, DTEND: null, [`DTSTART${LA}`]: '20270223T083000', [`DTEND${LA}`]: '20270223T093000', RRULE: rrule, SUMMARY: 'Founder coffee', UID: 'coffee@google.com', ...o });
const read = (...events) => readCalendar(ICAL, gcal(...events), NOW);
const [base] = read(vevent());

test('the feed addresses never change', () => {
  assert.deepEqual(FEEDS.map((f) => subscribeLinks(f).copy), ['https://startupventura.com/calendar/all.ics', 'https://startupventura.com/calendar/workshops.ics', 'https://startupventura.com/calendar/community.ics']);
});

test('a one-time Google event lands on the Ventura clock, winter and summer', () => {
  assert.deepEqual([base.start, base.end], ['2027-03-09T18:00', '2027-03-09T19:30']);
  const [july] = read(vevent({ DTSTART: '20270714T010000Z', DTEND: '20270714T020000Z' }));
  assert.equal(july.start, '2027-07-13T18:00');
  assert.equal(toWall(fromWall('2027-03-14T18:00')), '2027-03-14T18:00');
  const ics = feed([base]);
  assert.equal(line(ics, 'UID'), 'UID:abc123@google.com');
  assert.equal(line(ics, 'DTSTART'), 'DTSTART;TZID=America/Los_Angeles:20270309T180000');
  assert.equal(line(ics, 'DTEND'), 'DTEND;TZID=America/Los_Angeles:20270309T193000');
  assert.equal(line(ics, 'LOCATION'), 'LOCATION:1 Main St\\, Ventura');
});

test('an edit keeps the UID and raises the sequence', () => {
  const [moved] = reconcile(read(vevent({ DTSTART: '20270311T020000Z', DTEND: '20270311T030000Z', 'LAST-MODIFIED': '20270112T120000Z' })), [base], NOW);
  assert.equal(line(feed([moved]), 'UID'), line(feed([base]), 'UID'));
  assert.equal(anchorFor(moved), anchorFor(base));
  const seq = (e) => Number(line(feed([e]), 'SEQUENCE').slice(9));
  assert.ok(seq(moved) > seq(base));
  // Even when Google's own stamp did not move.
  const [renamed] = reconcile(read(vevent({ SUMMARY: 'New name' })), [base], NOW);
  assert.ok(seq(renamed) > seq(base));
});

test('an unchanged calendar gives a byte-identical feed the next night', () => {
  const src = [vevent(), series('FREQ=WEEKLY;UNTIL=20270407T065959Z')];
  const first = read(...src);
  const second = reconcile(readCalendar(ICAL, gcal(...src), NOW + 864e5), first, NOW + 864e5);
  assert.equal(feed(second, ALL, NOW + 864e5), feed(first));
});

test('an event deleted in Google is marked cancelled, then dropped 30 days after its date', () => {
  const [off] = reconcile([], [base], NOW);
  const ics = feed([off]);
  assert.equal(line(ics, 'STATUS'), 'STATUS:CANCELLED');
  assert.equal(line(ics, 'SUMMARY'), 'SUMMARY:Cancelled: Founder night');
  assert.equal(line(ics, 'UID'), line(feed([base]), 'UID'));
  assert.equal(reconcile([], [off], NOW + 5 * 864e5)[0].edited, off.edited); // stays as it was marked
  assert.equal(feedEvents([off], Date.parse('2027-04-07T00:00:00Z')).length, 1);
  assert.equal(feedEvents([off], Date.parse('2027-04-10T00:00:00Z')).length, 0);
  // Restored in Google: live again, with a higher version than the cancellation.
  const [back] = reconcile([base], [off], NOW + 864e5);
  assert.equal(back.status, 'confirmed');
  assert.ok(Date.parse(back.edited) > Date.parse(off.edited));
});

test('"Cancelled:" in the title works too, once', () => {
  const [off] = reconcile(read(vevent({ SUMMARY: 'CANCELED - Founder night', 'LAST-MODIFIED': '20270112T120000Z' })), [base], NOW);
  assert.equal(line(feed([off]), 'SUMMARY'), 'SUMMARY:Cancelled: Founder night');
  assert.equal(reconcile(read(vevent({ SUMMARY: 'Cancelled: secret' })), [{ ...base, id: 'other' }], NOW).some((e) => e.title === 'secret'), false);
});

test('past events: kept a year for people who had them, never added for the first time', () => {
  const late = Date.parse('2027-06-01T00:00:00Z');
  assert.equal(reconcile([base], [], late).length, 0);
  assert.equal(reconcile([base], [base], late).length, 1);
  assert.equal(reconcile([], [base], late)[0].status, 'confirmed'); // tidied away in Google afterwards
  assert.equal(feedEvents([base], Date.parse('2028-03-01T00:00:00Z')).length, 1);
  assert.equal(feedEvents([base], Date.parse('2028-04-01T00:00:00Z')).length, 0);
});

test('a weekly series: clock change, skipped, moved and cancelled dates', () => {
  const change = (at, o) => series(null, { [`RECURRENCE-ID${LA}`]: at, RRULE: null, ...o });
  const [e] = read(series('FREQ=WEEKLY;WKST=SU;UNTIL=20270407T065959Z;BYDAY=TU', { [`EXDATE${LA}`]: '20270323T083000' }),
    change('20270309T083000', { [`DTSTART${LA}`]: '20270310T100000', [`DTEND${LA}`]: '20270310T110000' }),
    change('20270302T083000', { STATUS: 'CANCELLED' }));
  assert.deepEqual(e.dates.map((d) => d[0]), ['2027-02-23T08:30', '2027-03-10T10:00', '2027-03-16T08:30', '2027-03-30T08:30', '2027-04-06T08:30']);
  assert.equal(e.last, '2027-04-06T09:30');
  assert.equal(repeatLabel(e), 'Every Tuesday until Apr 6');
  assert.equal(nextOccurrence(e, Date.parse('2027-03-17T12:00:00Z')).start, '2027-03-30T08:30');
  assert.equal(nextOccurrence(e, Date.parse('2027-04-08T12:00:00Z')), null);
  const ics = feed([e]);
  assert.equal(line(ics, 'EXDATE'), 'EXDATE;TZID=America/Los_Angeles:20270323T083000');
  assert.match(line(ics, 'RRULE'), /FREQ=WEEKLY.*UNTIL=20270407T065959Z/);
  assert.equal(line(ics, 'RECURRENCE-ID', 2), 'RECURRENCE-ID;TZID=America/Los_Angeles:20270309T083000');
  assert.equal(line(ics, 'DTSTART', 2), 'DTSTART;TZID=America/Los_Angeles:20270310T100000');
  assert.equal(line(ics, 'STATUS', 3), 'STATUS:CANCELLED');
  // Deleting the whole series cancels every date, and an endless one is let go after 60 days.
  assert.ok(!feed(reconcile([], [e], NOW)).includes('STATUS:CONFIRMED'));
  const seq = (x, n) => Number(line(x, 'SEQUENCE', n).slice(9));
  const gone = feed(reconcile([], [e], NOW));
  assert.ok([1, 2, 3].every((n) => seq(gone, n) > seq(ics, n))); // or apps would ignore it
  const [endless] = reconcile([], read(series('FREQ=WEEKLY')), NOW);
  assert.equal(feedEvents([endless], NOW + 50 * 864e5).length, 1);
  assert.equal(feedEvents([endless], NOW + 70 * 864e5).length, 0);
});

test('other ways to repeat, in words', () => {
  const words = (rule, o) => repeatLabel(read(series(rule, o))[0]);
  assert.equal(words('FREQ=MONTHLY;BYDAY=4TU'), 'The fourth Tuesday of each month');
  assert.equal(words('FREQ=MONTHLY;BYDAY=-1TU'), 'The last Tuesday of each month');
  assert.equal(words('FREQ=WEEKLY;INTERVAL=2'), 'Every other Tuesday');
  assert.equal(words('FREQ=WEEKLY;BYDAY=TU,TH;COUNT=4'), 'Every Tuesday and Thursday until Mar 4');
  assert.equal(words('FREQ=YEARLY'), 'Repeats');
});

test('all-day events end the day after, as calendars expect', () => {
  const [e] = read(vevent({ DTSTART: null, DTEND: null, 'DTSTART;VALUE=DATE': '20270610', 'DTEND;VALUE=DATE': '20270612' }));
  assert.deepEqual([e.start, e.end], ['2027-06-10', '2027-06-11']);
  assert.equal(line(feed([e]), 'DTEND'), 'DTEND;VALUE=DATE:20270612');
});

test('private events stay private', () => {
  assert.equal(read(vevent({ CLASS: 'PRIVATE', SUMMARY: 'Busy' })).length, 0);
});

test('links in the description: RSVP, video call, HTML', () => {
  assert.deepEqual(splitLink('Dinner and talks.\nRSVP: https://lu.ma/abc'), { link: 'https://lu.ma/abc', text: 'Dinner and talks.' });
  assert.equal(splitLink('Read https://example.com/a-long-page before you come to the session.').text, 'Read https://example.com/a-long-page before you come to the session.');
  const [html] = read(vevent({ DESCRIPTION: '<p>One &amp\\; two</p><br><a href="https://lu.ma/abc">https://lu.ma/abc</a>' }));
  assert.deepEqual([html.desc, html.link], ['One & two', 'https://lu.ma/abc']);
  const [call] = read(vevent({ LOCATION: null, DESCRIPTION: 'Online.\\nJoin: https://us02web.zoom.us/j/123' }));
  assert.deepEqual([call.location, call.link], ['https://us02web.zoom.us/j/123', '']);
  assert.match(line(feed([html]), 'DESCRIPTION'), /Details and RSVP: https:\/\/lu\.ma\/abc$/);
  assert.match(line(feed([base]), 'URL'), /^URL:https:\/\/startupventura\.com\/events#event-[0-9a-f]{8}$/);
});

test('an empty feed is still a whole calendar', () => {
  assert.match(feed([]), /^BEGIN:VCALENDAR\r\n[\s\S]*BEGIN:VTIMEZONE[\s\S]*END:VCALENDAR\r\n$/);
});

test('text is escaped, and lines fold at 75 octets without splitting a character', () => {
  const ics = calendarText(ALL, [{ ...base, title: 'Maps, search; and you', desc: 'Café ☕ and more, '.repeat(20) }]);
  assert.match(unfold(ics), /SUMMARY:Maps\\, search\\; and you\r\n/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75 && !l.includes('\ufffd')));
  assert.ok(!/[^\r]\n/.test(ics));
});

test('subscribe links subscribe, copies are single events', () => {
  const l = subscribeLinks(WORKSHOPS);
  assert.equal(l.apple, 'webcal://startupventura.com/calendar/workshops.ics');
  assert.equal(l.google, 'https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fstartupventura.com%2Fcalendar%2Fworkshops.ics');
  assert.equal(l.outlook, 'https://outlook.live.com/calendar/0/addfromweb?url=https%3A%2F%2Fstartupventura.com%2Fcalendar%2Fworkshops.ics&name=Startup%20Ventura%20workshops');
  assert.match(l.office, /^https:\/\/outlook\.office\.com\/calendar\/0\/addfromweb\?/);
  assert.equal(singleText(base).split('BEGIN:VEVENT').length, 2);
  assert.equal(new URL(googleCopyUrl(base, base)).searchParams.get('dates'), '20270309T180000/20270309T193000');
});

test('time labels read naturally', () => {
  assert.equal(timeLabel({ start: '2027-03-09T18:00', end: '2027-03-09T19:30' }), '6 to 7:30 PM');
  assert.equal(timeLabel({ start: '2027-03-09T11:00', end: '2027-03-09T13:00' }), '11 AM to 1 PM');
  assert.equal(timeLabel({ start: '2027-03-09', end: '2027-03-09' }), '');
});

// ---- Google, the Notion lineup and the fallbacks together
const lineupRow = { id: 'n1', kind: 'workshop', status: 'confirmed', title: 'Cybersecurity and Your Small Business', desc: 'Protect your accounts.', tag: 'Security', start: '', end: '', location: '', link: '', edited: '' };
const notionPage = (title, o = {}) => ({ id: 'n1', last_edited_time: '', properties: { 'Event Name': { title: [{ plain_text: title }] }, Audience: { select: { name: o.audience || 'Public' } }, 'Event Type': { select: { name: 'Workshop Series' } }, Date: { date: o.date || null }, Description: { rich_text: [{ plain_text: 'Protect your accounts.' }] }, 'Website Category': { select: { name: 'Security' } } } });
const load = async ({ google, live, notion, snapshot = [lineupRow] }) => {
  const real = [globalThis.fetch, console.warn, console.log]; console.warn = console.log = () => {};
  globalThis.fetch = async (url, o) => {
    const u = String(url);
    if (u.includes('notion.com')) assert.match(u, /\/query$/); // reads only
    const body = u.includes('notion.com') ? notion : u.includes('events.json') ? live : google;
    return body === undefined ? new Response('', { status: u.includes('events.json') ? 404 : 500 }) : new Response(typeof body === 'string' ? body : JSON.stringify(body));
  };
  try { return await loadEvents({ token: 't', snapshot, now: NOW }); } finally { [globalThis.fetch, console.warn, console.log] = real; }
};
test('workshops: by the word in the title, or by matching the lineup', async () => {
  const list = await load({ notion: { results: [notionPage('Cybersecurity and Your Small Business'), notionPage('Board retreat', { audience: 'Mentors' }), notionPage('Old', { date: { start: '2027-02-01' } })] },
    google: gcal(vevent({ SUMMARY: 'Cybersecurity & your small business', DESCRIPTION: null }), vevent({ UID: 'b', SUMMARY: 'Pricing workshop' }), vevent({ UID: 'c' })) });
  assert.deepEqual(list.map((e) => [e.kind, !!e.start]), [['workshop', true], ['workshop', true], ['community', true]]);
  assert.deepEqual([list[0].tag, list[0].desc], ['Security', 'Protect your accounts.']);
  const count = (f) => feed(list, f).split('BEGIN:VEVENT').length - 1;
  assert.deepEqual([count(ALL), count(WORKSHOPS), count(COMMUNITY)], [3, 2, 1]);
});
test('a lineup row without a date shows on the site and stays out of the feeds', async () => {
  const list = await load({ notion: { results: [notionPage('Cybersecurity and Your Small Business')] }, google: gcal() });
  assert.deepEqual(list.map((e) => e.title), [lineupRow.title]);
  assert.equal(feedEvents(list, NOW).length, 0);
});
test('when Google cannot be read, subscribers lose nothing and nothing is cancelled', async () => {
  for (const google of [undefined, '<html>Sign in</html>']) {
    const list = await load({ google, live: [base, lineupRow], notion: undefined });
    assert.deepEqual(list, [base, lineupRow]);
  }
  assert.deepEqual(await load({ google: undefined, live: undefined, notion: undefined }), [lineupRow]);
});
