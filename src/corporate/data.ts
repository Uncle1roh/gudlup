/* ============================================================================
   Corporate Dashboard — state and aggregate source

   Two halves, deliberately separated:

   · CONFIGURATION (`CorporateState`) is what the HR admin owns and edits —
     company profile, code, EAP contact, therapists, admins, notifications. It
     is persisted locally per company here; a wired build moves it behind the
     data provider unchanged, because nothing about it is employee data.

   · AGGREGATES (`buildAggregates`) are the numbers. They are DERIVED, never
     stored on this side, and every one of them is a `Cell` carrying the number
     of people behind it. In production this is one SECURITY DEFINER call that
     returns exactly these shapes; nothing employee-level can cross the
     boundary because the boundary only speaks in these types.

   The demo aggregates below are deterministic — seeded from the company id, so
   the same tenant always paints the same dashboard and a reviewer comparing
   two screenshots is comparing the UI, not noise.
   ============================================================================ */

import { fmtDate as localeDate } from '../i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDataProvider } from '../data/provider'
import { resolveCompanyCode, type Convention, type ConventionType, type EapContact } from '../data/convention'
import {
  cell,
  pct,
  type Alert,
  type Cell,
  type CorporateState,
  type EngagementData,
  type KpiSet,
  type ProfessionalSupport,
  type WellbeingData,
} from './metrics'
import { PATHWAYS } from '../data/selfuse'
import { GL_CHECK_QUESTIONS } from '../data/measures'
import { demoFixturesOn } from '../app/environment'

const KEY = 'gl.corporate'

const DAY = 86_400_000

/* ------------------------------------------------------------- tenant ----

   WHICH company this dashboard is for. It used to be nobody's: the state was
   one localStorage slot seeded with "Acme Corporation" and a code minted from
   that name (ACME-2026-9C) that no registry knew, so an HR admin who signed up
   with AURORA-2026-Z5 was shown Acme and a code that opened nothing.

   The tenant now comes from the signed-in account's company code, resolved
   through the same registry the employee door uses (`resolveCompanyCode`), so
   the company, its code, its convention type, its licences and its EAP are the
   ones that code actually opens. Each tenant keeps its own configuration slot.
   A code that is on the account but not in the registry still names the
   tenant — by the admin console's company list when that can be read, by the
   code itself otherwise — and never borrows another company's identity. Only
   an account with NO code falls back, to ACME-2026, the demo tenant the mock
   layer hands to every account that typed none. */

export interface Tenant {
  companyId: string
  name: string
  code: string
  /** ISO 3166-1 alpha-2, from the company's own record. Null for a tenant
      whose row does not carry one — the built-in demo conventions, and any
      company sold before the commercial console asked for it. */
  country: string | null
  /** PAUSED IN THE COMMERCIAL CONSOLE. Suspending a company wrote
      `companies.status` and nothing read it, so the panel opened exactly as
      before — the one control for stopping a contract did nothing. */
  paused: boolean
  conventionType: ConventionType
  licences: number
  eap: EapContact | null
  startsAt: number
  endsAt: number
}

export function tenantFromConvention(c: Convention): Tenant {
  return {
    companyId: c.companyId,
    name: c.companyName,
    code: c.code,
    /* A built-in convention carries no country of its own; the demo profile
       below still supplies one for the four tenants that have one. */
    country: null,
    /* The built-ins are the demo tenants and the pilots; their life is the
       convention's own dates, which `conventionStatus` already reads. */
    paused: false,
    conventionType: c.type,
    licences: c.licences,
    eap: c.eap,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
  }
}

/** The tenant an account with no company code sees in the demo. */
export const FALLBACK_TENANT: Tenant = (() => {
  const acme = resolveCompanyCode('ACME-2026')
  if (acme) return tenantFromConvention(acme)
  const now = Date.now()
  return {
    companyId: 'acme', name: 'Acme Corporation', code: 'ACME-2026', country: null, paused: false, conventionType: 'self-use-plus',
    licences: 250, eap: null, startsAt: now - 328 * DAY, endsAt: now + 37 * DAY,
  }
})()

/** A code on the account that the registry does not (yet) know. */
export function tenantFromCode(
  code: string,
  known?: {
    name: string
    seats: number
    country?: string | null
    status?: 'active' | 'paused'
    conventionType?: ConventionType
  } | null,
): Tenant {
  const now = Date.now()
  return {
    companyId: code,
    name: known?.name || code,
    code,
    country: known?.country ?? null,
    /* A row we could not read is NOT treated as paused: locking a company
       out of its own panel because a policy refused would be the worse
       failure of the two. */
    paused: known?.status === 'paused',
    /* WHICH CONTRACT, from the company's own row (supabase/47). This was
       hard-coded to 'self-use', so every company sold through the
       commercial console had the therapist side switched off for ever —
       whatever the contract said — and the only way to turn it on was to
       add the convention to `VITE_COMPANY_CONVENTIONS` and redeploy. A row
       written before the column still reads 'self-use', which is what
       those companies were already getting. */
    conventionType: known?.conventionType === 'self-use-plus' ? 'self-use-plus' : 'self-use',
    licences: known?.seats ?? 0,
    eap: null,
    startsAt: now,
    endsAt: now + 365 * DAY,
  }
}

/* Demo profile details for the built-in tenants. Country is an ISO region
   code, printed in the reader's language (Intl.DisplayNames). */
const DEMO_PROFILE: Record<string, { country: string; industry: string; size: string }> = {
  acme: { country: 'US', industry: 'Technology', size: '201–500' },
  aurora: { country: 'BR', industry: 'Technology', size: '201–500' },
  meridian: { country: 'BR', industry: 'Healthcare', size: '51–200' },
  nova: { country: 'IT', industry: 'Manufacturing', size: '51–200' },
  'goodloop-demo': { country: 'IT', industry: 'Technology', size: '1–50' },
}

export function defaultState(tenant: Tenant = FALLBACK_TENANT): CorporateState {
  const p = DEMO_PROFILE[tenant.companyId]
  return {
    setupDoneAt: null,
    companyId: tenant.companyId,
    profile: {
      name: tenant.name,
      /* THE COMPANY'S OWN COUNTRY FIRST. This used to be `DEMO_PROFILE`
         alone, a table of four built-in tenants — so every company sold
         through the console opened its Profile on an empty, locked Country
         field, with no way to fill it. The row carries it now
         (`admin/types.ts`), and the demo table is only the fallback for the
         four that have no row. */
      country: tenant.country || p?.country || '',
      industry: p?.industry ?? 'Other',
      size: p?.size ?? '1–50',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
    },
    conventionType: tenant.conventionType,
    licences: tenant.licences,
    companyCode: tenant.code,
    eap: tenant.eap,
    conventionStart: tenant.startsAt,
    conventionEnd: tenant.endsAt,
    admins: [],
    reports: [],
    notifications: {
      monthlyReport: true,
      quarterlyReport: true,
      renewalReminder: true,
      licenceAlert: true,
      therapistStatus: true,
    },
    /* Nobody, until somebody has. This was 75.6% of the licence count —
       so a company with 88 licences and nothing else was told that 67 of
       its people had opted into aggregate sharing, on Management and on
       Settings and in the PDF. The opt-in is a per-person consent and
       there is no aggregate of it yet; zero is the honest figure and the
       screens read it as "not enough data". */
    consented: demoFixturesOn() ? Math.round(tenant.licences * 0.756) : 0,
  }
}

export function slotKey(tenant: Tenant): string {
  return `${KEY}.${tenant.code}`
}

/** The tenant's saved configuration. What the CONTRACT fixes — name, code,
    convention type, licences, dates — always comes from the tenant, so a stale
    slot can never show another company or a code that opens nothing. */
export function loadCorporate(tenant: Tenant = FALLBACK_TENANT): CorporateState {
  const base = defaultState(tenant)
  try {
    const raw = localStorage.getItem(slotKey(tenant))
    if (!raw) return base
    const saved = JSON.parse(raw) as Partial<CorporateState>
    return {
      ...base,
      ...saved,
      companyId: base.companyId,
      companyCode: base.companyCode,
      conventionType: base.conventionType,
      licences: base.licences,
      conventionStart: base.conventionStart,
      conventionEnd: base.conventionEnd,
      profile: { ...base.profile, ...(saved.profile ?? {}), name: base.profile.name },
    }
  } catch {
    return base
  }
}

export function saveCorporate(tenant: Tenant, s: CorporateState): void {
  try { localStorage.setItem(slotKey(tenant), JSON.stringify(s)) } catch { /* private mode */ }
}

/**
 * WHAT IS THE COMPANY'S TO KEEP, out of everything the panel holds.
 *
 * The contract is not: name, country, code, licences, convention and its
 * dates are read fresh from the company row and the registry on every load,
 * and a stale copy of them here could show a tenant the wrong licence count
 * or somebody else's name. Nor are the figures the dashboard derives.
 *
 * What is left is what the company CHOSE, and it is the list below.
 */
export function persistableSettings(s: CorporateState): Record<string, unknown> {
  return {
    setupDoneAt: s.setupDoneAt,
    profile: {
      industry: s.profile.industry,
      size: s.profile.size,
      contactName: s.profile.contactName,
      contactEmail: s.profile.contactEmail,
      contactPhone: s.profile.contactPhone,
    },
    eap: s.eap,
    notifications: s.notifications,
    admins: s.admins,
  }
}

/** Lay stored settings over a state, ignoring anything that is not theirs. */
export function withSettings(base: CorporateState, saved: Record<string, unknown> | null): CorporateState {
  if (!saved || typeof saved !== 'object') return base
  const p = (saved.profile ?? {}) as Partial<CorporateState['profile']>
  return {
    ...base,
    setupDoneAt: typeof saved.setupDoneAt === 'number' ? saved.setupDoneAt : base.setupDoneAt,
    profile: {
      ...base.profile,
      industry: p.industry ?? base.profile.industry,
      size: p.size ?? base.profile.size,
      contactName: p.contactName ?? base.profile.contactName,
      contactEmail: p.contactEmail ?? base.profile.contactEmail,
      contactPhone: p.contactPhone ?? base.profile.contactPhone,
    },
    eap: (saved.eap as CorporateState['eap']) ?? base.eap,
    notifications: { ...base.notifications, ...((saved.notifications ?? {}) as object) },
    admins: Array.isArray(saved.admins) ? (saved.admins as CorporateState['admins']) : base.admins,
  }
}

export function useCorporateState(tenant: Tenant) {
  const dp = useDataProvider()
  const [slot, setSlot] = useState(() => ({ code: tenant.code, state: loadCorporate(tenant) }))
  /* A different tenant (the account's code arrived, or changed) is a
     different dashboard: swap the slot during render rather than showing one
     frame of the previous company. */
  let current = slot
  if (slot.code !== tenant.code) {
    current = { code: tenant.code, state: loadCorporate(tenant) }
    setSlot(current)
  }
  const update = useCallback((fn: (s: CorporateState) => CorporateState) => {
    setSlot((prev) => {
      const next = fn(prev.state)
      saveCorporate(tenant, next)
      /* Up as well as down. Failure is silent on purpose: the change is
         already in this browser, and a tenant whose database has not run
         the migration must still be able to use the panel. */
      void dp.saveCompanySettings(persistableSettings(next)).catch(() => undefined)
      return { code: prev.code, state: next }
    })
  }, [tenant, dp])
  useEffect(() => { saveCorporate(tenant, slot.state) }, [tenant, slot.state])

  /* ---- and the copy that is not in this browser --------------------------

     THE CONFIGURATION LIVED IN `localStorage` AND NOWHERE ELSE. That is why
     the setup wizard came back on a second device and why a company that
     had saved its crisis line found the field empty: it was never lost, it
     was never stored. The database has a row for it now
     (supabase/39-a-company-remembers-its-setup.sql) and the browser becomes
     what it should always have been — a cache, so the panel still paints
     instantly and a dead connection does not reset anybody's settings.

     Three rules, and the third is the one that matters on the day this
     ships:

       · the server's copy WINS where it has one, because another device
         may have changed it;
       · a failure changes nothing, so a tenant on an older database keeps
         working exactly as before;
       · if the server has NOTHING and this browser does, the browser's
         copy is pushed up. Whoever configured their company before this
         existed keeps their work instead of meeting the wizard one last
         time. */
  /* False only while the one round trip is in flight — and the dashboard
     must not draw the SETUP WIZARD before it lands. The three rules below
     are what stop a second device losing the configuration; this is what
     stops it being SHOWN the wizard for a fraction of a second on the way,
     which is the same complaint from the other end and the one the owner
     reported on 2026-11-23. A failure sets it true: an older database
     means the cache is the only answer there is. */
  const [loaded, setLoaded] = useState(false)
  const pulled = useRef(false)
  useEffect(() => { pulled.current = false; setLoaded(false) }, [tenant.code])
  useEffect(() => {
    if (pulled.current) return
    pulled.current = true
    let alive = true
    void dp.getCompanySettings()
      .then((saved) => {
        if (!alive) return
        if (saved && Object.keys(saved).length) {
          setSlot((prev) => ({ code: prev.code, state: withSettings(prev.state, saved) }))
          return
        }
        /* Nothing up there yet. Hand it what this browser already knows,
           but only if that is a configured company rather than a blank. */
        setSlot((prev) => {
          if (prev.state.setupDoneAt) {
            void dp.saveCompanySettings(persistableSettings(prev.state)).catch(() => undefined)
          }
          return prev
        })
      })
      .catch(() => { /* older database, or no connection: the cache stands */ })
      .finally(() => { if (alive) setLoaded(true) })
    return () => { alive = false }
  }, [dp, tenant.code])

  return { state: current.state, update, loaded }
}

/* --------------------------------------------------------- aggregates ---- */

/** Deterministic pseudo-random from a string seed, so the demo never flickers. */
function seeded(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h += 0x6d2b79f5
    let x = Math.imul(h ^ (h >>> 15), 1 | h)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function weekLabels(n: number): string[] {
  const out: string[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 7 * DAY)
    out.push(`${d.getDate()}/${d.getMonth() + 1}`)
  }
  return out
}

function monthLabels(n: number): string[] {
  const out: string[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i -= 1) {
    out.push(localeDate(new Date(now.getFullYear(), now.getMonth() - i, 1).getTime(), { month: 'short' }))
  }
  return out
}

export interface Aggregates {
  kpis: KpiSet
  engagement: EngagementData
  wellbeing: WellbeingData
  professionalSupport: ProfessionalSupport | null
  alerts: Alert[]
  /**
   * Whether there is a USAGE AGGREGATE behind this dashboard at all.
   *
   * Not the same question as k-anonymity. `suppressed(cell)` means "too few
   * people to publish this"; `hasUsageData: false` means nothing is being
   * counted yet — no sessions figure, no WHO-5, no retention, no mood, no
   * pathway ranking, because no aggregate exists to read. The screens show
   * one honest line instead of a chart drawn from nothing.
   *
   * True only on the commercial demo, which is where the fabricated numbers
   * belong and the only place they ever should have been.
   */
  hasUsageData: boolean
}

/**
 * What this dashboard can actually count about its own company.
 *
 * One number today: how many employee accounts carry the code
 * (`countCompanyEnrolled`). `null` means it could not be read — an old
 * database, a refused call — and is shown as unknown, not as zero.
 */
export interface CountedFacts {
  enrolled: number | null
}

/**
 * Build the whole dashboard's numbers for one company.
 *
 * `respondents` is what makes the k-anonymity rule real rather than decorative:
 * pass a small number (a young tenant, or one where few people opted into
 * aggregate sharing) and the suppression paths across every screen light up,
 * because each Cell carries that population with it.
 */
/**
 * The dashboard's numbers: the real ones, or the demo's.
 *
 * WHAT WENT WRONG HERE. Everything below `demoAggregates` is generated —
 * "registered" was 87% of the licence count, and sessions, retention, WHO-5,
 * the mood distribution, the pathway ranking and an "anonymous industry
 * average" came out of a hash of the company id. It ran for every company,
 * always, with no flag in front of it, so the first PO to enrol as an HR
 * admin opened a panel about a company of seventy-six people on the day they
 * had two. A reachable fixture IS the defect.
 *
 * So the generated version is now the DEMO path and nothing else reaches it.
 * A real company gets `realAggregates`: the one number the platform can
 * count, and an honest blank everywhere else.
 */
export function buildAggregates(
  state: CorporateState,
  counted: CountedFacts = { enrolled: null },
  respondents = state.consented,
): Aggregates {
  return demoFixturesOn()
    ? demoAggregates(state, respondents)
    : realAggregates(state, counted)
}

/* -------------------------------------------------------- the real one --- */

/** A figure with nobody behind it: suppressed by every reader of a `Cell`. */
const none = (): Cell => cell(0, 0)

/**
 * What the platform actually knows about one company.
 *
 * The enrolled count is real. Everything else is a cell with a population of
 * zero, which every screen already reads as "not enough data yet" — the path
 * that existed for a company too small to publish, and is now also the path
 * for a metric nothing computes. The series are empty and `hasUsageData` is
 * false, so no chart is drawn from them.
 *
 * `enrolled: null` (the count could not be read) is NOT zero: it arrives as
 * a cell with no population, so the card says unknown rather than claiming
 * nobody has signed up.
 */
export function realAggregates(state: CorporateState, counted: CountedFacts): Aggregates {
  const enrolled = counted.enrolled
  const kpis: KpiSet = {
    registered: enrolled == null ? none() : cell(enrolled, enrolled),
    /* The contractual count, outside the k-anonymity floor — see `enrolled`
       in metrics.ts for why the two are not the same field. */
    enrolled,
    licences: state.licences,
    registeredDelta: 0,
    active7: none(),
    activationPct: none(),
    weeklyActivePct: none(),
    retention30: none(),
    sessions: none(),
    sessionsPerUserWeek: none(),
    who5Avg: none(),
    glCheckAvg: none(),
    /* Null, not a number: `movement()` returns null for a missing side, so
       no trend arrow is drawn against a period nobody measured. */
    previous: { active7: null, sessions: null, who5Avg: null, glCheckAvg: null },
  }

  const engagement: EngagementData = {
    registrationSeries: [],
    activeSeries: [],
    sessionsByWeek: [],
    frequency: [],
    durationSplit: [],
    pathways: [],
  }

  const wellbeing: WellbeingData = {
    who5Series: [],
    who5Current: none(),
    who5Previous: null,
    who5Reference: { low: 50, high: 70 },
    /* The dimensions keep their labels — the panel still names what WOULD be
       measured, each reading "not enough data", which is more use to a
       sponsor than an empty card. */
    dimensions: GL_CHECK_QUESTIONS.map((q) => ({
      key: q.id, label: q.label, current: none(), previous: null,
    })),
    moodSeries: [],
    moodCurrent: null,
    moodPrevious: null,
    moodResponses: 0,
    moodRespondents: 0,
    /* No benchmark. There is no industry dataset behind this product, and
       the four rows here were four numbers somebody typed. */
    benchmark: [],
  }

  return {
    kpis,
    engagement,
    wellbeing,
    /* Never a separate figure for professionally guided use (SPN-04). */
    professionalSupport: null,
    alerts: realAlerts(state, enrolled),
    hasUsageData: false,
  }
}

/**
 * The alerts that are facts rather than figures.
 *
 * A report HR generated, the end of its own convention, its own therapist
 * invitations: all of it is this company's own configuration, which it typed
 * in. The licence-utilisation alert is kept only when the enrolled count was
 * actually read — it used to fire off the fabricated 87%, so every company
 * was told it was nearly out of licences.
 */
function realAlerts(state: CorporateState, enrolled: number | null): Alert[] {
  const now = Date.now()
  const alerts: Alert[] = []
  const latest = state.reports.find((r) => !r.viewed)
  if (latest) {
    alerts.push({ id: `a-${latest.id}`, kind: 'report', text: '{name} is ready for download', vars: { name: latest.name }, at: latest.generatedAt, action: 'Download' })
  }
  const days = Math.ceil((state.conventionEnd - now) / DAY)
  if (days <= 60) {
    alerts.push({
      id: 'a-renewal',
      kind: 'renewal',
      text: 'Your convention expires on {date} — {n} days remaining',
      vars: { date: localeDate(state.conventionEnd, { month: 'short', day: 'numeric', year: 'numeric' }), n: days },
      at: now - DAY,
      action: 'View',
    })
  }
  if (enrolled != null && state.licences > 0 && enrolled / state.licences >= 0.8) {
    alerts.push({
      id: 'a-lic',
      kind: 'licences',
      text: '{n}% of licenses are in use — consider expanding',
      vars: { n: pct(enrolled, state.licences) },
      at: now,
      action: 'View',
    })
  }
  /* No "{name} accepted your invitation". It was built from a status the
     HR admin set themselves, on a screen whose invitations were never
     sent. A therapist joining the list IS a real event and belongs here,
     but the fact lives in the database (`listCompanyTherapists`) and
     this function is synchronous; until that is wired, the Therapists
     screen is where the list is read. */
  return alerts
}

/* -------------------------------------------------------- the demo one ---

   Generated, deterministic, and reachable ONLY from a build or tab where the
   commercial team is giving a demo (`demoFixturesOn`). Read the header of
   `buildAggregates` before touching it. */

export function demoAggregates(state: CorporateState, respondents = state.consented): Aggregates {
  const rnd = seeded(state.companyId)
  const licences = state.licences
  const registered = Math.min(licences, Math.round(licences * 0.87))
  const active7 = Math.round(registered * 0.807)
  const sessions = 1284
  const n = respondents

  const kpis: KpiSet = {
    registered: cell(registered, registered),
    enrolled: registered,
    licences,
    registeredDelta: 34,
    active7: cell(active7, registered),
    activationPct: cell(84, registered),
    weeklyActivePct: cell(pct(active7, registered), registered),
    retention30: cell(71, registered),
    sessions: cell(sessions, registered),
    sessionsPerUserWeek: cell(3.2, registered),
    who5Avg: cell(63, n),
    glCheckAvg: cell(3.3, n),
    previous: { active7: Math.round(active7 * 0.94), sessions: 1157, who5Avg: 61, glCheckAvg: 3.3 },
  }

  const weeks = weekLabels(12)
  let cum = Math.round(registered * 0.62)
  const registrationSeries = weeks.map((label) => {
    cum = Math.min(registered, cum + Math.round(rnd() * 8) + 1)
    return { label, value: cum }
  })
  const activeSeries = weeks.map((label, i) => ({
    label,
    value: Math.round(registrationSeries[i].value * (0.72 + rnd() * 0.12)),
  }))

  const sessionsByWeek = weeks.map((label) => {
    const total = 80 + Math.round(rnd() * 40)
    const quick = Math.round(total * 0.46)
    const standard = Math.round(total * 0.39)
    return { label, quick, standard, deep: total - quick - standard }
  })

  const engagement: EngagementData = {
    registrationSeries,
    activeSeries,
    sessionsByWeek,
    frequency: [
      { label: '1 / week', pct: 28 },
      { label: '2–3 / week', pct: 44 },
      { label: '4–5 / week', pct: 21 },
      { label: '6+ / week', pct: 7 },
    ],
    durationSplit: [
      { label: 'Quick (6 min)', pct: 46 },
      { label: 'Standard (12 min)', pct: 39 },
      { label: 'Deep (24 min)', pct: 15 },
    ],
    pathways: [
      { name: PATHWAYS[1].name, pct: 34, n: Math.round(registered * 0.34) },
      { name: PATHWAYS[0].name, pct: 26, n: Math.round(registered * 0.26) },
      { name: PATHWAYS[2].name, pct: 19, n: Math.round(registered * 0.19) },
      { name: PATHWAYS[3].name, pct: 13, n: Math.round(registered * 0.13) },
      { name: PATHWAYS[4].name, pct: 8, n: Math.round(registered * 0.08) },
    ],
  }

  const months = monthLabels(6)
  const who5Series = months.map((label, i) => ({ label, value: 57 + i + Math.round(rnd() * 2) }))

  const dimensionValues: Record<string, { current: number; previous: number }> = {
    energy: { current: 3.4, previous: 3.1 },
    focus: { current: 3.1, previous: 3.1 },
    sleep: { current: 2.8, previous: 3.0 },
    balance: { current: 3.2, previous: 3.1 },
    motivation: { current: 3.5, previous: 3.1 },
  }

  const moodWeeks = weekLabels(8)
  const moodSeries = moodWeeks.map((label, i) => {
    const positive = 52 + i + Math.round(rnd() * 3)
    const negative = Math.max(6, 15 - i)
    return { label, positive, neutral: 100 - positive - negative, negative }
  })

  const wellbeing: WellbeingData = {
    who5Series,
    who5Current: cell(63, n),
    who5Previous: 61,
    who5Reference: { low: 50, high: 70 },
    dimensions: GL_CHECK_QUESTIONS.map((q) => ({
      key: q.id,
      label: q.label,
      current: cell(dimensionValues[q.id].current, n),
      previous: dimensionValues[q.id].previous,
    })),
    moodSeries,
    moodCurrent: { positive: 58, neutral: 31, negative: 11 },
    moodPrevious: { positive: 55, neutral: 33, negative: 12 },
    moodResponses: 612,
    moodRespondents: 143,
    benchmark: [
      { metric: 'Activation Rate', company: 84, industry: 76, unit: '%' },
      { metric: 'Weekly Active Rate', company: pct(active7, registered), industry: 68, unit: '%' },
      { metric: 'WHO-5 Average', company: 63, industry: 61, unit: '' },
      { metric: 'Sessions / User / Week', company: 3.2, industry: 2.7, unit: '' },
    ],
  }

  const now = Date.now()
  const alerts: Alert[] = []
  const latest = state.reports.find((r) => !r.viewed)
  if (latest) {
    alerts.push({ id: `a-${latest.id}`, kind: 'report', text: '{name} is ready for download', vars: { name: latest.name }, at: latest.generatedAt, action: 'Download' })
  }
  const days = Math.ceil((state.conventionEnd - now) / DAY)
  if (days <= 60) {
    alerts.push({
      id: 'a-renewal',
      kind: 'renewal',
      text: 'Your convention expires on {date} — {n} days remaining',
      vars: { date: localeDate(state.conventionEnd, { month: 'short', day: 'numeric', year: 'numeric' }), n: days },
      at: now - DAY,
      action: 'View',
    })
  }
  if (registered / licences >= 0.8) {
    alerts.push({
      id: 'a-lic',
      kind: 'licences',
      text: '{n}% of licenses are in use — consider expanding',
      vars: { n: pct(registered, licences) },
      at: now - 2 * DAY,
      action: 'View',
    })
  }
  /* No "{name} accepted your invitation". It was built from a status the
     HR admin set themselves, on a screen whose invitations were never
     sent. A therapist joining the list IS a real event and belongs here,
     but the fact lives in the database (`listCompanyTherapists`) and
     this function is synchronous; until that is wired, the Therapists
     screen is where the list is read. */

  return {
    kpis,
    engagement,
    wellbeing,
    /* Never a separate figure for professionally guided use (SPN-04). */
    professionalSupport: null,
    alerts,
    hasUsageData: true,
  }
}
