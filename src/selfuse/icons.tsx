/* ============================================================================
   Self Use — the icon set

   The Studio redesign says it plainly: "Emoji are gone — real icons." The tab
   bar was 🏠 🧭 🎧 📈 🙂, which renders as five different art styles from five
   different vendors, at a size the platform picks, in colours nothing in the
   palette chose.

   The canvas draws Material Symbols Rounded. These are inline SVG on the same
   24px grid with the same round caps, rather than the webfont, for one reason:
   a webfont that has not arrived yet renders its ligature as literal text, so
   a slow network shows a person the words "graphic_eq" across the bottom of
   the screen. Inline paths cannot fail that way, cost no request, and inherit
   `currentColor` so the tab bar's own states drive them.

   Add icons here as screens need them. Keep them stroke-based at 1.8 and on
   the 24 grid, or they will not sit with the others.
   ============================================================================ */

export type IconName =
  | 'today'      // the session waiting for you — a waveform
  | 'library'
  | 'therapist'
  | 'progress'
  | 'profile'
  | 'partners'   // a tag — partner offers
  | 'play'
  | 'pause'
  | 'back10'
  | 'forward10'
  | 'close'
  | 'search'
  | 'help'
  | 'tune'
  | 'bell'
  | 'check'
  | 'headphones'
  | 'mic' | 'micOff'
  | 'camera' | 'cameraOff'
  | 'support'
  | 'clock'
  | 'spark'
  | 'record'
  /* the eight mood cards and the four post-session states — one drawn family
     instead of 😣 🌀 🪫 📋 ⬇️ ⏰ 🔌 💪 😌 😐 😖 🤝 */
  | 'tense' | 'racing' | 'exhausted' | 'overwhelmed'
  | 'unmotivated' | 'nervous' | 'disconnect' | 'stronger'
  | 'relaxed' | 'neutral' | 'restless'
  /* ON-4, the intake question — was 🎯 🌊 🔋 🔌 🌱 💭 */
  | 'target' | 'wave' | 'battery' | 'sprout' | 'thought'
  /* the five-point VAS face scale, before and after every session */
  | 'vas1' | 'vas2' | 'vas3' | 'vas4' | 'vas5'
  /* gamification — achievement badges and the Loops currency */
  | 'compass' | 'calendar' | 'moon' | 'sun' | 'route' | 'flag'
  | 'pin' | 'map' | 'globe' | 'building' | 'loop'
  /* the benefit pillars, and copying a code */
  | 'heart' | 'run' | 'leaf' | 'coffee' | 'copy'
  /* leaving: the door open on one side, and the way out of it */
  | 'exit'
  /* what the employer never sees */
  | 'lock'
  /* the mood pill, and the Loops rail */
  | 'glasses' | 'trophy'
  /* the player's two volume keys — they were a bare − and a bare + beside
     the play button, which reads as skip or speed as readily as loudness */
  | 'volumeDown' | 'volumeUp'

const PATHS: Record<IconName, JSX.Element> = {
  /* graphic_eq — the app's own subject: sound. */
  today: (
    <>
      <path d="M4 10v4" /><path d="M8.5 6.5v11" /><path d="M13 3.5v17" />
      <path d="M17.5 7.5v9" /><path d="M21.5 10.5v3" />
    </>
  ),
  /* grid_view — a catalog you browse rather than a compass you point. */
  library: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </>
  ),
  /* headphones — the monitored session, the one with someone else in it. */
  therapist: (
    <>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <rect x="2.5" y="14" width="4.5" height="6.5" rx="2.25" />
      <rect x="17" y="14" width="4.5" height="6.5" rx="2.25" />
    </>
  ),
  /* monitoring — where you have got to, not a generic chart. */
  progress: (
    <>
      <path d="M3.5 20.5V4" /><path d="M3.5 20.5H21" />
      <path d="M7 16l4-4.5 3.5 3L20 7" />
      <circle cx="20" cy="7" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="3.75" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  /* sell — a price tag: offers from partners, not a session. */
  partners: (
    <>
      <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7a1 1 0 0 1 .7.3l7.8 7.8a1 1 0 0 1 0 1.4l-7.7 7.7a1 1 0 0 1-1.4 0l-7.8-7.8a1 1 0 0 1-.3-.7Z" />
      <circle cx="8.2" cy="8.2" r="1.5" />
    </>
  ),
  play: <path d="M8 5.2v13.6l11-6.8z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.6" height="14" rx="1.4" fill="currentColor" stroke="none" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  back10: (
    <>
      <path d="M12 5.5a7 7 0 1 1-6.6 4.7" />
      <path d="M4.6 4.4v5.8h5.8" />
    </>
  ),
  forward10: (
    <>
      <path d="M12 5.5a7 7 0 1 0 6.6 4.7" />
      <path d="M19.4 4.4v5.8h-5.8" />
    </>
  ),
  close: <><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  /* a question mark drawn as strokes, so it inherits the set's weight
     instead of arriving as a glyph in whatever font happens to load */
  help: (
    <>
      <path d="M9 9a3 3 0 1 1 3.6 2.94c-.9.2-1.6 1-1.6 1.96V15" />
      <path d="M12 18.2v.1" />
    </>
  ),
  tune: (
    <>
      <path d="M4 7h10" /><path d="M18 7h2" /><circle cx="16" cy="7" r="2" />
      <path d="M4 17h6" /><path d="M14 17h6" /><circle cx="12" cy="17" r="2" />
    </>
  ),
  bell: (
    <>
      <path d="M6 10a6 6 0 0 1 12 0c0 4 1.4 5.5 1.4 5.5H4.6S6 14 6 10Z" />
      <path d="M10 19a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  check: <path d="M5 12.6l4.4 4.4L19 7.4" />,
  headphones: (
    <>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <rect x="2.5" y="14" width="4.5" height="6.5" rx="2.25" />
      <rect x="17" y="14" width="4.5" height="6.5" rx="2.25" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" /><path d="M12 18v3" />
    </>
  ),
  micOff: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" /><path d="M12 18v3" />
      <path d="M4 4l16 16" />
    </>
  ),
  camera: (
    <>
      <rect x="2.5" y="6" width="13" height="12" rx="3" />
      <path d="M15.5 11l6-3.2v8.4l-6-3.2z" />
    </>
  ),
  cameraOff: (
    <>
      <rect x="2.5" y="6" width="13" height="12" rx="3" />
      <path d="M15.5 11l6-3.2v8.4l-6-3.2z" />
      <path d="M4 4l16 16" />
    </>
  ),
  /* two hands meeting — the support route, not a hand-wave */
  support: (
    <>
      <path d="M3 13.5l3.5-3.5 3 3 2.5-2.5" />
      <path d="M21 13.5l-3.5-3.5-3 3" />
      <path d="M12 10.5l3 3-2 2-3-3" />
    </>
  ),
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.4l3.4 2" /></>,
  spark: (
    <>
      <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />
      <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  record: <circle cx="12" cy="12" r="5.5" fill="currentColor" stroke="none" />,

  /* --- the mood family. Faces are three strokes, never a rendered emoji:
         one line for the brow, one for the mouth, two dots for eyes. --- */
  tense: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.6 9l1.8 1" /><path d="M15.4 9l-1.8 1" />
      <path d="M9 16c1.8-1.6 4.2-1.6 6 0" />
    </>
  ),
  racing: (
    <>
      <path d="M12 4.5a7.5 7.5 0 1 1-7.3 9.2" />
      <path d="M12 8.5a3.5 3.5 0 1 1-3.4 4.3" />
      <path d="M4.5 10.5L3 13.6l3.4.3" />
    </>
  ),
  exhausted: (
    <>
      <rect x="4" y="7" width="14" height="10" rx="2.6" />
      <path d="M20.5 10.5v3" />
      <path d="M6.5 12h3" />
    </>
  ),
  overwhelmed: (
    <>
      <rect x="5" y="3.5" width="14" height="17" rx="2.6" />
      <path d="M8.5 8.5h7" /><path d="M8.5 12h7" /><path d="M8.5 15.5h4" />
    </>
  ),
  unmotivated: <><path d="M12 4.5v13" /><path d="M6.6 12.5L12 18l5.4-5.5" /></>,
  nervous: (
    <>
      <circle cx="12" cy="13" r="7.5" /><path d="M12 9.5V13l2.6 1.6" />
      <path d="M4.6 4.8L7 3" /><path d="M19.4 4.8L17 3" />
    </>
  ),
  disconnect: (
    <>
      <path d="M9.5 3.5v4" /><path d="M14.5 3.5v4" />
      <path d="M7 7.5h10v3.2a5 5 0 0 1-10 0z" />
      <path d="M12 15.9v4.6" />
    </>
  ),
  stronger: (
    <>
      <path d="M4 12.5V10a2 2 0 0 1 4 0v.5" />
      <path d="M8 10.5V7.5a2 2 0 0 1 4 0v3" />
      <path d="M12 10.5V8.5a2 2 0 0 1 4 0V13" />
      <path d="M16 11a2 2 0 0 1 4 0v3a6.5 6.5 0 0 1-13 0v-2" />
    </>
  ),
  relaxed: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.3 10.6c.6-.7 1.6-.7 2.2 0" /><path d="M13.5 10.6c.6-.7 1.6-.7 2.2 0" />
      <path d="M8.8 14.4c1.8 1.7 4.6 1.7 6.4 0" />
    </>
  ),
  neutral: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.4" cy="10.4" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10.4" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9 15h6" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.6" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  wave: (
    <>
      <path d="M2.5 9.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
      <path d="M2.5 14.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
      <path d="M2.5 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
    </>
  ),
  battery: (
    <>
      <rect x="3" y="7" width="15" height="10" rx="2.6" />
      <path d="M20.5 10.5v3" /><path d="M6.5 10.5v3" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 20.5v-7" />
      <path d="M12 13.5C12 10 9.5 8 6.5 8c0 3.5 2.5 5.5 5.5 5.5Z" />
      <path d="M12 13.5C12 10.6 14.2 9 16.8 9c0 2.9-2.2 4.5-4.8 4.5Z" />
    </>
  ),
  thought: (
    <>
      <path d="M7.5 15.5A4.5 4.5 0 0 1 8 6.6a4.6 4.6 0 0 1 8.6.9 4 4 0 0 1-.6 8H7.5Z" />
      <circle cx="6" cy="19" r="1.5" /><circle cx="10" cy="20.6" r="1" />
    </>
  ),
  /* One face per step, differing only in the mouth (and a brow at the ends),
     so the scale reads as one instrument rather than five pictures. */
  vas1: (<>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M7.8 7.8l2.4 1" /><path d="M16.2 7.8l-2.4 1" />
      <circle cx="9.4" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M8.6 16.6c1.9-2.2 4.9-2.2 6.8 0" />
    </>),
  vas2: (<>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.4" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9 15.9c1.7-1.4 4.3-1.4 6 0" />
    </>),
  vas3: (<>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.4" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9 15.2h6" />
    </>),
  vas4: (<>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.4" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9 14.4c1.7 1.4 4.3 1.4 6 0" />
    </>),
  vas5: (<>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M7.8 8.6l2.4-1" /><path d="M16.2 8.6l-2.4-1" />
      <circle cx="9.4" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M8.6 13.8c1.9 2.4 4.9 2.4 6.8 0" />
    </>),
  restless: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.4 9.4l2 1.2" /><path d="M15.6 9.4l-2 1.2" />
      <path d="M8.8 16.2c.9-1.2 2-1.2 3-.3s2.1.9 3-.3" />
    </>
  ),
  /* explore — Quick, Standard and Deep, each tried once */
  compass: (<>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.2 8.8l-1.9 4.5-4.5 1.9 1.9-4.5z" />
    </>),
  /* calendar_month — sessions in different weeks, never in a row */
  calendar: (<>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16" /><path d="M8.5 3.5v4" /><path d="M15.5 3.5v4" />
    </>),
  /* bedtime */
  moon: (<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" />),
  /* light_mode — the midday pause */
  sun: (<>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 3v1.8" /><path d="M12 19.2V21" /><path d="M3 12h1.8" /><path d="M19.2 12H21" />
      <path d="M5.6 5.6l1.3 1.3" /><path d="M17.1 17.1l1.3 1.3" /><path d="M5.6 18.4l1.3-1.3" /><path d="M17.1 6.9l1.3-1.3" />
    </>),
  /* route — a pathway walked to its end */
  route: (<>
      <circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="6" r="2.2" />
      <path d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8" />
    </>),
  /* flag — a challenge */
  flag: (<>
      <path d="M6 21V4" />
      <path d="M6 4.5h10.5l-2 4 2 4H6" />
    </>),
  /* location_on — the city a person chose, never where they are */
  pin: (<>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </>),
  /* map — a state */
  map: (<>
      <path d="M9 4.5L3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5z" />
      <path d="M9 4.5v13" /><path d="M15 6.5v13" />
    </>),
  /* public — a region, the country */
  globe: (<>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5s1.2-6.1 3.6-8.5z" />
    </>),
  /* apartment — the whole company, never a part of it */
  building: (<>
      <path d="M4.5 20.5V6.5l7-3v17" /><path d="M11.5 9.5h8v11" /><path d="M3 20.5h18" />
      <path d="M8 9v.01" /><path d="M8 12.5v.01" /><path d="M8 16v.01" /><path d="M15.5 13v.01" /><path d="M15.5 16.5v.01" />
    </>),
  /* lock — the shackle closed: what you listen to stays yours. */
  lock: (<>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.2" />
      <path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7" />
    </>),
  /* favorite — Corpo */
  heart: (<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" />),
  /* directions_run — Movimento */
  run: (<>
      <circle cx="14.5" cy="4.8" r="1.8" />
      <path d="M9 21l2.6-5.4 2.9 2.4V22" /><path d="M7 12.2l2.6-3.4 4.2-.4 2.2 3.2 2.5 1" /><path d="M11.6 15.6l1.2-5.6" />
    </>),
  /* eco — Alimentação */
  leaf: (<>
      <path d="M5 19c0-8 5-13.5 14-14-.4 9.3-6 14-14 14z" />
      <path d="M5 19l8-8" />
    </>),
  /* local_cafe — Pausas e lazer */
  coffee: (<>
      <path d="M4.5 9h12v5.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" />
      <path d="M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.8" /><path d="M8 3.5v2.5" /><path d="M12 3.5v2.5" />
    </>),
  /* content_copy */
  copy: (<>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />
      <path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8" />
    </>),
  /* logout — the bracket of a door left open on the side you walk out of,
     and the arrow through it. Open, because nothing here is being shut. */
  exit: (<>
      <path d="M15 4.5h2.8A2.2 2.2 0 0 1 20 6.7v10.6a2.2 2.2 0 0 1-2.2 2.2H15" />
      <path d="M11 8.5 14.5 12 11 15.5" />
      <path d="M14.5 12H4" />
    </>),
  /* the Loop — the logo's two crossing orbits; the app's currency */
  /* A pair of glasses. The pill that opens the mood calendar wears the
     colour of the day behind it, so the drawing has to read at 20px as an
     outline over any of the four corners of the circumplex: two circles and
     a bridge, nothing filled. */
  glasses: (<>
      <circle cx="6.2" cy="13.5" r="4.3" />
      <circle cx="17.8" cy="13.5" r="4.3" />
      <path d="M10.5 13c.5-1 2.5-1 3 0" />
      <path d="M1.9 12.6c.2-2.3 1-4.3 2-5.4" />
      <path d="M22.1 12.6c-.2-2.3-1-4.3-2-5.4" />
    </>),
  /* The rail's Loops destination (POs, 2026-11-06). The two crossed
     ellipses read as a logo rather than as a place to go; a cup is what
     everybody already reads as "what you have won". */
  trophy: (<>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11" />
      <path d="M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11" />
      <path d="M12 14v3" />
      <path d="M8.5 20h7l-.7-3h-5.6z" />
    </>),
  loop: (<>
      <ellipse cx="12" cy="12" rx="8.5" ry="4.2" transform="rotate(-30 12 12)" />
      <ellipse cx="12" cy="12" rx="8.5" ry="4.2" transform="rotate(30 12 12)" />
    </>),
  /* A speaker, and the sign of what the button does to it. One wave on the
     quieter one, two on the louder, so the pair is legible as loudness
     without reading the label. */
  volumeDown: (<>
      <path d="M4 9.5h3L11 6v12l-4-3.5H4z" />
      <path d="M15 12h4.5" />
    </>),
  volumeUp: (<>
      <path d="M4 9.5h3L11 6v12l-4-3.5H4z" />
      <path d="M14.6 9.6a3.6 3.6 0 0 1 0 4.8" />
      <path d="M17.4 7.3a7 7 0 0 1 0 9.4" />
    </>),
}

/**
 * One icon, sized in px and coloured by whatever `color` the parent sets.
 * `title` makes it announceable; without one it is decorative and hidden,
 * which is right whenever a visible label sits beside it (as in the tab bar).
 */
export function Icon({
  name,
  size = 23,
  title,
  className,
}: {
  name: IconName
  size?: number
  title?: string
  className?: string
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}
