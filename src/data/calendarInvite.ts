/* ============================================================================
   An appointment, in the person's own calendar

   WHY A FILE AND NOT A LINK. The alternatives are a Google Calendar URL or
   an Outlook one, and both pick the calendar FOR the person: whoever books
   from an iPhone, from a work Outlook or from anything self-hosted is handed
   a button for somebody else's product. A `.ics` is the one thing every
   calendar on every platform reads — iOS and Android open it with the
   calendar app on tap, desktop saves a file that imports with a double
   click — and it needs no account and no network.

   WHAT THE EVENT SAYS, AND WHY SO LITTLE. A calendar is the least private
   thing most people own: it syncs to a work account, it shows on a lock
   screen, colleagues see the block. So the SUMMARY — the one line that
   appears in the grid and on that lock screen — is the product's name and
   nothing more. The therapist's name, their role and the link live in the
   DESCRIPTION, which a calendar shows only to whoever opens the event. The
   screen says this out loud, because somebody deciding whether to press the
   button is entitled to know what will be written where.

   THE UID IS STABLE, on purpose. It is the appointment's own id, so adding
   the same session twice REPLACES it instead of making a second block — and
   a session the therapist moves can be re-added over the old one. That is
   also why `SEQUENCE` counts up from the start time: a calendar only accepts
   the update if the revision is newer than the one it already holds.

   RFC 5545 is picky in three ways this file has to respect: CRLF line
   endings, content lines folded at 75 octets (not characters), and TEXT
   values with `\ ; ,` and newlines escaped. Getting any of them wrong
   produces a file that some calendars open and others reject silently, which
   is the worst of both.
   ============================================================================ */

export interface CalendarEvent {
  /** Stable across re-adds — the appointment's id, not a fresh uuid. */
  uid: string
  startsAtMs: number
  durationMin: number
  /** The line in the calendar grid. Keep it discreet; see the header. */
  title: string
  /** Shown when the event is opened. The detail belongs here. */
  description?: string
  /** Where the session happens — the app's own address. */
  url?: string
  /** Minutes before the start for the reminder. 0 or absent = no alarm. */
  reminderMin?: number
}

const PRODID = '-//goodloop//app//EN'

/** UTC basic format: 20261203T140000Z. The calendar converts to local time,
    so no VTIMEZONE is needed and no ambiguity is introduced. */
function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** RFC 5545 §3.3.11. The order matters: the backslash must be doubled first,
    or the escapes added after it would be escaped again. */
function esc(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

/**
 * Fold a content line at 75 OCTETS, continuation lines beginning with one
 * space (RFC 5545 §3.1).
 *
 * Measured in UTF-8 bytes, because an Italian name with an accent in it is
 * two bytes per accented letter and a 75-character line can be 80 octets
 * long. Iterated by code point, so a character is never split down the
 * middle — half a character is not valid UTF-8 and the whole line is then
 * rejected.
 */
function fold(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const parts: string[] = []
  let cur = ''
  let bytes = 0
  /* The first line may use all 75; every one after it spends one on the
     leading space that marks it as a continuation. */
  let limit = 75
  for (const ch of line) {
    const n = enc.encode(ch).length
    if (bytes + n > limit) {
      parts.push(cur)
      cur = ''
      bytes = 0
      limit = 74
    }
    cur += ch
    bytes += n
  }
  parts.push(cur)
  return parts.join('\r\n ')
}

/** Build the file. Pure — `nowMs` is a parameter so this is testable. */
export function buildIcs(e: CalendarEvent, nowMs: number = Date.now()): string {
  const end = e.startsAtMs + Math.max(1, Math.round(e.durationMin)) * 60_000
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${esc(e.uid)}`,
    /* Seconds since the epoch at the start: it only ever grows, so a session
       moved later is always a newer revision than the one in the calendar. */
    `SEQUENCE:${Math.max(0, Math.floor(e.startsAtMs / 1000))}`,
    `DTSTAMP:${stamp(nowMs)}`,
    `DTSTART:${stamp(e.startsAtMs)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`,
  ]
  if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`)
  if (e.url) {
    lines.push(`URL:${esc(e.url)}`)
    /* LOCATION as well: on a phone the location is the line the calendar
       shows under the time, and "where" for this session is the app. */
    lines.push(`LOCATION:${esc(e.url)}`)
  }
  lines.push('STATUS:CONFIRMED', 'TRANSP:OPAQUE')
  if (e.reminderMin && e.reminderMin > 0) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(e.title)}`,
      `TRIGGER:-PT${Math.round(e.reminderMin)}M`,
      'END:VALARM',
    )
  }
  lines.push('END:VEVENT', 'END:VCALENDAR')
  /* A trailing CRLF: the last content line needs its terminator like every
     other one, and some parsers drop a final line that has none. */
  return `${lines.map(fold).join('\r\n')}\r\n`
}

/** A filename that survives every filesystem: no spaces, no punctuation. */
export function icsFilename(startsAtMs: number): string {
  const day = new Date(startsAtMs).toISOString().slice(0, 10)
  return `goodloop-${day}.ics`
}

/**
 * Hand the file to the browser.
 *
 * `text/calendar` is what makes a phone offer the calendar app instead of a
 * text viewer, and the BOM is what makes Outlook on Windows read the accents
 * — it assumes the system codepage for a file with none, and a therapist
 * called Nicolò arrives as NicolÃ².
 */
export function downloadIcs(ics: string, filename: string): void {
  try {
    const blob = new Blob([`﻿${ics}`], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.rel = 'noopener'
    /* In the document, because Firefox ignores a click on a detached node. */
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
    /* Not immediately: revoking while the download is still starting cancels
       it on some builds of Safari. */
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } catch {
    /* A sandboxed frame with no downloads. Nothing to recover: the session is
       still on the screen it was booked from. */
  }
}
