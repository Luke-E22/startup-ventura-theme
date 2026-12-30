// Calendar feeds and event dates. One list of events (preview/events-data.json, written
// by scripts/fetch-events.mjs from the Notion CRM "Events" database) drives the events
// page, the workshops page and the three feeds people subscribe to.
//
// PERMANENT, never change after launch: the paths in FEEDS, the address they are served
// from (https://startupventura.com) and uidFor(). Calendar apps keep asking for the exact
// address they were given. If the site ever moves, the old address must keep serving these
// files or redirect to them. A changed UID shows up as a second copy of the same event.
//
// Event shape. start, end and until are wall-clock times in Ventura (America/Los_Angeles)
// with no offset, so a 6 PM event stays at 6 PM on both sides of a clock change:
//   { id, num, kind: 'workshop'|'community', status: 'confirmed'|'cancelled'|'completed',
//     title, desc, tag, start: '2027-02-09T18:00' | '2027-02-09' | '', end, location, link,
//     repeat: '' | 'weekly' | 'biweekly' | 'monthly-weekday' | 'monthly-date',
//     until: '2027-05-04' | '', skip: ['2027-03-09'], edited: ISO instant }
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
const KEEP_CANCELLED_ENDLESS_DAYS = 60; // a series with no end date: counted from the last edit
const DEFAULT_MINUTES = 60; // a start time with no end time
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
/** A Notion date string (date only, with an offset, or a bare time plus time_zone) to Ventura wall clock. */
export const notionToWall = (s, tz) => {
  if (!s) return '';
  if (!s.includes('T')) return s.slice(0, 10);
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/.test(s);
  return toWall(hasOffset ? Date.parse(s) : fromWall(s.slice(0, 16), tz || TZ));
};
const isAllDay = (e) => !e.start.includes('T');
const addMs = (wall, ms) => { const iso = new Date(asUtc(wall) + ms).toISOString(); return wall.length === 10 ? iso.slice(0, 10) : iso.slice(0, 16); };
/** End as wall clock. All-day ends are inclusive, the way Notion stores them. */
const endOf = (e) => (e.end && e.end.length === e.start.length && e.end >= e.start && !(e.end === e.start && !isAllDay(e)) ? e.end : isAllDay(e) ? e.start : addMs(e.start, DEFAULT_MINUTES * 6e4));
const instantOfEnd = (e, end) => (isAllDay(e) ? fromWall(addMs(end, DAY)) : fromWall(end));

// ---- Repeating events ------------------------------------------------------
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const nthOf = (day) => (day > 28 ? -1 : Math.ceil(day / 7)); // a 5th weekday means "the last one"
/** Dates (YYYY-MM-DD) of a series, first to last. Matches the RRULE written into the feeds. */
function* seriesDates(e) {
  const first = e.start.slice(0, 10);
  if (!e.repeat) { yield first; return; }
  const last = e.until || '9999-12-31';
  if (e.repeat === 'weekly' || e.repeat === 'biweekly') {
    const step = (e.repeat === 'weekly' ? 7 : 14) * DAY;
    for (let d = first; d <= last; d = addMs(d, step)) yield d;
    return;
  }
  const [y, m, day] = first.split('-').map(Number);
  const weekday = new Date(`${first}T00:00Z`).getUTCDay();
  const nth = nthOf(day);
  for (let i = 0; ; i++) {
    const month = new Date(Date.UTC(y, m - 1 + i, 1));
    const days = new Date(Date.UTC(y, m + i, 0)).getUTCDate();
    let date = day;
    if (e.repeat === 'monthly-weekday') {
      if (nth > 0) date = 1 + ((weekday - month.getUTCDay() + 7) % 7) + (nth - 1) * 7;
      else date = days - ((new Date(Date.UTC(y, m - 1 + i, days)).getUTCDay() - weekday + 7) % 7);
    }
    if (month.toISOString().slice(0, 10) > last) return;
    if (date > days) continue;
    month.setUTCDate(date);
    const iso = month.toISOString().slice(0, 10);
    if (iso > last) return;
    yield iso;
  }
}
/** The first date of an event that has not ended yet: { start, end } in wall clock, or null. */
export const nextOccurrence = (e, now = Date.now()) => {
  if (!e.start) return null;
  const length = asUtc(endOf(e)) - asUtc(e.start);
  let guard = 0;
  for (const date of seriesDates(e)) {
    if (guard++ > 5000) return null;
    if (e.repeat && e.skip?.includes(date)) continue;
    const start = date + e.start.slice(10);
    const end = addMs(start, length);
    if (instantOfEnd(e, end) > now) return { start, end };
  }
  return null;
};
/** When the whole event or series is over (ms), or Infinity for a series with no end date. */
const finalEnd = (e) => {
  if (e.repeat && !e.until) return Infinity;
  const length = asUtc(endOf(e)) - asUtc(e.start);
  let last = e.start.slice(0, 10);
  for (const date of seriesDates(e)) last = date;
  return instantOfEnd(e, addMs(last + e.start.slice(10), length));
};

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
const ORDINAL = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', '-1': 'last' };
/** 'Every Tuesday until May 4', or '' for a one-time event. */
export const repeatLabel = (e) => {
  if (!e.repeat || !e.start) return '';
  const day = fmt(e.start, { weekday: 'long' });
  const date = Number(e.start.slice(8, 10));
  const base = { weekly: `Every ${day}`, biweekly: `Every other ${day}`, 'monthly-weekday': `The ${ORDINAL[nthOf(date)]} ${day} of each month`, 'monthly-date': `Monthly, on day ${date}` }[e.repeat];
  return e.until ? `${base} until ${fmt(e.until, { month: 'short', day: 'numeric' })}` : base;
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
/** Permanent: built from the Notion page id, which never changes when a row is edited. */
export const uidFor = (e) => `${e.id.replace(/-/g, '')}@startupventura.com`;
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
/** The RRULE value of a repeating event, or ''. */
export const rruleFor = (e) => {
  if (!e.repeat) return '';
  const first = e.start.slice(0, 10);
  const byday = `${nthOf(Number(first.slice(8)))}${WEEKDAYS[new Date(`${first}T00:00Z`).getUTCDay()]}`;
  const rule = { weekly: 'FREQ=WEEKLY', biweekly: 'FREQ=WEEKLY;INTERVAL=2', 'monthly-weekday': `FREQ=MONTHLY;BYDAY=${byday}`, 'monthly-date': 'FREQ=MONTHLY' }[e.repeat];
  if (!e.until) return rule;
  return `${rule};UNTIL=${isAllDay(e) ? dateValue(e.until) : stampUtc(fromWall(`${e.until}T23:59`))}`;
};
export const eventUrl = (e) => e.link || `${SITE_ORIGIN}/events${e.num ? `#event-${e.num}` : ''}`;
export const eventDetails = (e) => [
  e.status === 'cancelled' ? 'This event has been cancelled.' : '', e.desc,
  /^https?:\/\//i.test(e.location) ? `Join online: ${e.location}` : '',
  `Details and RSVP: ${eventUrl(e)}`,
].filter(Boolean).join('\n\n');

const SEQUENCE_ZERO = Date.UTC(2026, 0, 1);
const vevent = (e) => {
  const allDay = isAllDay(e);
  const end = endOf(e);
  const edited = Date.parse(e.edited) || SEQUENCE_ZERO;
  const zone = `;TZID=${TZ}:`;
  const skipped = e.repeat ? (e.skip || []).map((d) => (allDay ? dateValue(d) : timeValue(d + e.start.slice(10)))) : [];
  const cancelled = e.status === 'cancelled';
  return ['BEGIN:VEVENT',
    `UID:${uidFor(e)}`,
    `DTSTAMP:${stampUtc(edited)}`,
    `LAST-MODIFIED:${stampUtc(edited)}`,
    // Grows with every edit of the row, which is how calendar apps tell a newer version.
    `SEQUENCE:${Math.max(0, Math.floor((edited - SEQUENCE_ZERO) / 6e4))}`,
    allDay ? `DTSTART;VALUE=DATE:${dateValue(e.start)}` : `DTSTART${zone}${timeValue(e.start)}`,
    allDay ? `DTEND;VALUE=DATE:${dateValue(addMs(end, DAY))}` : `DTEND${zone}${timeValue(end)}`,
    e.repeat ? `RRULE:${rruleFor(e)}` : '',
    skipped.length ? `EXDATE${allDay ? ';VALUE=DATE:' : zone}${skipped.join(',')}` : '',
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

// ---- Notion rows -----------------------------------------------------------
const REPEATS = { 'every week': 'weekly', 'every 2 weeks': 'biweekly', 'monthly, same weekday': 'monthly-weekday', 'monthly, same date': 'monthly-date' };
const STATUSES = { Upcoming: 'confirmed', 'Registration Open': 'confirmed', Completed: 'completed', Cancelled: 'cancelled' };
export const NOTION_STATUSES = Object.keys(STATUSES);
const plain = (list) => (list || []).map((t) => t.plain_text).join('').trim();
/** 'YYYY-MM-DD' or 'M/D/YYYY' dates typed in a text field. */
export const parseDates = (s) => [...String(s || '').matchAll(/(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})\/(\d{1,2})\/(\d{4})/g)]
  .map((m) => (m[1] ? [m[1], m[2], m[3]] : [m[6], m[4], m[5]])).map(([y, mo, d]) => `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`);
/** One Notion page to one event, or null when it must not be public. */
export const fromNotion = (page) => {
  const p = page.properties || {};
  // Only Public events reach the website. Before the Audience property exists every row counts as Public.
  if (p.Audience && p.Audience.select?.name !== 'Public') return null;
  const status = STATUSES[p.Status?.select?.name];
  const title = plain(p['Event Name']?.title);
  if (!status || !title) return null;
  const date = p.Date?.date;
  const start = notionToWall(date?.start, date?.time_zone);
  if (!start && status !== 'confirmed') return null;
  const link = p.Link?.url || '';
  return {
    id: page.id,
    num: p['Event ID']?.unique_id?.number || 0,
    kind: p['Event Type']?.select?.name === 'Workshop Series' ? 'workshop' : 'community',
    status, title, desc: plain(p.Description?.rich_text), tag: p['Website Category']?.select?.name || '',
    start, end: notionToWall(date?.end, date?.time_zone),
    location: plain(p.Location?.rich_text), link: /^https?:\/\/\S+$/i.test(link) ? link : '',
    repeat: (start && REPEATS[(p.Repeats?.select?.name || '').toLowerCase()]) || '',
    until: notionToWall(p['Repeat Until']?.date?.start).slice(0, 10),
    skip: parseDates(plain(p['Skip Dates']?.rich_text)),
    edited: page.last_edited_time || page.created_time || '',
  };
};
