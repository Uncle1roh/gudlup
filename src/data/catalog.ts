/* ============================================================================
   Good Loop — Protocol catalog (admin-managed view over the domain Protocol)
   The static PROTOCOLS array is the SEED; the catalog is what the admin panel
   manages and what the app resolves protocols from going forward. Each entry
   wraps a domain Protocol with the metadata the platform needs to publish it:
   whether it's enabled, where it came from (seed vs an imported document),
   which companies (tenants) may use it, and whether rendered audio exists yet.

   This is the seam the content-import pipeline (step 2) writes into: an imported
   PDF/Excel becomes a CatalogProtocol with source 'imported', audioReady false
   until generated, and tenants 'all' once published.
   ============================================================================ */

import { LIBRARY_FAMILIES, familyOfCode, isLibraryFamily, type Duration, type Protocol, type ProtocolVersion } from '../types/domain'
import type { ProtocolSpec } from '../admin/protocolDoc'
import type { Datasheet } from '../admin/datasheet'
import type { PlainTimeline, PlainVersion } from '../admin/plainTimeline'
import type { AssetMap } from '../admin/assets'
import { PROTOCOLS } from './protocols'
import { libraryProtocols, type LibraryMeta } from './library'
import { ADDRESSEES, VOICE_LANGS, variantKey, variantShort, type Addressee, type VoiceLang } from '../tts/voiceLang'

export type ProtocolSource = 'seed' | 'imported'

/** WHO an entry is for, and therefore how it may be named and offered.
    'clinical' — part of a therapist-authored pathway; keeps its GL code, family
      and clinical title, and is only ever reached through a plan or a session
      with the therapist.
    'library'  — a general wellbeing audio the person browses and picks alone.
      Named after the moment it serves, never after a condition or treatment.
    The two lists are never merged in a query: this field is the legal boundary
    between supervised material and self-service material. */
export type Audience = 'clinical' | 'library'

/** 'all' = available to every company; otherwise the list of company ids. */
export type TenantScope = 'all' | string[]

/* ------------------------------------------------------------- offers --- */

/**
 * Free, or priced low enough to be a gesture rather than a transaction.
 *
 * `priceMinor` is in MINOR UNITS of `currency` — 10 EUR-cents, 50 BRL-centavos
 * — because money in floating point is how you end up charging 0.30000000004.
 *
 * There is deliberately no conversion. The brief asked for ten euro-cents
 * "converted to any currency the platform may use", and this platform has no
 * exchange rate, no payment provider and no notion of currency anywhere else;
 * a number converted at a rate nobody chose and nobody refreshes is worse
 * than a number somebody typed. So the console offers EUR 0,10 as the
 * starting point and the operator sets the amount and the currency they
 * actually mean to charge.
 */
export interface ProtocolOffer {
  kind: 'free' | 'reduced'
  /** Minor units. Only meaningful when `kind` is 'reduced'. */
  priceMinor?: number
  /** ISO 4217, e.g. 'EUR', 'BRL'. */
  currency?: string
  /** Epoch ms. Absent at either end means open-ended on that side. */
  from?: number
  until?: number
}

/** The console's starting point: ten euro-cents. */
export const OFFER_DEFAULT_MINOR = 10
export const OFFER_DEFAULT_CURRENCY = 'EUR'

/* ----------------------------------------------------- free / premium --- */

/**
 * Which side of the paywall a protocol is meant to be on.
 *
 * A LABEL, and for now only a label. It is asked for on the Details board so
 * the catalogue can be divided up while it is being filled — the decision of
 * what is given away and what is sold is editorial, it is being made now,
 * protocol by protocol, and the people making it should not have to keep it
 * in a spreadsheet until there is a checkout.
 *
 * It therefore gates NOTHING. Nothing in this app charges anybody, no
 * payment provider is wired, and a flag that silently locked a session would
 * be a promise the product cannot keep — and on Android a digital purchase
 * made in-app has to go through Play billing anyway (docs/MOBILE.md). When
 * there IS a checkout, this is the column it reads; until then it is a word
 * on a row.
 *
 * Distinct from `offer`, which is a PROMOTION with a window and a price, and
 * from `tier`, which is the clinical/non-clinical content label. A protocol
 * can be premium and have a free promotion running on it at the same time;
 * that is the normal shape of a launch, not a contradiction.
 */
export type ProtocolAccess = 'free' | 'premium'

export const ACCESS_CHOICES: { id: ProtocolAccess; label: string; hint: string }[] = [
  { id: 'free', label: 'Free', hint: 'incluso in qualunque piano, anche senza abbonamento' },
  { id: 'premium', label: 'Premium', hint: 'riservato ai piani a pagamento, quando ci sarà un pagamento' },
]

/** Rows written before the column existed are FREE: the catalogue as it
    stands today is what everyone already has, and quietly reclassifying it
    as premium would be a price change made by a migration. */
export function accessChoice(v: unknown): ProtocolAccess {
  return v === 'premium' ? 'premium' : 'free'
}

/**
 * The offer in force right now, or undefined.
 *
 * The window is the whole point of the dates: a promotion that nobody
 * remembers to switch off is a price change. Both ends are optional, so an
 * open-ended giveaway is still expressible.
 */
export function offerActive(
  p: Pick<CatalogProtocol, 'offer'> | undefined,
  now: number = Date.now(),
): ProtocolOffer | undefined {
  const o = p?.offer
  if (!o) return undefined
  if (typeof o.from === 'number' && now < o.from) return undefined
  if (typeof o.until === 'number' && now > o.until) return undefined
  return o
}

/** "Gratis" / "€ 0,10" — the badge, in the reader's own locale. */
export function formatOffer(o: ProtocolOffer, locale: string, freeLabel: string): string {
  if (o.kind === 'free') return freeLabel
  const minor = o.priceMinor ?? OFFER_DEFAULT_MINOR
  const currency = o.currency || OFFER_DEFAULT_CURRENCY
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100)
  } catch {
    /* An unknown currency code must not take the card down with it. */
    return `${(minor / 100).toFixed(2)} ${currency}`
  }
}

export interface CatalogProtocol extends Protocol {
  /** Disabled protocols are hidden from prescription but kept for history. */
  enabled: boolean
  /** How this protocol entered the catalog. */
  source: ProtocolSource
  /** Which companies can use it. Published protocols are 'all'. */
  tenants: TenantScope
  /** True once rendered audio exists; imported drafts start false. */
  audioReady: boolean
  /** Last edit (epoch ms). */
  updatedAt: number
  /** Full parsed audio configuration (protocol-document imports only). */
  spec?: ProtocolSpec
  /** Canonical datasheet workbook (xlsx imports) — Renderer v3 executes this. */
  datasheet?: Datasheet
  /**
   * LEGACY single PLAIN timeline: whatever was published LAST. Kept so rows
   * written before the per-duration split keep opening, and so an old client
   * reading this row still finds a timeline. `plainByDuration` is the
   * authority — read through `plainFor()` / `mergedPlain()`, never directly.
   */
  plain?: PlainTimeline
  /**
   * The PLAIN timeline of EACH time signature, kept apart.
   *
   * A protocol is one code and up to three durations (6 / 12 / 24 min), and
   * each one is a different workbook with different clips. Publishing the
   * 12-minute file used to overwrite `plain` and rebuild `versions` from that
   * one workbook, which silently deleted the 6- and 24-minute material — and
   * their attached audio with it. Each duration now has its own slot and
   * publishing one never touches the others.
   */
  plainByDuration?: Partial<Record<Duration, PlainTimeline>>
  /** Admin's phase → storage-path asset assignments (Asset Library). */
  assetMap?: AssetMap
  /**
   * LEGACY single Sound Studio session — the one saved LAST, for the same
   * backward-compatibility reason as `plain`. Read through `studioFor()`.
   */
  studio?: import('../compose/types').StudioProject
  /**
   * The saved Sound Studio session of EACH time signature — every edit made in
   * the multitrack (clips, levels, EQ, timbres, voices) for that duration.
   * Same reason as `plainByDuration`: editing the 24-minute mix must not
   * discard the 6-minute one.
   */
  studioByDuration?: Partial<Record<Duration, import('../compose/types').StudioProject>>
  /**
   * When each time signature's timeline was last REPLACED by a full import.
   *
   * This exists so that a re-import can win over a Studio session saved from
   * the clips it replaced WITHOUT deleting that session. Deleting it was the
   * first attempt and it was wrong: it threw away hours of rack work to fix
   * a display problem, and it did so silently, at the one moment an operator
   * is least able to notice — mid-correction.
   *
   * Compared against the session's own `savedAt`. Newer import wins, the
   * Studio seeds from the sheet, and the old session stays in the row where
   * it can be looked at, exported, or restored.
   */
  plainImportedAt?: Partial<Record<Duration, number>>
  /** Clinical pathway material or self-service library audio. Absent on rows
      written before the split — those are clinical. */
  audience?: Audience
  /** Browse metadata: only on `audience: 'library'` entries. */
  library?: LibraryMeta
  /**
   * A commercial offer, for the self-service library only.
   *
   * Two shapes, because the commercial side needs both: give something away,
   * or put a token price on it. Absent means neither is running.
   *
   * It does NOT decide whether a person may press play — nothing in this app
   * charges anybody yet, and a price with no checkout behind it would be a
   * promise the product cannot keep. What it does is mark the intent, carry
   * the window it applies in, and show the badge. Wiring it to a real payment
   * is a separate piece of work, and on Android a digital purchase made
   * in-app has to go through Play billing (docs/MOBILE.md).
   */
  offer?: ProtocolOffer
  /**
   * Free or premium — a label on the row, gating nothing yet.
   * See `ProtocolAccess` above. Absent = free.
   */
  access?: ProtocolAccess
  /**
   * A real cover image, when a PO has uploaded one.
   *
   * Absent means the generated artwork stands — which is the honest default
   * while nothing is commissioned, and the reason contrast on the browse
   * screens is only as good as a gradient can be. A photograph chosen for the
   * session beats a drawing generated from its slug, and this is where it
   * goes; nothing else about the card changes.
   */
  coverUrl?: string
  /**
   * The application tier (Part VII.6): green, amber or red. Red content is
   * professionally guided only — it can never be enabled for the
   * self-guided library, and the database trigger refuses it too (ADM-03).
   * Absent on rows written before the gate existed: treated as green until
   * a reviewer says otherwise, which the console asks before enabling.
   */
  tier?: import('../legal/claims').ContentTier
  /** The four-question sign-off (ADM-02). No row is enabled without it. */
  claimsGate?: import('../legal/claims').ClaimsGate
  /**
   * TRUE when this row was read WITHOUT its authoring material.
   *
   * The app's screens print a name, a cover, the durations and the tags; the
   * timelines, the Studio sessions, the asset map and the parsed documents
   * are the console's business. Reading all of it for every protocol on
   * every app load is what made the catalogue take twenty seconds to appear,
   * so the app reads the columns it renders and the row says so.
   *
   * It exists to be REFUSED, not to be inspected: every catalog write is a
   * full-row upsert, so saving one of these rows would blank the material it
   * never carried. See `assertFullRow` below.
   */
  light?: true
}

/**
 * Refuse to write a row that was read without its authoring material.
 *
 * CLAUDE.md is binding: publishing or editing one time signature must never
 * disturb the others. A light row carries no timeline and no Studio session
 * for ANY duration, and `saveProtocol` sends every column — so this is the
 * difference between a slow catalogue and a deleted one. The console never
 * holds a light row (it reads `listProtocolsFull`, and one protocol at a time
 * through `findProtocol`); this is the guard that keeps that true.
 */
export function assertFullRow(p: Pick<CatalogProtocol, 'code' | 'light'>): void {
  if (!p.light) return
  throw new Error(
    `${p.code}: questa riga è stata letta senza il materiale di authoring (timeline, sessioni Studio, documenti). `
    + 'Salvarla cancellerebbe quel materiale. Rileggi il protocollo dal catalogo (findProtocol) e salva quello.',
  )
}

/* ======================================================== time signatures ==

   Everything below keeps the three durations of one protocol apart. The rule
   the whole publish path now obeys:

     publishing (or editing) ONE time signature must leave the others exactly
     as they were — their timeline, their Studio session, their audio URL.

   Readers never touch `plain` / `studio` directly: `plainFor()` and
   `studioFor()` answer per duration and fall back to the legacy single fields,
   so rows written before this split behave as they always did. */

export const CATALOG_DURATIONS: Duration[] = [6, 12, 24]

/** A workbook's `durationMin` as a catalog duration, or null if it is not one
    of the three. (A 15-minute sheet is real material but has no catalog slot.) */
export function catalogDuration(min: number): Duration | null {
  return min === 6 || min === 12 || min === 24 ? min : null
}

/** One duration's slice of a multi-sheet workbook: the same timeline with only
    that version's sheet and only the issues that belong to it. Storing this per
    duration keeps each slot self-contained and avoids repeating other sheets. */
export function narrowTimeline(t: PlainTimeline, v: PlainVersion): PlainTimeline {
  return {
    ...t,
    versions: [v],
    issues: t.issues.filter((i) => !i.sheet || i.sheet === v.sheet),
  }
}

/** Every timeline this entry holds, keyed by duration. Legacy `plain` is split
    per sheet first, then the explicit per-duration slots win over it. */
export function timelinesByDuration(
  p: Pick<CatalogProtocol, 'plain' | 'plainByDuration'> | undefined,
): Partial<Record<Duration, PlainTimeline>> {
  const out: Partial<Record<Duration, PlainTimeline>> = {}
  if (p?.plain) {
    for (const v of p.plain.versions) {
      const d = catalogDuration(v.durationMin)
      if (d) out[d] = narrowTimeline(p.plain, v)
    }
  }
  for (const d of CATALOG_DURATIONS) {
    const stored = p?.plainByDuration?.[d]
    if (stored) out[d] = stored
  }
  return out
}

/** The PLAIN timeline for one time signature, or undefined if never published. */
export function plainFor(
  p: Pick<CatalogProtocol, 'plain' | 'plainByDuration'> | undefined,
  duration: Duration,
): PlainTimeline | undefined {
  return timelinesByDuration(p)[duration]
}

/**
 * What a time signature is, at a glance.
 *
 *   empty      nothing imported for it yet — no Excel has been uploaded
 *   saved      it has material and it is NOT on the air
 *   published  a person can play it: the protocol is enabled and this duration
 *              has a rendered file
 *
 * Every protocol has all three time signatures whether or not anything has
 * been imported for them, so the three are always shown and this says which is
 * which. Hiding the empty ones was what made a fresh protocol look like it had
 * no durations at all.
 *
 * Defined here rather than on either screen because the catalog row and the
 * protocol workscreen must never disagree about what a colour means.
 */
export type DurationState = 'empty' | 'saved' | 'published'

export function durationState(
  p: Pick<CatalogProtocol, 'plain' | 'plainByDuration' | 'studio' | 'studioByDuration' | 'versions' | 'enabled'> | undefined,
  duration: Duration,
): DurationState {
  if (!p) return 'empty'
  // any language counts: an Italian-only duration is as live as a bilingual one
  if (p.enabled && hasAnyAudio(p, duration)) return 'published'
  return plainFor(p, duration) || studioFor(p, duration) ? 'saved' : 'empty'
}

/**
 * The spoken languages one duration has a published file in.
 *
 * "Published" used to mean "has a `pt-BR` URL", written out by hand in three
 * screens — so the day a file is filed under `it`, a live duration reads as
 * never published. Every screen asks here instead: a duration is on the air
 * when ANY language has a file, and this says which.
 */
export function audioLangs(
  p: Pick<CatalogProtocol, 'versions'> | undefined,
  duration: Duration,
): VoiceLang[] {
  const urls = p?.versions.find((v) => v.duration === duration)?.audioUrl
  return VOICE_LANGS.filter((l) => ADDRESSEES.some((to) => !!urls?.[variantKey(l, to)]))
}

/**
 * Every variant a duration actually has a file for.
 *
 * `audioLangs` above answers "is this duration live in Italian", which is the
 * question the shelves ask. It is NOT the question an operator publishing a
 * file is asking, and for a while it was the only answer the console gave:
 * it tested the bare key `it`, which is the MALE form (tts/voiceLang.ts), so
 * a protocol published only for a woman read as "IT —" — no audio at all —
 * and a protocol published only for a man read as "IT ✓", with nothing to
 * say that half the catalogue's listeners could not play it.
 *
 * A listener gets one file and one only: their language AND their form
 * (`audioPick`, data/liveCatalog.tsx). So the console has to count the same
 * way, or it reports a protocol as shipped to people who cannot hear it.
 */
export function audioVariants(
  p: Pick<CatalogProtocol, 'versions'> | undefined,
  duration: Duration,
): { lang: VoiceLang; to: Addressee }[] {
  const urls = p?.versions.find((v) => v.duration === duration)?.audioUrl
  const out: { lang: VoiceLang; to: Addressee }[] = []
  for (const lang of VOICE_LANGS) for (const to of ADDRESSEES) {
    if (urls?.[variantKey(lang, to)]) out.push({ lang, to })
  }
  return out
}

/** True when a duration has a file in ANY language, including the ones the
    app does not voice yet — a file is a file. */
export function hasAnyAudio(p: Pick<CatalogProtocol, 'versions'> | undefined, duration?: Duration): boolean {
  return (p?.versions ?? []).some((v) =>
    (duration == null || v.duration === duration) && !!v.audioUrl && Object.values(v.audioUrl).some(Boolean))
}

/** "IT·M ✓ · IT·F — · PT·M — · PT·F —": every variant, because every one of
    them is a different set of people who can or cannot play this. */
export function audioLangSummary(p: Pick<CatalogProtocol, 'versions'> | undefined, duration: Duration): string {
  const have = audioVariants(p, duration)
  const has = (l: VoiceLang, to: Addressee) => have.some((v) => v.lang === l && v.to === to)
  return VOICE_LANGS.flatMap((l) =>
    ADDRESSEES.map((to) => `${variantShort(l, to)} ${has(l, to) ? '✓' : '—'}`),
  ).join(' · ')
}

/** The durations that actually have a timeline, ascending. */
export function plainDurations(
  p: Pick<CatalogProtocol, 'plain' | 'plainByDuration'> | undefined,
): Duration[] {
  const map = timelinesByDuration(p)
  return CATALOG_DURATIONS.filter((d) => !!map[d])
}

/**
 * ONE timeline carrying every published time signature — what the admin
 * workscreen opens, so its chips list 6 · 12 · 24 and each chip is that
 * duration's real material. Sheet names are made unique when two workbooks
 * happened to name their sheet the same thing, because the workscreen selects
 * a version by sheet name.
 */
export function mergedPlain(
  p: Pick<CatalogProtocol, 'plain' | 'plainByDuration'> | undefined,
): PlainTimeline | undefined {
  const map = timelinesByDuration(p)
  const durations = CATALOG_DURATIONS.filter((d) => !!map[d])
  if (!durations.length) return p?.plain
  const base = map[durations[0]] as PlainTimeline
  const seen = new Set<string>()
  const versions: PlainVersion[] = []
  const issues: PlainTimeline['issues'] = []
  for (const d of durations) {
    const t = map[d] as PlainTimeline
    const renamed = new Map<string, string>()
    for (const v of t.versions) {
      const sheet = seen.has(v.sheet) ? `${v.sheet} (${v.durationMin}m)` : v.sheet
      seen.add(sheet)
      if (sheet !== v.sheet) renamed.set(v.sheet, sheet)
      versions.push(sheet === v.sheet ? v : { ...v, sheet })
    }
    for (const i of t.issues) {
      const sheet = i.sheet ? renamed.get(i.sheet) : undefined
      issues.push(sheet ? { ...i, sheet } : i)
    }
  }
  return { ...base, versions, issues }
}

/** The saved Studio session for one time signature, falling back to the legacy
    single session ONLY when it is plausibly that duration's — a session saved
    before the split carries no duration, so it is offered to the duration that
    matches its length and to no other. */
/**
 * Has this duration's timeline been replaced since its Studio session was
 * saved? Then the session describes clips that no longer exist and the sheet
 * is the truth — but the session itself is left alone.
 */
export function studioStale(
  p: Pick<CatalogProtocol, 'studio' | 'studioByDuration' | 'plainImportedAt'> | undefined,
  duration: Duration,
): boolean {
  const session = studioFor(p, duration)
  if (!session) return false
  const imported = p?.plainImportedAt?.[duration]
  if (typeof imported !== 'number') return false
  const savedAt = typeof session.savedAt === 'number' ? session.savedAt : 0
  return imported > savedAt
}

export function studioFor(
  p: Pick<CatalogProtocol, 'studio' | 'studioByDuration'> | undefined,
  duration: Duration,
): import('../compose/types').StudioProject | undefined {
  const own = p?.studioByDuration?.[duration]
  if (own) return own
  const legacy = p?.studio
  if (!legacy) return undefined
  const len = legacy.lengthSec
  if (typeof len !== 'number' || !Number.isFinite(len)) return legacy
  const nearest = CATALOG_DURATIONS.reduce((best, d) =>
    Math.abs(d * 60 - len) < Math.abs(best * 60 - len) ? d : best, CATALOG_DURATIONS[0])
  return nearest === duration ? legacy : undefined
}

/**
 * Merge the version list: every duration already in the catalog SURVIVES, with
 * its `audioUrl` intact, and the incoming ones are added. This is the fix for
 * the overwrite — the old code rebuilt `versions` from the workbook being
 * published and dropped everything else.
 */
export function mergeVersions(
  existing: readonly ProtocolVersion[] | undefined,
  incoming: readonly Duration[],
): ProtocolVersion[] {
  const kept = new Map<Duration, ProtocolVersion>()
  for (const v of existing ?? []) kept.set(v.duration, v)
  for (const d of incoming) if (!kept.has(d)) kept.set(d, { duration: d })
  return CATALOG_DURATIONS.filter((d) => kept.has(d)).map((d) => kept.get(d) as ProtocolVersion)
}

/** The audience of an entry, tolerating rows written before the split. */
export function audienceOf(p: Pick<CatalogProtocol, 'audience' | 'family'>): Audience {
  return p.audience ?? (isLibraryFamily(p.family) ? 'library' : 'clinical')
}

/**
 * The code prefixes that are SELF-GUIDED material.
 *
 * `GL-ANX`, `GL-DEP`, `GL-BURN`, `GL-STRESS` and `GL-RESIL` are the clinical
 * families: a professional puts them in a pathway and nobody browses to
 * them. Everything the catalogue has been filled with since — `GL-CALM`,
 * `GL-FOCUS`, `GL-ENER`, `GL-GROW`, `GL-VIT`, `GL-INTRO` — is the opposite:
 * a person opens it alone, which is the whole point of it.
 *
 * Unknown prefixes stay CLINICAL on purpose. The two mistakes are not
 * symmetrical: a self-guided protocol filed as clinical is invisible, which
 * is annoying and reversible, while a clinical protocol filed as self-guided
 * is treatment material offered to somebody browsing on their own. The
 * second is the one worth being wrong about in the safe direction — and the
 * publish screen now PRINTS which way it went, so the first one stops being
 * silent, which is how the whole catalogue came to be marked clinical
 * without anyone deciding that.
 *
 * It reads `LIBRARY_FAMILIES` rather than a list of its own, because a list
 * of its own is a second place to remember: a family added to the type and
 * forgotten here would publish self-guided material that nobody can find.
 */
export const LIBRARY_CODE_PREFIXES: readonly string[] = LIBRARY_FAMILIES

/** The audience a code implies. A guess, shown to the operator, never silent. */
export function audienceFromCode(code: string | null | undefined): Audience {
  const fam = familyOfCode(code)
  return fam && isLibraryFamily(fam) ? 'library' : 'clinical'
}

/** Entries a person may browse and start on their own. */
export function libraryEntries(all: CatalogProtocol[]): CatalogProtocol[] {
  return all.filter((p) => p.enabled && audienceOf(p) === 'library')
}

/** Entries a therapist may put in a pathway. Never shown to a person browsing. */
export function clinicalEntries(all: CatalogProtocol[]): CatalogProtocol[] {
  return all.filter((p) => p.enabled && audienceOf(p) === 'clinical')
}

/** Lift the seeded domain protocols into catalog entries. */
export function seedCatalog(): CatalogProtocol[] {
  const now = Date.now()
  const clinical: CatalogProtocol[] = PROTOCOLS.map((p: Protocol) => ({
    ...p,
    enabled: true,
    source: 'seed',
    tenants: 'all',
    // No real voice assets exist yet (the player uses a synthesized bed), so
    // seed protocols are honestly marked not-yet-rendered.
    audioReady: false,
    updatedAt: now,
    audience: 'clinical',
  }))
  // the starter library: real titles, no rendered audio yet — the POs produce
  // each mixdown in the Studio and publish over these
  const library: CatalogProtocol[] = libraryProtocols().map((p) => ({
    ...p,
    enabled: true,
    source: 'seed',
    tenants: 'all',
    audioReady: false,
    updatedAt: now,
    audience: 'library',
  }))
  return [...clinical, ...library]
}

/** True when a catalog protocol is visible to a given company. */
export function protocolVisibleTo(p: CatalogProtocol, companyId: string | null): boolean {
  if (!p.enabled) return false
  if (p.tenants === 'all') return true
  return companyId != null && p.tenants.includes(companyId)
}
