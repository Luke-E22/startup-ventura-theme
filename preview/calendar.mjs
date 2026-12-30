// Calendar feeds and event dates. One list of events (preview/events-data.json, written by
// scripts/fetch-events.mjs from the public Google calendar "Startup Ventura Community
// Events") drives the events page, the workshops page and the feeds people subscribe to.
//
// PERMANENT, never change after launch: the paths in FEEDS, the address they are served
// from (https://startupventura.com) and the UIDs. Calendar apps keep asking for the exact
// address they were given. If the site ever moves, the old address must keep serving these
// files or redirect to them. A changed UID shows up as a second copy of the same event.
//
// Event shape. Every time is a wall-clock time in Ventura (America/Los_Angeles) with no
// offset, so a 6 PM event stays at 6 PM on both sides of a clock change:
//   { id: Google's UID, kind: 'workshop'|'community', status: 'confirmed'|'cancelled',
//     title, desc, tag, start: '2027-02-09T18:00' | '2027-02-09' (all day), end, location, link,
//     edited: ISO instant,
//     // repeating events only:
//     rrule: 'FREQ=WEEKLY;BYDAY=TU', exdates: ['2027-03-09T18:00'],
//     changes: [{ at, start, end, title, desc, location, status }], // single dates that differ
//     dates: [[start, end]], // what the site shows, about 13 months ahead
//     last: end of the final date, or '' when the series has no end }
import { createHash } from 'node:crypto';

export const TZ = 'America/Los_Angeles';
export const SITE_ORIGIN = 'https://startupventura.com';

export const FEEDS = [
  { key: 'all', path: '/calendar/all.ics', name: 'Startup Ventura events', label: 'All events', note: 'Workshops and community events', match: () => true },
  { key: 'workshops', path: '/calendar/workshops.ics', name: 'Startup Ventura workshops', label: 'Workshops only', note: 'The free workshop series', match: (e) => e.kind === 'workshop' },
  { key: 'community', path: '/calendar/community.ics', name: 'Startup Ventura community events', label: 'Community events only', note: 'Demo Day, Lunch & Learns and other gatherings', match: (e) => e.kind === 'community' },
];

// How long rows stay in the feeds after they end. Dropping a row removes it from
// subscribers' calendars, so past events keep their place for a year, and a cancelled
// event stays marked as cancelled until 30 days after it would have ended.
const KEEP_PAST_DAYS = 365;
const KEEP_CANCELLED_DAYS = 30;
const KEEP_CANCELLED_ENDLESS_DAYS = 60; // a series with no end date: counted from the cancellation
const DAY = 864e5;

// ---- Time zone -------------------------------------------------------------
const wallParts = (ms, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
/** Instant (ms) to wall clock, '2027-02-09T18:00'. */
export const toWall = (ms, tz = TZ) => { const p = wallParts(ms, tz); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
const asUtc = (wall) => Date.parse(`${wall.length === 10 ? `${wall}T00:00` : wall}:00Z`);
/** Wall clock to instant (ms), honoring daylight saving on that date. */
export const fromWall = (wall, tz = TZ) => {
  const target = asUtc(wall);
  let ms = target;
  for (let i = 0; i < 2; i++) ms += target - asUtc(toWall(ms, tz));
  return ms;
};
const isAllDay = (e) => !e.start.includes('T');
export const addMs = (wall, ms) => { const iso = new Date(asUtc(wall) + ms).toISOString(); return wall.length === 10 ? iso.slice(0, 10) : iso.slice(0, 16); };
/** When a date is over (ms). All-day ends are inclusive: the last day itself. */
export const instantOfEnd = (end) => fromWall(end.includes('T') ? end : addMs(end, DAY));

/** The first date of an event that has not ended yet: { start, end } in wall clock, or null. */
export const nextOccurrence = (e, now = Date.now()) => {
  if (!e.start) return null;
  const hit = (e.rrule ? e.dates || [] : [[e.start, e.end]]).find(([, end]) => instantOfEnd(end) > now);
  return hit ? { start: hit[0], end: hit[1] } : null;
};
/** When the whole event or series is over (ms), or Infinity for a series with no end date. */
export const finalEnd = (e) => (e.rrule ? (e.last ? instantOfEnd(e.last) : Infinity) : instantOfEnd(e.end));

// ---- Words for the site ----------------------------------------------------
const fmt = (wall, opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...opts }).format(new Date(asUtc(wall))).replace(/\s/g, ' ');
const clock = (wall) => fmt(wall, { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
/** '6 to 7:30 PM', '11 AM to 1 PM', or '' for an all-day event. */
export const timeLabel = ({ start, end }) => {
  if (!start.includes('T')) return '';
  const [a, b] = [clock(start), clock(end)];
  const range = a.slice(-2) === b.slice(-2) && start.slice(0, 10) === end.slice(0, 10) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`;
  return start.slice(0, 10) === end.slice(0, 10) ? range : `${a} to ${fmt(end, { month: 'short', day: 'numeric' })}, ${b}`;
};
const ORDINAL = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', '-1': 'last' };
const DAY_NAMES = { SU: 'Sunday', MO: 'Monday', TU: 'Tuesday', WE: 'Wednesday', TH: 'Thursday', FR: 'Friday', SA: 'Saturday' };
/** 'Every Tuesday until May 4', or '' for a one-time event. */
export const repeatLabel = (e) => {
  if (!e.rrule || !e.start) return '';
  const rule = Object.fromEntries(e.rrule.split(';').map((p) => p.split('=')));
  const every = Number(rule.INTERVAL || 1);
  const byday = (rule.BYDAY || '').split(',').filter(Boolean);
  const names = byday.map((d) => DAY_NAMES[d.slice(-2)]);
  let base = 'Repeats';
  if (rule.FREQ === 'DAILY' && every === 1) base = 'Every day';
  if (rule.FREQ === 'WEEKLY') {
    const days = names.length ? names : [fmt(e.start, { weekday: 'long' })];
    const list = days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : days[0];
    base = every === 1 ? `Every ${list}` : every === 2 ? `Every other ${list}` : `Every ${every} weeks on ${list}`;
  }
  if (rule.FREQ === 'MONTHLY' && every === 1) {
    const nth = byday.length === 1 && ORDINAL[byday[0].slice(0, -2)];
    base = nth ? `The ${nth} ${names[0]} of each month` : byday.length ? 'Every month' : `Monthly, on day ${Number(rule.BYMONTHDAY || e.start.slice(8, 10))}`;
  }
  return e.last ? `${base} until ${fmt(e.last, { month: 'short', day: 'numeric' })}` : base;
};

// ---- What goes in the feeds ------------------------------------------------
/** Rows the feeds carry right now: dated, and not past their keep window. */
export const feedEvents = (events, now = Date.now()) => events.filter((e) => {
  if (!e.start || !e.id) return false;
  const over = finalEnd(e);
  if (e.status !== 'cancelled') return over + KEEP_PAST_DAYS * DAY > now;
  if (over === Infinity) return Date.parse(e.edited) + KEEP_CANCELLED_ENDLESS_DAYS * DAY > now;
  return over + KEEP_CANCELLED_DAYS * DAY > now;
}).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));

// ---- iCalendar text (RFC 5545) ---------------------------------------------
const text = (s) => String(s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
  .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
/** Lines fold at 75 octets, never inside a character. */
const fold = (line) => {
  let out = ''; let size = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (size + n > 75) { out += '\r\n '; size = 1; }
    out += ch; size += n;
  }
  return out;
};
const stampUtc = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const dateValue = (wall) => wall.replace(/-/g, '');
const timeValue = (wall) => `${wall.replace(/[-:]/g, '')}00`;
/** Short, permanent anchor of an event on /events, made from its UID. */
export const anchorFor = (e) => `event-${createHash('sha1').update(e.id).digest('hex').slice(0, 8)}`;
export const eventUrl = (e) => e.link || `${SITE_ORIGIN}/events#${anchorFor(e)}`;
export const eventDetails = (e) => [
  e.status === 'cancelled' ? 'This event has been cancelled.' : '', e.desc,
  /^https?:\/\//i.test(e.location) ? `Join online: ${e.location}` : '',
  `Details and RSVP: ${eventUrl(e)}`,
].filter(Boolean).join('\n\n');

const SEQUENCE_ZERO = Date.UTC(2026, 0, 1);
const zoned = (name, walls) => (walls[0].includes('T') ? `${name};TZID=${TZ}:${walls.map(timeValue).join(',')}` : `${name};VALUE=DATE:${walls.map(dateValue).join(',')}`);
// recurrence: the RRULE and EXDATE lines of a series, or the RECURRENCE-ID of one changed date.
const block = (e, recurrence) => {
  const edited = Date.parse(e.edited) || SEQUENCE_ZERO;
  const cancelled = e.status === 'cancelled';
  return ['BEGIN:VEVENT',
    `UID:${e.id}`,
    `DTSTAMP:${stampUtc(edited)}`,
    `LAST-MODIFIED:${stampUtc(edited)}`,
    // Grows with every edit of the event, which is how calendar apps tell a newer version.
    `SEQUENCE:${Math.max(0, Math.floor((edited - SEQUENCE_ZERO) / 6e4))}`,
    zoned('DTSTART', [e.start]),
    zoned('DTEND', [isAllDay(e) ? addMs(e.end, DAY) : e.end]),
    ...recurrence,
    // The word is in the title too, because some apps ignore STATUS.
    `SUMMARY:${text(`${cancelled ? 'Cancelled: ' : ''}${e.title}`)}`,
    `DESCRIPTION:${text(eventDetails(e))}`,
    e.location ? `LOCATION:${text(e.location)}` : '',
    `URL:${eventUrl(e)}`,
    `CATEGORIES:${e.kind === 'workshop' ? 'Workshop' : 'Community event'}`,
    `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    'TRANSP:TRANSPARENT', // subscribing to our events should not mark anyone as busy
    'END:VEVENT'].filter(Boolean);
};
const vevent = (e) => [
  ...block(e, e.rrule ? [`RRULE:${e.rrule}`, e.exdates?.length ? zoned('EXDATE', e.exdates) : ''] : []),
  // A single date of a series that was moved, renamed or called off. A cancelled series covers them all.
  ...(e.rrule && e.changes || []).flatMap((c) => block({ ...e, ...c, status: e.status === 'cancelled' ? 'cancelled' : c.status, edited: c.edited > e.edited ? c.edited : e.edited }, [zoned('RECURRENCE-ID', [c.at])])),
];
// Current U.S. rules (since 2007): second Sunday in March, first Sunday in November.
const VTIMEZONE = ['BEGIN:VTIMEZONE', `TZID:${TZ}`,
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0800', 'TZOFFSETTO:-0700', 'TZNAME:PDT', 'DTSTART:20070311T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:-0700', 'TZOFFSETTO:-0800', 'TZNAME:PST', 'DTSTART:20071104T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD',
  'END:VTIMEZONE'];
const wrap = (head, events) => `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Startup Ventura//Events//EN', 'CALSCALE:GREGORIAN', ...head, ...VTIMEZONE, ...events.flatMap(vevent), 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
/** A whole subscription feed. The time zone block keeps it valid when no event has a date yet. */
export const calendarText = (feed, events) => wrap([
  `NAME:${text(feed.name)}`, `X-WR-CALNAME:${text(feed.name)}`,
  `X-WR-CALDESC:${text(`${feed.note} from Startup Ventura, a nonprofit startup accelerator in Ventura County. ${SITE_ORIGIN}/events`)}`,
  `X-WR-TIMEZONE:${TZ}`, `URL:${SITE_ORIGIN}/events`,
  // How often we suggest apps check again. Google ignores this and picks its own pace.
  'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
], events.filter(feed.match));
/** One event as a file to download: a one-time copy, which never updates. */
export const singleText = (e) => wrap([], [e]);
/** Google's "add this one event" link: also a one-time copy. */
export const googleCopyUrl = (e, at) => {
  const { start, end } = at;
  const dates = isAllDay(e) ? `${dateValue(start)}/${dateValue(addMs(end, DAY))}` : `${timeValue(start)}/${timeValue(end)}`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, ctz: TZ, details: eventDetails(e), ...(e.location ? { location: e.location } : {}) })}`;
};

// ---- Subscribe links -------------------------------------------------------
/** Links that subscribe (not copy) for one feed. origin differs only on preview builds. */
export const subscribeLinks = (feed, origin = SITE_ORIGIN) => {
  const https = `${origin}${feed.path}`;
  const webcal = https.replace(/^https?:/, 'webcal:');
  const q = encodeURIComponent;
  // Outlook's link is not documented by Microsoft; if it ever fails, "Copy link" still works.
  const outlook = (host) => `https://${host}/calendar/0/addfromweb?url=${q(https)}&name=${q(feed.name)}`;
  return { copy: https, apple: webcal, google: `https://calendar.google.com/calendar/render?cid=${q(webcal)}`, outlook: outlook('outlook.live.com'), office: outlook('outlook.office.com') };
};
