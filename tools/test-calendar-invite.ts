/* The .ics a person gets when they add their session to their own calendar
   (src/data/calendarInvite.ts).

   RFC 5545 is strict about three things that are easy to get wrong and hard
   to notice: CRLF endings, folding at 75 OCTETS, and escaped TEXT. A file
   that breaks any of them is accepted by some calendars and silently
   rejected by others, so each one is asserted here rather than eyeballed.

   The fourth assertion is a product rule, not a format one: the therapist's
   name must NOT be in the SUMMARY. That line shows in the calendar grid and
   on a lock screen, and on a work account it syncs to the employer.

   Run: npx esbuild tools/test-calendar-invite.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/ci.cjs \
        && node <tmp>/ci.cjs                                              */

import { buildIcs, icsFilename, type CalendarEvent } from '../src/data/calendarInvite'

let pass = 0
let fail = 0
function ok(cond: unknown, label: string): void {
  if (cond) { pass++; console.log(`ok  : ${label}`) } else { fail++; console.log(`FAIL: ${label}`) }
}

/* 2026-12-03 14:00 UTC, a 50-minute session. */
const AT = Date.UTC(2026, 11, 3, 14, 0, 0)
const NOW = Date.UTC(2026, 10, 30, 9, 30, 0)

const EVENT: CalendarEvent = {
  uid: 'appt-7f3a',
  startsAtMs: AT,
  durationMin: 50,
  title: 'Seduta goodloop',
  description: 'Dott.ssa Nicolò Varetti · Psicologa\nApri goodloop per entrare.',
  url: 'https://goodloop.com.br/',
  reminderMin: 15,
}

const ics = buildIcs(EVENT, NOW)
const lines = ics.split('\r\n')

/* ---- the envelope ---- */
ok(lines[0] === 'BEGIN:VCALENDAR', 'opens with BEGIN:VCALENDAR')
ok(ics.includes('\r\nVERSION:2.0\r\n'), 'declares VERSION:2.0')
ok(ics.trimEnd().endsWith('END:VCALENDAR'), 'closes with END:VCALENDAR')
ok(ics.endsWith('\r\n'), 'the last line has its terminator')

/* ---- CRLF, and only CRLF ---- */
ok(!/[^\r]\n/.test(ics), 'every newline is a CRLF (no bare LF)')
ok(!/\r[^\n]/.test(ics), 'no bare CR')

/* ---- the times ---- */
ok(ics.includes('DTSTART:20261203T140000Z'), 'DTSTART is the slot, in UTC basic form')
ok(ics.includes('DTEND:20261203T145000Z'), 'DTEND is DTSTART + the duration')
ok(ics.includes('DTSTAMP:20261130T093000Z'), 'DTSTAMP is when the file was built')
ok(!/DTSTART;TZID/.test(ics), 'no TZID: UTC needs no VTIMEZONE and cannot be misread')

/* ---- the identity of the event ---- */
ok(ics.includes('UID:appt-7f3a'), 'UID is the appointment id, so re-adding REPLACES')
const seq = /\r\nSEQUENCE:(\d+)\r\n/.exec(ics)
ok(!!seq && Number(seq[1]) === Math.floor(AT / 1000), 'SEQUENCE grows with the start time, so a reschedule wins')

/* ---- what it says, and what it does not ---- */
const summary = lines.find((l) => l.startsWith('SUMMARY:')) ?? ''
ok(summary === 'SUMMARY:Seduta goodloop', `SUMMARY is the discreet title (${summary})`)
ok(!/SUMMARY:[^\r\n]*Varetti/.test(ics), 'the therapist is NOT named in the SUMMARY')
ok(ics.includes('Varetti'), 'the therapist IS named, in the description')
ok(/DESCRIPTION:[^\r\n]*\\n/.test(ics), 'the newline inside the description is escaped, not real')

/* ---- the alarm ---- */
ok(ics.includes('BEGIN:VALARM') && ics.includes('TRIGGER:-PT15M'), 'a reminder 15 minutes before — the join window')

/* ---- escaping (RFC 5545 §3.3.11) ---- */
const tricky = buildIcs({
  ...EVENT,
  title: 'a, b; c\\d',
  description: 'one\ntwo',
}, NOW)
ok(tricky.includes('SUMMARY:a\\, b\\; c\\\\d'), 'comma, semicolon and backslash are escaped in order')
ok(tricky.includes('DESCRIPTION:one\\ntwo'), 'a newline becomes \\n')

/* ---- folding at 75 OCTETS, not 75 characters ----

   The accented name is the point: 70 accented letters are 140 bytes, and a
   fold counted in characters would leave lines no parser accepts. */
const long = buildIcs({
  ...EVENT,
  description: 'à'.repeat(200),
}, NOW)
const enc = new TextEncoder()
const tooLong = long.split('\r\n').filter((l) => enc.encode(l).length > 75)
ok(tooLong.length === 0, `no content line exceeds 75 octets (${tooLong.length} do)`)
ok(long.split('\r\n').filter((l) => l.startsWith(' ')).length > 0, 'the long line was actually folded')
/* Unfolding must give the value back verbatim: a fold that split a character
   in half would come back as replacement characters. */
const unfolded = long.replace(/\r\n /g, '')
ok(unfolded.includes(`DESCRIPTION:${'à'.repeat(200)}`), 'unfolding restores the value exactly — no character was split')

/* ---- a session with no duration still has an end ---- */
const zero = buildIcs({ ...EVENT, durationMin: 0 }, NOW)
ok(/DTEND:20261203T140100Z/.test(zero), 'a zero-length session gets one minute, not DTEND == DTSTART')

/* ---- the filename ---- */
ok(icsFilename(AT) === 'goodloop-2026-12-03.ics', `filename is the day (${icsFilename(AT)})`)
ok(!/[^a-z0-9.-]/.test(icsFilename(AT)), 'the filename needs no quoting on any filesystem')

console.log(`\n${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
