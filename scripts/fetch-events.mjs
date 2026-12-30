// Builds the events list in preview/events-data.json, which gen.mjs renders on /events,
// /workshops and in the calendar feeds (preview/calendar.mjs).
//
// Dated events come from ONE place, the public Google calendar "Startup Ventura Community
// Events" (Luke's choice, 2026-12-30). Add, change or delete an event there and the site and
// every subscriber follow on the next build.
//   - Workshop or community event: a title with the word "workshop", or one that matches a
//     title in the workshop lineup below, goes in the workshops feed. The rest are community.
//   - Cancelling: delete the event in Google, or put "Cancelled:" in front of its title. Google
//     simply stops listing a deleted event, so this script compares with the list the live
//     site published last and marks the missing one as cancelled for a while.
//   - RSVP: a link in the event's description becomes its "Details and RSVP" button.
//   - Private events on that calendar are skipped, and so are past events nobody saw here.
//
// The workshop lineup, the rows that say "Date coming", still comes from the undated Public
// workshops in the Notion CRM "Events" database (Status Upcoming or Registration Open).
// Nothing here ever writes to Notion. A lineup row steps aside once Google has an event with
// the same title, and lends it its category tag and, if Google has none, its description.
//
// Design: fail-soft. This script NEVER breaks the build. When a source cannot be reached, its
// part of the list the live site published last is used, and then the committed snapshot. An
// old snapshot alone would silently drop events from every subscriber's calendar.
//
// Requires (Netlify env): NOTION_TOKEN, an internal integration secret with read access to the
// Events database, for the lineup only. Google needs no key because the calendar is public.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SITE_ORIGIN, TZ, addMs, finalEnd, fromWall, toWall } from '../preview/calendar.mjs';

export const GOOGLE_CALENDAR = 'c_2f38cf7ca0059dd1bb2d0bc1021e28e7f0a9a84abf5e4372a2f51d7668a94e9c@group.calendar.google.com'; // public
const GOOGLE_ICS = `https://calendar.google.com/calendar/ical/${encodeURIComponent(GOOGLE_CALENDAR)}/public/basic.ics`;
const NOTION_DB = '5ae3efc8789848eba86180096ffd78ef'; // CRM "Events" DB (not secret)
const LIVE_LIST = `${SITE_ORIGIN}/calendar/events.json`;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'preview', 'events-data.json');
const DEFAULT_MINUTES = 60; // a start time with no end time
const AHEAD_DAYS = 400; // how far ahead the dates of a repeating event are worked out
const DAY = 864e5;

const titleKey = (s) => s.toLowerCase().replace(/^(free\s+)?workshop\s*[:\-\u2013\u2014]\s*/, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();

// ---- Google Calendar -------------------------------------------------------
/** Google descriptions can hold HTML. */
const plainText = (s) => String(s || '').replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (m, href, label) => (label.replace(/<[^>]+>/g, '').trim() === href || /^https?:/i.test(label.trim()) ? href : `${label} ${href}`))
  .replace(/<br\s*\/?>|<\/(p|div|li|ul|ol|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;|\u00a0/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/** The first link in a description, and the text without the line that only carried it. */
export const splitLink = (desc) => {
  const link = desc.match(/https?:\/\/[^\s<>"]+/)?.[0].replace(/[.,;:!?)\]]+$/, '') || '';
  const text = link ? desc.split('\n').filter((l) => !(l.includes(link) && l.replaceAll(link, '').replace(/[^a-z]/gi, '').length <= 24)).join('\n').trim() : desc;
  return { link, text };
};
const MEETING = /^https?:\/\/([\w-]+\.)*(meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com)\//i;
const pad = (n) => String(n).padStart(2, '0');
/** An ical.js date property to Ventura wall clock. */
const wallOf = (t, tzid) => {
  const day = `${t.year}-${pad(t.month)}-${pad(t.day)}`;
  if (t.isDate) return day;
  const wall = `${day}T${pad(t.hour)}:${pad(t.minute)}`;
  if (t.zone?.tzid === 'UTC') return toWall(Date.parse(`${wall}:00Z`));
  return !tzid || tzid === TZ ? wall : toWall(fromWall(wall, tzid));
};
/** The events in a calendar file, in the shape described in calendar.mjs. Throws if it is not one. */
export function readCalendar(ICAL, ics, now = Date.now()) {
  const root = new ICAL.Component(ICAL.parse(ics));
  if (root.name !== 'vcalendar') throw new Error('not a calendar file');
  const wall = (v, name) => { const p = v.getFirstProperty(name); return p ? wallOf(p.getFirstValue(), p.getParameter('tzid')) : ''; };
  const span = (v) => {
    const start = wall(v, 'dtstart');
    const allDay = !start.includes('T');
    let end = wall(v, 'dtend');
    if (!end && v.hasProperty('duration')) end = addMs(start, v.getFirstPropertyValue('duration').toSeconds() * 1000);
    if (allDay) end = end > start ? addMs(end, -DAY) : start; // inclusive here, exclusive in iCalendar
    else if (!(end > start)) end = addMs(start, DEFAULT_MINUTES * 6e4);
    return { start, end };
  };
  const details = (v) => {
    const raw = String(v.getFirstPropertyValue('summary') || '').trim();
    const title = raw.replace(/^cancell?ed\s*[:\-\u2013\u2014]\s*/i, '');
    let { link, text } = splitLink(plainText(v.getFirstPropertyValue('description')));
    let location = String(v.getFirstPropertyValue('location') || '').trim();
    // A video call link is where the event is, not where to RSVP.
    const call = MEETING.test(link) ? link : '';
    if (call) link = '';
    location ||= call || String(v.getFirstPropertyValue('x-google-conference') || '');
    return {
      status: title !== raw || v.getFirstPropertyValue('status') === 'CANCELLED' ? 'cancelled' : 'confirmed',
      title, desc: text, location, link,
      edited: (v.getFirstPropertyValue('last-modified') || v.getFirstPropertyValue('dtstamp'))?.toJSDate().toISOString() || '',
    };
  };
  const all = root.getAllSubcomponents('vevent').filter((v) => v.hasProperty('dtstart') && v.hasProperty('uid') && !['PRIVATE', 'CONFIDENTIAL'].includes(v.getFirstPropertyValue('class')));
  const events = [];
  for (const v of all.filter((x) => !x.hasProperty('recurrence-id'))) {
    const id = String(v.getFirstPropertyValue('uid'));
    const e = { id, kind: 'community', tag: '', ...details(v), ...span(v) };
    if (!e.title) continue;
    const rule = v.getFirstPropertyValue('rrule');
    if (rule) {
      e.rrule = rule.toString();
      e.exdates = v.getAllProperties('exdate').flatMap((p) => p.getValues().map((t) => wallOf(t, p.getParameter('tzid'))));
      e.changes = all.filter((x) => x.hasProperty('recurrence-id') && String(x.getFirstPropertyValue('uid')) === id)
        .map((x) => ({ at: wall(x, 'recurrence-id'), ...span(x), ...details(x) }));
      Object.assign(e, seriesDates(ICAL, e, rule, now));
      if (!e.dates.length && !e.last) continue; // every date was removed
    }
    events.push(e);
  }
  return events;
}
/** Dates of a series that are not over yet, and the end of its last one ('' when endless). */
function seriesDates(ICAL, e, rule, now) {
  const length = Date.parse(`${e.end.slice(0, 16)}${e.end.includes('T') ? ':00Z' : 'T00:00:00Z'}`) - Date.parse(`${e.start.slice(0, 16)}${e.start.includes('T') ? ':00Z' : 'T00:00:00Z'}`);
  const time = (w) => ICAL.Time.fromData({ year: +w.slice(0, 4), month: +w.slice(5, 7), day: +w.slice(8, 10), hour: +w.slice(11, 13), minute: +w.slice(14, 16), second: 0, isDate: !w.includes('T') });
  const walk = rule.clone();
  if (walk.until) walk.until = time(e.start.includes('T') ? wallOf(walk.until.isDate ? time(`${wallOf(walk.until)}T23:59`) : walk.until) : wallOf(walk.until).slice(0, 10));
  const endless = !rule.until && !rule.count;
  const stop = now + AHEAD_DAYS * DAY;
  const dates = [];
  let last = '';
  const it = walk.iterator(time(e.start));
  for (let t = it.next(), n = 0; t && n < 20000; t = it.next(), n++) {
    const at = wallOf(t);
    const ms = fromWall(at);
    if (endless && ms > stop) break;
    if (e.exdates.includes(at)) continue;
    const change = e.changes.find((c) => c.at === at);
    if (change?.status === 'cancelled') continue;
    const [start, end] = change ? [change.start, change.end] : [at, addMs(at, length)];
    if (end > last) last = end;
    if (ms <= stop && fromWall(end) + DAY > now) dates.push([start, end]);
  }
  return { dates: dates.sort((a, b) => a[0].localeCompare(b[0])), last: endless ? '' : last };
}

// ---- The workshop lineup, from Notion --------------------------------------
async function notionLineup(token) {
  const rows = [];
  let cursor;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${NOTION_DB}/query`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filter: { or: ['Upcoming', 'Registration Open'].map((name) => ({ property: 'Status', select: { equals: name } })) },
        page_size: 100, ...(cursor ? { start_cursor: cursor } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Notion API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    rows.push(...(data.results || []));
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  const plain = (list) => (list || []).map((t) => t.plain_text).join('').trim();
  // Only Public rows reach the website.
  const open = rows.filter((p) => !p.properties?.Audience || p.properties.Audience.select?.name === 'Public');
  for (const p of open.filter((x) => x.properties?.Date?.date)) console.log(`events: "${plain(p.properties['Event Name']?.title)}" has a date in Notion; dates come from Google Calendar, so that row is not shown.`);
  const lineup = open.filter((p) => !p.properties?.Date?.date).map((p) => ({
    id: p.id, kind: p.properties?.['Event Type']?.select?.name === 'Workshop Series' ? 'workshop' : 'community', status: 'confirmed',
    title: plain(p.properties?.['Event Name']?.title), desc: plain(p.properties?.Description?.rich_text), tag: p.properties?.['Website Category']?.select?.name || '',
    start: '', end: '', location: '', link: '', edited: p.last_edited_time || '',
  })).filter((e) => e.title);
  if (!rows.length) throw new Error('query returned no rows');
  return lineup;
}

// ---- Putting the list together ---------------------------------------------
/** The list the live site published last; null before launch or when it cannot be read. */
async function lastPublished() {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(LIVE_LIST, { signal: AbortSignal.timeout(10000) });
      if (res.status === 404) return null;
      const list = res.ok && await res.json();
      if (Array.isArray(list) && list.every((e) => e && e.id && e.title && 'start' in e)) return list;
    } catch { /* try again */ }
  }
  console.warn('events: the live list could not be read; a deleted event may not show as cancelled this time.');
  return null;
}
const essence = ({ edited, dates, changes = [], ...e }) => JSON.stringify([Object.entries(e).sort(), changes.map(({ edited: _, ...c }) => Object.entries(c).sort())]);
/** Google's events, compared with what the public saw last. */
export function reconcile(google, before, now = Date.now()) {
  const seen = new Map((before || []).filter((e) => e.start).map((e) => [e.id, e]));
  const list = google.filter((e) => finalEnd(e) > now || seen.has(e.id)) // past events nobody saw stay out
    .filter((e) => e.status !== 'cancelled' || !before || seen.has(e.id)) // so does one cancelled before anyone saw it
    .map((e) => {
      const old = seen.get(e.id);
      if (!old || !(Date.parse(e.edited) <= Date.parse(old.edited))) return e;
      // Never let the version number stand still or go back when something did change.
      return { ...e, edited: essence(e) === essence(old) ? old.edited : new Date(now).toISOString() };
    });
  for (const old of seen.values()) {
    if (google.some((e) => e.id === old.id)) continue;
    // Deleted in Google: mark it cancelled if it was still to come, keep it as it was if it is past.
    list.push(old.status === 'cancelled' || finalEnd(old) <= now ? old : { ...old, status: 'cancelled', edited: new Date(now).toISOString() });
  }
  return list;
}
/** Workshop or community, plus the tag and description a lineup row lends to its dated event. */
export function sortByKind(dated, lineup) {
  const rows = new Map(lineup.map((l) => [titleKey(l.title), l]));
  return dated.map((e) => {
    const row = rows.get(titleKey(e.title));
    return { ...e, kind: row ? row.kind : /\bworkshops?\b/i.test(e.title) ? 'workshop' : e.kind, tag: row?.tag || e.tag, desc: e.desc || row?.desc || '' };
  });
}
/** Lineup rows that have no event in Google yet. */
export const stillUndated = (events, lineup) => {
  const taken = new Set(events.map((e) => titleKey(e.title)));
  return lineup.filter((l) => !taken.has(titleKey(l.title)));
};

/** The whole list for this build. */
export async function loadEvents({ token, snapshot = [], now = Date.now() }) {
  const live = await lastPublished();
  const fallback = live || snapshot;
  let dated; let lineup;
  try {
    const res = await fetch(GOOGLE_ICS, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`Google Calendar answered ${res.status}`);
    const ICAL = (await import('ical.js')).default;
    dated = readCalendar(ICAL, await res.text(), now);
    console.log(`events: read ${dated.length} events from Google Calendar.`);
  } catch (err) {
    console.warn(`events: Google Calendar could not be read (${err.message}); using ${live ? 'what the live site shows' : 'the committed snapshot'}.`);
  }
  try {
    if (!token) throw new Error('NOTION_TOKEN not set');
    lineup = await notionLineup(token);
    console.log(`events: read ${lineup.length} lineup rows from Notion.`);
  } catch (err) {
    console.warn(`events: the workshop lineup could not be read (${err.message}); using ${live ? 'what the live site shows' : 'the committed snapshot'}.`);
    lineup = fallback.filter((e) => !e.start);
  }
  const events = dated ? reconcile(sortByKind(dated, lineup), live, now) : fallback.filter((e) => e.start);
  return [...events, ...stillUndated(events, lineup)];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const snapshot = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    const now = process.env.EVENTS_NOW ? Date.parse(process.env.EVENTS_NOW) : Date.now();
    const list = await loadEvents({ token: process.env.NOTION_TOKEN, snapshot, now });
    // TEMPORARY, remove before merging: made-up events so the pull request preview has dates to try.
    if (process.env.CONTEXT === 'deploy-preview') list.push(...sortByKind(readCalendar((await import('ical.js')).default, fs.readFileSync(path.join(path.dirname(OUT), 'events-sample.ics'), 'utf8'), now), []));
    fs.writeFileSync(OUT, JSON.stringify(list, null, 2) + '\n');
    console.log(`events: ${list.filter((e) => e.start).length} dated, ${list.filter((e) => !e.start).length} waiting for a date.`);
  } catch (err) {
    console.warn(`events: ${err.message}. Using the committed snapshot.`);
  }
}
