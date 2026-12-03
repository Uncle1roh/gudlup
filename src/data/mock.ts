import type { SessionRecord } from '../types/domain'
import type { CompanyTherapist, DataProvider, SessionRequest, TherapistActivationCode } from './provider'
import { SEED_HISTORY } from './seed'
import { DEMO_PATIENTS, DEMO_THERAPIST, type Patient, type Therapist } from '../b2b/data'
import { assertFullRow, seedCatalog, type CatalogProtocol } from './catalog'
import type { ExploreRail } from './rails'
import { repositioned, type Plan, type PlanItem } from './plan'
import { generateConnectionCode, type TherapistLink, type TherapistCode } from './link'
import { conventionOf } from '../admin/types'
import type { Company, AdminUser, CredentialRequest, AuditEvent } from '../admin/types'
import { normalizePromoCode, type PromoCode } from './promo'
import { sortPartnerProducts, type PartnerProduct } from './partners'
import { aggregate } from '../employer/aggregate'
import { PSYCHOSOCIAL_DIMENSIONS, OUTCOME_KEYS, type PsychosocialResponse } from '../employer/assessment'
import type { AssessmentRecord } from './assessments'
import { mergeMoods, type MoodEntry } from './measures'
import { loadMockLegal, mutateMockLegal, nextMockLegalId, wipeMockLegalPerson, dueAtFrom } from './mockLegal'
import { MIN_COHORT } from '../legal/market'
import { demoFixturesOn } from '../app/environment'
import { DEMO_CLINICIAN } from '../demo/world'
import { demoCompanyName } from '../demo/flag'
import type { DataRequest, Report } from '../legal/records'
import { MockLedger } from '../gamification/mockLedger'
import { MockBenefits } from '../gamification/mockBenefits'
import { MockChallenges } from '../gamification/mockChallenges'
import { MockCompany, DEMO_COMPANY_ID as GAM_COMPANY_ID } from '../gamification/mockCompany'
import { seedDemoHistory } from '../gamification/mockDemo'
import { CONTRACT_MULTIPLIERS } from '../gamification/economy'
import { hasConsent } from '../legal/records'
import {
  DEMO_CITY_MONTH, DEMO_MUNICIPALITIES, REGION_OF_UF, rankUnits, rollUp, searchMunicipalities as searchCities,
  type GeoScope, type GeoUnit,
} from '../gamification/geo'

/* The demo person's declared city, kept on the device like the rest of the
   demo's state. Never a location — a choice from the picker. */
const MOCK_CITY_KEY = 'gl.mock.city'
function mockCity(): string | null {
  try { return localStorage.getItem(MOCK_CITY_KEY) } catch { return null }
}
function mockGeoUnits(scope: GeoScope, period: 'month' | 'all'): GeoUnit[] {
  const cities = period === 'all'
    ? DEMO_CITY_MONTH.map((c) => ({ ...c, points: c.points * 4, minutes: c.minutes * 4, activeUsers: Math.round(c.activeUsers * 1.6) }))
    : DEMO_CITY_MONTH
  return rollUp(cities, scope, (ref) => DEMO_MUNICIPALITIES.find((m) => m.ibgeCode === ref)?.uf)
}

/* ---- what an admin edits survives a reload, in DEMO mode only -----------

   An admin opens a preview with a full page load (see admin/preview.ts), and a
   full load rebuilds this module — so an offer edited in the console was gone
   by the time the preview's Partner tab asked for it. With no backend at all
   the admin-edited stores are therefore mirrored to localStorage and read back
   here. With Supabase configured nothing is stored: the console writes to the
   live database, and a preview is meant to die with the tab. */
const DEMO_PERSIST = (() => {
  // read through the object: this module can be imported outside Vite
  const env = import.meta.env as ImportMetaEnv | undefined
  return !(env?.VITE_SUPABASE_URL && env?.VITE_SUPABASE_ANON_KEY)
})()
/* The fixtures that claim a RELATIONSHIP the signed-in person does not
   have: a company code, a therapist, and that therapist's plan. They belong
   to the commercial
   team's presentation and nowhere else, so they are off unless a
   deployment asks for them with VITE_DEMO_FIXTURES=1.

   They used to be on for everyone, which is why an account with no
   company code still met Dra. Ana Silva: `getMyCompanyCode` handed
   DEMO-2026-GL to whoever asked, that convention includes Professional
   Support, and so the therapist that a plan opens was correctly opened —
   for a person who had no plan. The app's gates were right; what they were
   reading was a lie.

   This switches off only those: the company code, the therapist link, and
   the therapist's PLAN, which is the prescription list Percurso draws. The
   demo world's sessions, offers, challenges and wallet stay — they are what
   makes a preview worth looking at, and they do not assert anything about
   who the person is. The company-scoped parts of them are filtered in the
   app by company code, which without this flag is now null. */
const DEMO_FIXTURES = demoFixturesOn()

const PERSIST_PREFIX = 'gl.mock.admin.'
function restored<T>(name: string, fallback: T): T {
  if (!DEMO_PERSIST) return fallback
  try {
    const raw = localStorage.getItem(PERSIST_PREFIX + name)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as unknown
    // a store is always a list or a map here; anything else is not ours
    return parsed && typeof parsed === 'object' ? (parsed as T) : fallback
  } catch {
    return fallback
  }
}
function persist(name: string, value: unknown): void {
  if (!DEMO_PERSIST) return
  try {
    localStorage.setItem(PERSIST_PREFIX + name, JSON.stringify(value))
  } catch {
    /* private mode or full storage: the edit still holds until the reload */
  }
}
/** An id that stays unique across reloads (the counter restarts at each load). */
const durableId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

/* Tiny simulated latency so loading states are exercised exactly as they will be
   against a real backend. Set to 0 to disable. */
const wait = (ms = 130) => new Promise<void>((r) => setTimeout(r, ms))
const delay = <T,>(value: T, ms = 130) => new Promise<T>((r) => setTimeout(() => r(value), ms))

/**
 * The demo consumer is the SAME person as this patient in the clinician roster.
 * So a self-use session completed in the B2C app surfaces in the therapist's
 * view of that patient — the B2C↔B2B bridge, demonstrated live.
 */
export const LINKED_PATIENT_ID = 'p1'

/* The pathway "Dra. Helena" wrote for the demo patient in their first session:
   three months, one session a week, her own pacing. The app did not compose
   it and cannot — this is what a therapist's plan looks like in the data. */
const DEMO_PLAN_ITEMS: PlanItem[] = [
  { id: 'pi-1', position: 0, protocolCode: 'GL-ANX 1.1', duration: 12, week: 1, note: 'Vamos começar por aqui, mesmo que só três vezes esta semana.', doneAt: Date.now() - 6 * 86_400_000 },
  { id: 'pi-2', position: 1, protocolCode: 'GL-ANX 1.1', duration: 12, week: 2, doneAt: Date.now() - 2 * 86_400_000 },
  { id: 'pi-3', position: 2, protocolCode: 'GL-ANX 1.3', duration: 12, week: 3, note: 'Esta trabalha a respiração: faça quando sentir o corpo acelerado.' },
  { id: 'pi-4', position: 3, protocolCode: 'GL-ANX 1.3', duration: 24, week: 4 },
  { id: 'pi-5', position: 4, protocolCode: 'GL-ANX 1.4', duration: 12, week: 5 },
  { id: 'pi-6', position: 5, protocolCode: 'GL-ANX 1.4', duration: 12, week: 6 },
  { id: 'pi-7', position: 6, protocolCode: 'GL-ANX 1.2', duration: 12, week: 7 },
  { id: 'pi-8', position: 7, protocolCode: 'GL-ANX 1.2', duration: 24, week: 8 },
  { id: 'pi-9', position: 8, protocolCode: 'GL-ANX 1.5', duration: 12, week: 9 },
  { id: 'pi-10', position: 9, protocolCode: 'GL-ANX 1.5', duration: 24, week: 10 },
  { id: 'pi-11', position: 10, protocolCode: 'GL-ANX 1.1', duration: 12, week: 11 },
  { id: 'pi-12', position: 11, protocolCode: 'GL-ANX 1.4', duration: 12, week: 12 },
  { id: 'pi-13', position: 12, protocolCode: 'GL-ANX 1.5', duration: 24, week: 13, note: 'Última do percurso: a gente se vê para ver juntas como foi.' },
]

const DEMO_PLAN: Plan = {
  patientId: LINKED_PATIENT_ID,
  title: 'Percorso di tre mesi — ansia',
  items: DEMO_PLAN_ITEMS,
  updatedAt: Date.now() - 6 * 86_400_000,
}

/**
 * Module-level store — ONE in-memory database shared for the whole browser
 * session, so B2C and B2B (and trips through the Studio) all see the same data.
 * Mutable on purpose: writes are reflected when screens refetch, proving the
 * seam handles writes, not just reads. Replaced wholesale by Supabase later.
 */
/* Therapist-authored pathways, keyed by patient. The demo patient starts with
   one already written, so the B2C home has a plan to follow without a round
   trip through the therapist console. */
const plans = new Map<string, Plan>([[LINKED_PATIENT_ID, DEMO_PLAN]])
const clonePlan = (p: Plan | null): Plan | null => (p ? { ...p, items: p.items.map((i) => ({ ...i })) } : null)


/* The link and the thread, in memory.

   The mock is one shared store for the whole browser session, so unlike the
   old two-localStorage arrangement the therapist console and the patient app
   genuinely read the SAME messages here — which is what makes the demo an
   honest rehearsal of the wired version rather than a mime of it. */
/* ONE CLINICIAN, not three. The person's therapist was "Dra. Ana Silva"
   here, "Dra. Ana Fontes" in the bookable directory and "Dra. Helena Costa"
   in the console's user list — so a walkthrough that moved between the
   three surfaces changed doctor twice. She is `DEMO_THERAPIST`
   (`demo/world.ts`) everywhere now. */
const link: TherapistLink = {
  patientId: LINKED_PATIENT_ID,
  therapistId: DEMO_CLINICIAN.id,
  therapistName: DEMO_CLINICIAN.name,
  crp: DEMO_CLINICIAN.registration,
  since: Date.now() - 120 * 86_400_000,
}
let therapistCodes: TherapistCode[] = [
  { code: 'GL-DEMO-CODE', label: 'Demo', active: true, createdAt: Date.now() - 86_400_000 },
]
/* No rails stored: the app's built-in shelf is what a demo shows, which is
   also what a fresh database gives a real tenant. */
let exploreRails: ExploreRail[] = restored<ExploreRail[]>('rails', [])

/* A company's therapist list, in memory. The demo company is the one the
   corporate dashboard signs in as. */
const DEMO_COMPANY_ID = 'DEMO-2026-GL'
let companyTherapists: { companyId: string; therapist: CompanyTherapist; addedAt: number }[] = []
let therapistCompanyCodes: TherapistActivationCode[] = []

let sessions: SessionRecord[] = [...SEED_HISTORY]
const patients: Patient[] = DEMO_PATIENTS.map((p) => ({
  ...p,
  b2bSessions: [...p.b2bSessions],
  b2cSessions: [...p.b2cSessions],
  notes: p.notes.map((n) => ({ ...n })),
  goals: p.goals.map((g) => ({ ...g })),
  scores: p.scores.map((s) => ({ ...s })),
  conditions: [...p.conditions],
  medications: [...p.medications],
  contraindications: [...p.contraindications],
  consents: { ...p.consents },
}))

/* --- Admin / catalog stores (same shared session-level singleton) --------- */
const DAY = 86_400_000
const nowMs = Date.now()

/* The catalogue itself is too large, and too tied to the build, to mirror
   whole. What the console changes on a seeded protocol from the list — on air
   or not, removed or not — is kept as overrides on top of the seed. */
const catalogOverrides = restored<{ enabled: Record<string, boolean>; deleted: string[] }>('catalog', { enabled: {}, deleted: [] })
let catalog: CatalogProtocol[] = seedCatalog()
  .filter((p) => !catalogOverrides.deleted.includes(p.code))
  .map((p) => (p.code in catalogOverrides.enabled ? { ...p, enabled: catalogOverrides.enabled[p.code] } : p))

/* The id IS the company code: it identifies the row, it is what an HR admin
   registers with to open the company panel, and it is what an employee types
   at sign-up. Minted in the canonical shape (data/convention.ts) — the demo
   used `c1`, which is not a string anybody could be asked to type. */
let demoTherapist: Therapist = { ...DEMO_THERAPIST }
/** The demo clinician's own row in the credential queue, so the console can
    review the submission the workspace just made. */
const DEMO_SELF_CRED = 'cr-self'

/* WHICH CONTRACT each demo company is on, and it is not decoration: a
   company can be sold the audio library on its own, and the console is where
   that is set (`admin/Companies.tsx`, supabase/47). These three rows carried
   no contract at all, so the console showed Aurora as plain Self Use while
   the registry (`data/convention.ts`) gave Aurora's employees the therapist
   side — the same thing being two different things in two places, which is
   how the code states were reported in the first place. They agree now:
   Aurora has the module, Meridian does not, and Vale is a paused contract
   that had one. */
const companies: Company[] = [
  /* The demo tenant itself, which the console did not list at all — so the
     one company whose app a demo actually shows was missing from Aziende,
     and switching its contract there (the thing to demonstrate: a customer
     who buys the library without the therapist module) changed nothing. */
  { id: 'DEMO-2026-GL', name: 'goodloop Demo', contactEmail: 'demo@goodloop.health', country: 'IT', seats: 999, activeUsers: 1, status: 'active', conventionType: 'self-use-plus', createdAt: nowMs - 120 * DAY },
  { id: 'AURORA-2026-Z5', name: 'Aurora Tech', contactEmail: 'rh@auroratech.com.br', country: 'BR', seats: 250, activeUsers: 168, status: 'active', conventionType: 'self-use-plus', createdAt: nowMs - 90 * DAY },
  { id: 'MERIDIAN-2026-WN', name: 'Meridian Saúde', contactEmail: 'pessoas@meridiansaude.com.br', country: 'BR', seats: 120, activeUsers: 74, status: 'active', conventionType: 'self-use', createdAt: nowMs - 40 * DAY },
  { id: 'VALE-2026-JL', name: 'Vale Logística', contactEmail: null, country: 'BR', seats: 500, activeUsers: 0, status: 'paused', conventionType: 'self-use-plus', createdAt: nowMs - 6 * DAY },
]

const adminUsers: AdminUser[] = [
  { id: 'u1', name: 'Dra. Helena Costa', email: 'helena@clinic.demo', role: 'therapist', active: true, createdAt: nowMs - 120 * DAY },
  { id: 'u2', name: 'Dr. Rafael Lima', email: 'rafael@clinic.demo', role: 'therapist', active: true, createdAt: nowMs - 60 * DAY },
  { id: 'u3', name: 'Camila Rocha', email: 'camila@aurora.co', role: 'hr_admin', companyId: 'AURORA-2026-Z5', active: true, createdAt: nowMs - 88 * DAY },
  { id: 'u4', name: 'Mariana Alves', email: 'mariana@aurora.co', role: 'b2c_user', companyId: 'AURORA-2026-Z5', active: true, createdAt: nowMs - 30 * DAY },
  { id: 'u5', name: 'Amministratore (tu)', email: 'admin@goodloop.app', role: 'admin', active: true, createdAt: nowMs - 200 * DAY },
  /* A personal address holding Aurora's company code without being on
     Aurora's approved list — the leak the list exists to answer, so the
     employer panel has one to show. */
  { id: 'u6', name: 'Rodrigo Dias', email: 'rodrigo.dias@gmail.com', role: 'b2c_user', companyId: 'AURORA-2026-Z5', active: true, createdAt: nowMs - 20 * DAY },
]

/* The addresses a company approves — the second gate, beside the code. Aurora
   (the company the HR console signs in as) starts with a small list so the
   panel has something to show, including one address that was turned off:
   that is the state nobody designs for and everybody hits. */
type MemberRow = {
  companyId: string; email: string; name?: string; employeeRef?: string
  enabled: boolean; addedAt: number; addedBy?: string; disabledAt?: number
}
let companyMembers: MemberRow[] = restored<MemberRow[] | null>('members', null) ?? [
  { companyId: 'AURORA-2026-Z5', email: 'mariana@aurora.co', name: 'Mariana Alves', employeeRef: 'AUR-0241', enabled: true, addedAt: nowMs - 60 * DAY, addedBy: 'camila@aurora.co' },
  { companyId: 'AURORA-2026-Z5', email: 'bruno.sa@aurora.co', name: 'Bruno Sá', employeeRef: 'AUR-0318', enabled: true, addedAt: nowMs - 60 * DAY, addedBy: 'camila@aurora.co' },
  { companyId: 'AURORA-2026-Z5', email: 'lucia.pereira@aurora.co', name: 'Lúcia Pereira', employeeRef: 'AUR-0402', enabled: true, addedAt: nowMs - 41 * DAY, addedBy: 'camila@aurora.co' },
  { companyId: 'AURORA-2026-Z5', email: 'tiago.nunes@aurora.co', name: 'Tiago Nunes', employeeRef: 'AUR-0109', enabled: false, addedAt: nowMs - 88 * DAY, addedBy: 'camila@aurora.co', disabledAt: nowMs - 9 * DAY },
  /* THE DEMO TENANT'S OWN LIST, so the closed door can be walked through.
     An employee account now needs a company code AND an address that
     company approved (`auth/signupPolicy.ts`, supabase/48) — a company
     with an empty list enrols nobody, by design. Without these rows the
     mock layer refused every sign-up, including the commercial demo and a
     developer opening the app on their own machine, and the gate would
     have looked like a bug rather than the feature it is. */
  { companyId: 'DEMO-2026-GL', email: 'demo@goodloop.app', name: 'Demo', enabled: true, addedAt: nowMs - 30 * DAY, addedBy: 'rh@goodloop.app' },
  { companyId: 'DEMO-2026-GL', email: 'maria@goodloop.app', name: 'Maria', enabled: true, addedAt: nowMs - 30 * DAY, addedBy: 'rh@goodloop.app' },
]

/** Accounts holding a company code that the approved list does not name —
    what a leaked code actually cost. The console only ever sees the count. */
function unlistedFor(cid: string): AdminUser[] {
  return adminUsers.filter((u) =>
    u.role === 'b2c_user' && u.companyId?.toUpperCase() === cid
    && !companyMembers.some((m) =>
      m.companyId.toUpperCase() === cid && m.enabled && m.email === u.email.toLowerCase()))
}

let promoCodes: PromoCode[] = restored<PromoCode[] | null>('promo', null) ?? [
  { code: 'BENVENUTO10', discountPct: 10, createdAt: nowMs - 12 * DAY, createdBy: 'admin@goodloop.app', uses: 3 },
  { code: 'LANCIO2026', discountPct: 25, createdAt: nowMs - 3 * DAY, createdBy: 'admin@goodloop.app', uses: 0 },
]

/* Demo offers — invented brands, so a walkthrough on fixtures is never
   mistaken for a real partnership. */
let partnerProducts: PartnerProduct[] = restored<PartnerProduct[] | null>('partners', null) ?? [
  { id: 'pp-1', partner: 'Studio Respiro', title: 'Abbonamento yoga mensile', description: 'Lezioni illimitate di hatha e yin yoga in tutte le sedi.', discount: '-20%', promoCode: 'GOODLOOP20', url: 'https://example.com/yoga', active: true, position: 0, createdAt: nowMs - 10 * DAY },
  { id: 'pp-2', partner: 'Tisaneria Quiete', title: 'Box tisane della sera', description: 'Sei miscele senza teina, spedizione inclusa.', discount: '1 box in omaggio', url: 'https://example.com/tisane', active: true, position: 1, createdAt: nowMs - 5 * DAY },
  { id: 'pp-3', partner: 'Cuffie Nove', title: 'Cuffie over-ear', description: 'In preparazione — non ancora visibile.', discount: '-15%', active: false, position: 2, createdAt: nowMs - 1 * DAY },
]

let credentialRequests: CredentialRequest[] = [
  { id: 'cr1', name: 'Dr. Paulo Mendes', email: 'paulo@clinic.demo', crp: 'CRP 06/98211', submittedAt: nowMs - 20 * 3_600_000, status: 'pending',
    documents: [{ path: 'demo/cr1/albo.pdf', name: 'iscrizione-albo.pdf', sizeBytes: 412_000, at: nowMs - 20 * 3_600_000 }] },
  { id: 'cr2', name: 'Dra. Sofia Ribeiro', email: 'sofia@clinic.demo', crp: 'CRP 05/33740', submittedAt: nowMs - 2 * DAY, status: 'pending',
    documents: [
      { path: 'demo/cr2/albo.pdf', name: 'certificato-albo.pdf', sizeBytes: 388_000, at: nowMs - 2 * DAY },
      { path: 'demo/cr2/laurea.jpg', name: 'laurea.jpg', sizeBytes: 1_240_000, at: nowMs - 2 * DAY },
    ] },
  { id: 'cr3', name: 'Dr. André Souza', email: 'andre@clinic.demo', crp: 'CRP 04/12345', submittedAt: nowMs - 5 * DAY, status: 'approved', decidedAt: nowMs - 4 * DAY,
    documents: [{ path: 'demo/cr3/albo.pdf', name: 'albo-04-12345.pdf', sizeBytes: 401_000, at: nowMs - 5 * DAY }] },
]

let auditEvents: AuditEvent[] = [
  { id: 'a1', at: nowMs - 4 * DAY, actor: 'admin@goodloop.app', action: 'credential.approved', target: 'Dr. André Souza', detail: 'CRP 04/12345' },
  { id: 'a2', at: nowMs - 6 * DAY, actor: 'admin@goodloop.app', action: 'company.created', target: 'Vale Logística' },
]

let seq = 100
const nextId = (prefix: string) => `${prefix}-${++seq}`

/* --- NR-1: a seeded population of individual responses, aggregated on demand ---
   Aggregate-only by construction downstream; here we hold anonymised per-person
   rows (as a real backend would, gated on the aggregate-reporting consent) so
   the employer report is COMPUTED, not hardcoded — and a freshly submitted
   assessment actually shifts the numbers. Deterministic PRNG → stable across
   reloads. Two small teams sit below k=5 to exercise suppression. */
const NR1_COMPANY = 'Aurora Tech'
const NR1_ELIGIBLE = 150
const NR1_K = 5

function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DIM_PROB: Record<string, { high: number; mod: number }> = {
  demands: { high: 0.28, mod: 0.38 }, pace: { high: 0.26, mod: 0.37 }, balance: { high: 0.25, mod: 0.36 },
  recognition: { high: 0.16, mod: 0.34 }, support_mgr: { high: 0.12, mod: 0.30 }, control: { high: 0.10, mod: 0.26 },
  role: { high: 0.075, mod: 0.23 }, relationships: { high: 0.075, mod: 0.20 },
}
const OUT_PROB: Record<string, number> = { stress: 0.30, anxiety: 0.23, burnout: 0.19 }
const TEAM_COUNTS: Record<string, number> = { Engineering: 52, Sales: 28, 'Customer Support': 22, Product: 12, People: 4, Finance: 3 }
// each cycle improves (earlier periods carry more high-risk)
const PERIODS: { period: string; factor: number }[] = [
  { period: 'Q3 2025', factor: 1.35 }, { period: 'Q4 2025', factor: 1.18 },
  { period: 'Q1 2026', factor: 1.05 }, { period: 'Q2 2026', factor: 0.95 },
]

function buildPopulation(): PsychosocialResponse[] {
  const rnd = mulberry32(0x600d100)
  const out: PsychosocialResponse[] = []
  for (const { period, factor } of PERIODS) {
    for (const [team, count] of Object.entries(TEAM_COUNTS)) {
      for (let i = 0; i < count; i++) {
        const dims: Record<string, 'low' | 'moderate' | 'high'> = {}
        for (const d of PSYCHOSOCIAL_DIMENSIONS) {
          const p = DIM_PROB[d.key]
          const pHigh = Math.min(0.9, p.high * factor)
          const r = rnd()
          dims[d.key] = r < pHigh ? 'high' : r < pHigh + p.mod ? 'moderate' : 'low'
        }
        const outcomes = { stress: false, anxiety: false, burnout: false }
        for (const k of OUTCOME_KEYS) outcomes[k] = rnd() < Math.min(0.9, OUT_PROB[k] * factor)
        out.push({ team, period, dims, outcomes, at: nowMs })
      }
    }
  }
  return out
}

let psychosocialResponses: PsychosocialResponse[] = buildPopulation()

/* Clinical assessments. Empty to start: a demo that opens with somebody
   else's DASS-21 already in it is showing a score nobody took. */
const assessmentRows: AssessmentRecord[] = []

/* The mood calendar's readings. Also empty to start, for the same reason —
   and in a walkthrough they are seeded by `admin/preview.ts` into the local
   record, not here, because the demo's Mariana has a month of them. */
let moodRows: MoodEntry[] = []

/* What a company has configured about itself, in a demo. */
let companySettings: Record<string, unknown> | null = null

/* And what the person in a demo has chosen. */
let mySettings: Record<string, unknown> | null = null

/* B2C→therapist intake queue (one seeded open request so the roster demo shows it) */
let sessionRequests: SessionRequest[] = [
  { id: 'sr1', requesterName: 'Mariana Alves', requesterEmail: 'mariana@aurora.co', company: 'Aurora Tech', note: 'Ansiedade no trabalho', status: 'open', createdAt: nowMs - 2 * 3_600_000 },
]
/* The name a booking stores is the name of the therapist it was made with.
   It used to be 'Dr. Rafael Lima' for anyone who was not th-demo, so a
   booking with Dr. Ana Silva (the Self Use app's th-silva) came back under
   somebody else's name. */
const MOCK_THERAPIST_NAMES: Record<string, string> = {
  [DEMO_CLINICIAN.id]: DEMO_CLINICIAN.name,
  'th-demo': 'Dra. Ana Fontes',
  'th-demo-2': 'Dr. Rafael Lima',
  // the Self Use app's bookable therapist (selfuse/therapyStore DEMO_THERAPISTS)
  'th-silva': 'Dr. Ana Silva',
}
function mockTherapistName(therapistId: string): string {
  return MOCK_THERAPIST_NAMES[therapistId]
    ?? (therapistId === link.therapistId ? link.therapistName : therapistId)
}

const NR1_CURRENT_PERIOD = PERIODS[PERIODS.length - 1].period

/* The gamification demo's state (docs/gamification/SPEC.md): one per page
   load, like the rest of this module's fixtures, so a plan changed in the
   console, a tag switched off by HR and a session in the app all see the
   same company while the demo moves between surfaces. */
let gamState: { ledger: MockLedger; benefits: MockBenefits; challenges: MockChallenges; company: MockCompany } | null = null
function gamification(history: boolean) {
  if (!gamState) {
    const ledger = new MockLedger()
    const benefits = new MockBenefits(ledger)
    const challenges = new MockChallenges(ledger, benefits)
    /* The employer behind the multiplier and the company challenge is the
       one the demo is about — the prospect's own name while a demo is being
       given, and `Aurora Tech` otherwise, which is the name the companies
       list carried anyway (`demo/flag.ts`). */
    const company = new MockCompany(ledger, benefits, challenges, demoCompanyName())
    gamState = { ledger, benefits, challenges, company }
    /* A lived-in walkthrough: three weeks of listening, a city chosen, one
       benefit redeemed (src/gamification/mockDemo.ts). Demo data only — the
       live database never carries any of it. */
    if (history) {
      seedDemoHistory(ledger, benefits)
      try { if (!localStorage.getItem(MOCK_CITY_KEY)) localStorage.setItem(MOCK_CITY_KEY, '3550308') } catch { /* fine */ }
      if (!loadMockLegal().consents.some((c) => c.purpose === 'geo_ranking')) {
        mutateMockLegal((st) => {
          st.consents = [...st.consents, {
            id: nextMockLegalId('cns'), profileId: st.profile.id, purpose: 'geo_ranking', granted: true,
            wording: 'Participar dos rankings — demonstração', locale: 'pt-BR', channel: 'app', at: Date.now() - 20 * 86_400_000,
          }]
        })
      }
    }
  }
  return gamState
}

/** `gamificationHistory: false` starts the demo person with no history —
    for the proofs in tools/, which build their own. */
export function createMockProvider(opts: { gamificationHistory?: boolean } = {}): DataProvider {
  const { ledger, benefits, challenges, company } = gamification(opts.gamificationHistory !== false)
  return {
    // --- B2C ---
    /* ---- scheduling (localStorage-backed demo) ---- */
    /* Two people who do not exist, bookable for a video session. That is a
       fixture claiming a relationship as much as the therapist link is, and
       it was the one that was never switched off: with a company code left
       in the browser by an older build, the Therapy tab offered them to
       somebody with no plan. */
    listAvailableTherapists: async () => (DEMO_FIXTURES
      ? [
          { id: DEMO_CLINICIAN.id, name: DEMO_CLINICIAN.name, avatarUrl: null },
          { id: 'th-demo-2', name: 'Dr. Rafael Lima', avatarUrl: null },
        ]
      : []),
    getTherapistAvailability: async (therapistId: string) => {
      try {
        const raw = localStorage.getItem(`gl.mock.avail.${therapistId}`)
        if (raw) return JSON.parse(raw)
      } catch { /* fine */ }
      // demo default: Mon–Fri 09:00 / 14:00 / 16:00
      return [1, 2, 3, 4, 5].flatMap((weekday) => ['09:00', '14:00', '16:00'].map((hhmm) => ({ weekday, hhmm })))
    },
    listBookedTimes: async (therapistId: string) => {
      try { return JSON.parse(localStorage.getItem(`gl.mock.booked.${therapistId}`) ?? '[]') } catch { return [] }
    },
    bookAppointment: async (therapistId: string, startsAtMs: number) => {
      const key = `gl.mock.booked.${therapistId}`
      let booked: number[] = []
      try { booked = JSON.parse(localStorage.getItem(key) ?? '[]') } catch { /* fine */ }
      if (booked.includes(startsAtMs)) throw new Error('That time was just taken — pick another slot.')
      booked.push(startsAtMs)
      const appt = { id: `ap-${Date.now()}`, therapistId, therapistName: mockTherapistName(therapistId), patientName: 'You', profileId: 'me', startsAtMs, durationMin: 50, status: 'booked' as const }
      try {
        localStorage.setItem(key, JSON.stringify(booked))
        localStorage.setItem('gl.mock.myappt', JSON.stringify(appt))
        const mine = JSON.parse(localStorage.getItem('gl.mock.thappts') ?? '[]')
        mine.push(appt)
        localStorage.setItem('gl.mock.thappts', JSON.stringify(mine))
      } catch { /* fine */ }
      await wait()
      return appt
    },
    getMyAppointment: async () => {
      try {
        const raw = localStorage.getItem('gl.mock.myappt')
        if (!raw) return null
        const a = JSON.parse(raw)
        if (a.status !== 'booked' || Date.now() > a.startsAtMs + a.durationMin * 60000) return null
        return a
      } catch { return null }
    },
    cancelAppointment: async (id: string) => {
      try {
        const raw = localStorage.getItem('gl.mock.myappt')
        if (raw) {
          const a = JSON.parse(raw)
          if (a.id === id) localStorage.removeItem('gl.mock.myappt')
        }
        const mine = (JSON.parse(localStorage.getItem('gl.mock.thappts') ?? '[]') as { id: string }[]).filter((x) => x.id !== id)
        localStorage.setItem('gl.mock.thappts', JSON.stringify(mine))
      } catch { /* fine */ }
    },
    getMyAvailability: async () => {
      try { return JSON.parse(localStorage.getItem('gl.mock.avail.me') ?? '[]') } catch { return [] }
    },
    setMyAvailability: async (slots) => {
      try { localStorage.setItem('gl.mock.avail.me', JSON.stringify(slots)); localStorage.setItem('gl.mock.avail.th-demo', JSON.stringify(slots)) } catch { /* fine */ }
    },
    listMyAppointments: async () => {
      try {
        return (JSON.parse(localStorage.getItem('gl.mock.thappts') ?? '[]') as any[])
          .filter((a) => a.status === 'booked' && Date.now() < a.startsAtMs + a.durationMin * 60000)
          .sort((a, b) => a.startsAtMs - b.startsAtMs)
      } catch { return [] }
    },
    patientForAppointment: async (a) => {
      const existing = patients.find((p) => p.name === (a.patientName ?? 'You'))
      if (existing) return existing.id
      const id = `pt-${Date.now()}`
      patients.push({ ...patients[0], id, name: a.patientName ?? 'You' })
      return id
    },

    getMyAvatarUrl: async () => {
      try { return localStorage.getItem('gl.mock.avatar') } catch { return null }
    },
    setMyAvatar: async (blob: Blob) => {
      const url: string = await new Promise((res, rej) => {
        const r = new FileReader()
        r.onload = () => res(r.result as string)
        r.onerror = () => rej(new Error('read failed'))
        r.readAsDataURL(blob)
      })
      try { localStorage.setItem('gl.mock.avatar', url) } catch { /* private mode */ }
      return url
    },
    listSessions: () => delay(sessions.filter((s) => s.completed ?? !!s.completedAt)),
    recordSession: async (rec) => {
      sessions = [...sessions, rec]
      // the trigger's job on the server: credit Points and Loops (SPEC §2)
      ledger.creditSession(rec)
      if (!(rec.completed ?? !!rec.completedAt)) { await wait(); return }
      // bridge the self-use session into the linked patient's record (B2C↔B2B)
      const linked = patients.find((p) => p.id === LINKED_PATIENT_ID)
      if (linked) {
        linked.b2cSessions = [
          ...linked.b2cSessions,
          {
            date: rec.completedAt ?? rec.startedAt,
            protocolCode: rec.protocolCode,
            duration: rec.duration,
            vasPre: rec.vasPre?.vas ?? 0,
            vasPost: rec.vasPost?.vas ?? 0,
          },
        ]
        linked.b2cInactiveDays = 0
      }
      await wait()
    },

    /* A plan is what a named professional wrote for a named patient, which
       makes it the third fixture that claims a relationship the signed-in
       person does not have — the same class as the company code and the
       therapist link above. It handed `LINKED_PATIENT_ID`'s prescriptions
       to whoever asked, so Percurso arrived full for an account with no
       therapist to have filled it. */
    getMyPlan: () => delay(DEMO_FIXTURES ? clonePlan(plans.get(LINKED_PATIENT_ID) ?? null) : null),
    markPlanItemDone: async (itemId) => {
      for (const plan of plans.values()) {
        const item = plan.items.find((i) => i.id === itemId)
        if (item) { item.doneAt = Date.now(); plan.updatedAt = Date.now() }
      }
      await wait()
    },

    // --- B2B ---
    /* The demo clinician is approved, so a demo opens on the workspace rather
       than on a review that nobody is going to perform. Submitting from the
       credentials screen still works and still sends it back to pending, which
       is the state a tester needs to be able to see. */
    getTherapist: () => delay(demoTherapist),
    submitCredentials: async (crp, documents) => {
      demoTherapist = { ...demoTherapist, crp: crp.trim() || demoTherapist.crp, documents, status: 'pending', reason: undefined }
      /* And into the queue the admin console reviews, so a demo can walk the
         whole loop: submit here, approve over there, come back approved. */
      const row = {
        id: DEMO_SELF_CRED, name: demoTherapist.name, email: 'helena@clinic.demo',
        crp: demoTherapist.crp, documents, submittedAt: Date.now(), status: 'pending' as const,
      }
      credentialRequests = [row, ...credentialRequests.filter((r) => r.id !== DEMO_SELF_CRED)]
      await wait()
    },
    listPatients: () => delay(patients),
    getPlan: (patientId) => delay(clonePlan(plans.get(patientId) ?? null)),
    savePlan: async (patientId, items, title) => {
      plans.set(patientId, {
        patientId,
        title,
        items: repositioned(items).map((i, n) => ({ ...i, id: i.id.startsWith('new-') ? `pi-${Date.now()}-${n}` : i.id })),
        updatedAt: Date.now(),
      })
      await wait()
    },
    requestSession: async (note) => {
      sessionRequests.push({ id: `sr-${Date.now()}`, requesterName: 'You', note, company: NR1_COMPANY, status: 'open', createdAt: Date.now() })
      await wait()
    },
    getMySessionRequest: () => delay(sessionRequests.find((r) => r.requesterName === 'You') ?? null),
    listSessionRequests: () => delay(sessionRequests.map((r) => ({ ...r }))),
    acceptSessionRequest: async (requestId) => {
      const req = sessionRequests.find((r) => r.id === requestId && r.status === 'open')
      if (!req) throw new Error('Request already accepted')
      const id = `p-${Date.now()}`
      patients.push({
        id, name: req.requesterName, age: 0, sex: 'F', reason: req.note ?? '',
        conditions: [], medications: [], contraindications: [],
        goals: [], scores: [], b2bSessions: [], b2cSessions: [],        clinicalNotes: '', notes: [], vasTrend: 'stable',        consents: { therapy: true, sharing: false, aggregates: false },
      })
      req.status = 'claimed'
      await wait()
      return id
    },
    createPatient: async (name) => {
      const id = `p-${Date.now()}`
      patients.push({
        id, name, age: 0, sex: 'F', reason: '',
        conditions: [], medications: [], contraindications: [],
        goals: [], scores: [], b2bSessions: [], b2cSessions: [],        clinicalNotes: '', notes: [], vasTrend: 'stable',        consents: { therapy: true, sharing: false, aggregates: false },
      })
      await wait()
      return id
    },
    getPatient: (id) => delay(patients.find((p) => p.id === id)),
    recordB2bSession: async (patientId, session) => {
      const p = patients.find((x) => x.id === patientId)
      if (p) {
        p.b2bSessions = [...p.b2bSessions, session]
        p.lastSessionAt = session.date
      }
      await wait()
    },
    updatePatient: async (patientId, patch) => {
      const p = patients.find((x) => x.id === patientId)
      if (p) Object.assign(p, patch)
      await wait()
    },
    addPatientNote: async (patientId, text) => {
      const p = patients.find((x) => x.id === patientId)
      if (p) p.notes = [...p.notes, { id: nextId('note'), at: Date.now(), text }]
      await wait()
    },
    updatePatientNote: async (patientId, noteId, text) => {
      const p = patients.find((x) => x.id === patientId)
      if (p) p.notes = p.notes.map((n) => (n.id === noteId ? { ...n, text, editedAt: Date.now() } : n))
      await wait()
    },
    deletePatientNote: async (patientId, noteId) => {
      const p = patients.find((x) => x.id === patientId)
      if (p) p.notes = p.notes.filter((n) => n.id !== noteId)
      await wait()
    },

    // --- the therapist ↔ patient link ---
    /* The demo tenant, so an account that types no code at all still shows
       the full app — Professional Support included. Typing a code at sign-up
       overrides this: NOVA-2026 is the without-Professional-Support state. */
    getMyCompanyCode: () => delay((DEMO_FIXTURES ? 'DEMO-2026-GL' : null) as string | null),
    getMyAddressedAs: async () => {
      try { const v = localStorage.getItem('gl.mock.addressedAs'); return v === 'm' || v === 'f' ? v : null } catch { return null }
    },
    setMyAddressedAs: async (to: 'm' | 'f') => {
      try { localStorage.setItem('gl.mock.addressedAs', to) } catch { /* private mode */ }
      await wait()
    },
    getMyTherapistLink: () => delay(DEMO_FIXTURES ? { ...link } : null),
    redeemTherapistCode: async (code: string) => {
      await wait()
      const known = therapistCodes.find((c) => c.active && c.code.toUpperCase() === code.trim().toUpperCase())
      if (!known) throw new Error('CODE_UNKNOWN')
      return { ...link }
    },
    listMyTherapistCodes: () => delay(therapistCodes.map((c) => ({ ...c }))),
    createTherapistCode: async (label?: string) => {
      await wait()
      const made: TherapistCode = { code: generateConnectionCode(), label, active: true, createdAt: Date.now() }
      therapistCodes = [made, ...therapistCodes]
      return { ...made }
    },
    deactivateTherapistCode: async (code: string) => {
      await wait()
      therapistCodes = therapistCodes.map((c) => (c.code === code ? { ...c, active: false } : c))
    },

    // --- Protocol catalog ---
    /* No split here, and deliberately: the fixtures are in memory, so there
       is nothing to save by not reading. They are NOT marked `light` either
       — a mock row carries everything it has, and the demo must be able to
       save one. */
    listProtocols: () => delay(catalog.map((p) => ({ ...p }))),
    listProtocolsFull: () => delay(catalog.map((p) => ({ ...p }))),
    findProtocol: async (code) => {
      const one = catalog.find((p) => p.code === code)
      return delay(one ? { ...one } : undefined)
    },
    saveProtocol: async (p) => {
      /* The same refusal the live provider makes, so a caller that would
         blank a timeline fails in development too (data/catalog.ts). */
      assertFullRow(p)
      const i = catalog.findIndex((x) => x.code === p.code)
      const next = { ...p, updatedAt: Date.now() }
      catalog = i >= 0 ? catalog.map((x, j) => (j === i ? next : x)) : [...catalog, next]
      if (p.code in catalogOverrides.enabled || catalogOverrides.deleted.includes(p.code)) {
        catalogOverrides.enabled[p.code] = next.enabled
        catalogOverrides.deleted = catalogOverrides.deleted.filter((c) => c !== p.code)
        persist('catalog', catalogOverrides)
      }
      await wait()
    },
    setProtocolEnabled: async (code, enabled) => {
      catalog = catalog.map((p) => (p.code === code ? { ...p, enabled, updatedAt: Date.now() } : p))
      catalogOverrides.enabled[code] = enabled
      persist('catalog', catalogOverrides)
      await wait()
    },
    deleteProtocol: async (code) => {
      catalog = catalog.filter((p) => p.code !== code)
      if (!catalogOverrides.deleted.includes(code)) catalogOverrides.deleted.push(code)
      delete catalogOverrides.enabled[code]
      persist('catalog', catalogOverrides)
      await wait()
    },

    // --- Credentialing queue ---
    listCredentialRequests: () => delay(credentialRequests.map((r) => ({ ...r }))),
    /* --- a company's therapists (demo: in memory) --- */
    listCompanyTherapists: async (companyId) => {
      await wait()
      const cid = companyId ?? DEMO_COMPANY_ID
      return companyTherapists.filter((r) => r.companyId === cid).map((r) => ({ ...r.therapist, addedAt: r.addedAt }))
    },
    removeCompanyTherapist: async (therapistId, companyId) => {
      await wait()
      const cid = companyId ?? DEMO_COMPANY_ID
      companyTherapists = companyTherapists.filter((r) => !(r.companyId === cid && r.therapist.id === therapistId))
    },
    listCompanyTherapistCodes: async (companyId) => {
      await wait()
      const cid = companyId ?? DEMO_COMPANY_ID
      return therapistCompanyCodes.filter((c) => c.companyId === cid).map((c) => ({ ...c }))
    },
    createCompanyTherapistCode: async (companyId, createdBy) => {
      await wait()
      const cid = companyId ?? DEMO_COMPANY_ID
      const code = {
        code: `${cid.split('-')[0].toUpperCase()}-TH-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        companyId: cid,
        createdAt: Date.now(),
        createdBy,
      }
      therapistCompanyCodes = [code, ...therapistCompanyCodes]
      return { ...code }
    },
    revokeCompanyTherapistCode: async (code) => {
      await wait()
      therapistCompanyCodes = therapistCompanyCodes.map((c) => (c.code === code ? { ...c, revokedAt: Date.now() } : c))
    },
    redeemCompanyTherapistCode: async (code) => {
      await wait()
      const hit = therapistCompanyCodes.find((c) => c.code.toUpperCase() === code.trim().toUpperCase())
      if (!hit) return { ok: false as const, reason: 'unknown' as const }
      if (hit.revokedAt) return { ok: false as const, reason: 'revoked' as const }
      const me: CompanyTherapist = {
        id: 'demo-therapist', name: demoTherapist.name, crp: demoTherapist.crp,
        status: demoTherapist.status, addedAt: Date.now(),
      }
      if (hit.usedAt && hit.usedBy !== me.id) return { ok: false as const, reason: 'already-used' as const }
      /* A SECOND CODE FROM A COMPANY THEY ARE ALREADY ON (supabase/50). The
         list is keyed on (company, therapist), so this never made a second
         row — it marked the code used and said "done", which on the company's
         own screen reads as the same person registering twice and costs them
         a code they could have given to somebody else. Their own code,
         re-entered, is idempotent and still answers OK. */
      if (hit.usedBy !== me.id
          && companyTherapists.some((r) => r.companyId === hit.companyId && r.therapist.id === me.id)) {
        return { ok: false as const, reason: 'already-on-list' as const }
      }
      therapistCompanyCodes = therapistCompanyCodes.map((c) =>
        c.code === hit.code ? { ...c, usedBy: me.id, usedByName: me.name, usedAt: Date.now() } : c)
      if (!companyTherapists.some((r) => r.companyId === hit.companyId && r.therapist.id === me.id)) {
        companyTherapists = [...companyTherapists, { companyId: hit.companyId, therapist: me, addedAt: Date.now() }]
      }
      return { ok: true as const, companyId: hit.companyId }
    },
    /* The demo clinician's own lists. A therapist may attend more than one
       company, so this is a list and not a field. */
    listMyTherapistCompanies: async () => {
      await wait()
      return companyTherapists
        .filter((r) => r.therapist.id === 'demo-therapist')
        .map((r) => ({ companyId: r.companyId, addedAt: r.addedAt }))
    },

    /* --- a company's approved addresses (demo: in memory, persisted) --- */
    listCompanyMembers: async (companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      return companyMembers
        .filter((m) => m.companyId.toUpperCase() === cid)
        .sort((a, b) => a.email.localeCompare(b.email))
        .map(({ companyId: _c, ...rest }) => ({ ...rest }))
    },
    addCompanyMembers: async (rows, companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      let n = 0
      for (const r of rows) {
        const email = r.email.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue
        const at = companyMembers.findIndex((m) => m.companyId.toUpperCase() === cid && m.email === email)
        if (at >= 0) {
          /* Enabled is NOT touched: re-importing last year's spreadsheet must
             never quietly re-admit somebody HR turned off. */
          companyMembers[at] = {
            ...companyMembers[at],
            name: r.name?.trim() || companyMembers[at].name,
            employeeRef: r.employeeRef?.trim() || companyMembers[at].employeeRef,
          }
        } else {
          companyMembers = [...companyMembers, {
            companyId: cid, email, name: r.name?.trim() || undefined,
            employeeRef: r.employeeRef?.trim() || undefined, enabled: true, addedAt: Date.now(),
          }]
        }
        n += 1
      }
      persist('members', companyMembers)
      return n
    },
    setCompanyMemberAccess: async (email, enabled, companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      const addr = email.trim().toLowerCase()
      companyMembers = companyMembers.map((m) =>
        m.companyId.toUpperCase() === cid && m.email === addr
          ? { ...m, enabled, disabledAt: enabled ? undefined : Date.now() }
          : m)
      persist('members', companyMembers)
      /* The live account follows in the same breath — in the wired build this
         is one transaction, and a demo where the switch moved but the account
         kept the convention would be a demo of the bug. */
      for (const u of adminUsers) {
        if (u.email.toLowerCase() !== addr || u.role !== 'b2c_user') continue
        if (!enabled && u.companyId?.toUpperCase() === cid) u.companyId = undefined
        if (enabled && !u.companyId) u.companyId = cid
      }
    },
    removeCompanyMember: async (email, companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      const addr = email.trim().toLowerCase()
      companyMembers = companyMembers.filter((m) => !(m.companyId.toUpperCase() === cid && m.email === addr))
      persist('members', companyMembers)
      for (const u of adminUsers) {
        if (u.email.toLowerCase() === addr && u.role === 'b2c_user' && u.companyId?.toUpperCase() === cid) u.companyId = undefined
      }
    },
    /* THE CONTRACT ON THIS ACCOUNT'S COMPANY ROW, as the database answers it
       through `my_convention` (supabase/47).

       Read from the demo company list, so that changing a company's contract
       in Admin → Aziende changes what its employees' app offers — which is
       the thing being demonstrated. "My company" here is whatever
       `getMyCompanyCode` says, which is the demo tenant with fixtures on and
       nothing without them.

       Null is not "no contract": `conventionFor` treats it as no answer and
       falls back to the registry, which is where every demo tenant's
       convention is declared (`data/convention.ts`). That is what lets a
       demo show both halves — DEMO-2026-GL has the therapist side,
       MERIDIAN-2026-WN is the audio library alone. */
    getMyConvention: async () => {
      await wait()
      const code = DEMO_FIXTURES ? DEMO_COMPANY_ID : null
      if (!code) return null
      const co = companies.find((c) => c.id.toUpperCase() === code.toUpperCase())
      if (!co) return null
      return {
        name: co.name,
        conventionType: conventionOf(co),
        seats: co.seats,
        active: co.status === 'active',
      }
    },
    countUnlistedMembers: async (companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      return unlistedFor(cid).length
    },
    /* The accounts that really carry the code, counted the same way the
       database function does: active employees, not the employer's own
       staff. Without fixtures this is usually 0, which is the honest answer
       and the point — the dashboard then says it has nothing to show. */
    countCompanyEnrolled: async (companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      return adminUsers.filter((u) =>
        u.role === 'b2c_user' && u.active !== false && u.companyId?.toUpperCase() === cid).length
    },
    revokeUnlistedMembers: async (companyId) => {
      await wait()
      const cid = (companyId ?? DEMO_COMPANY_ID).toUpperCase()
      const hit = unlistedFor(cid)
      for (const u of hit) u.companyId = undefined
      return hit.length
    },
    checkCompanyEmail: async (companyCode, email) => {
      await wait(60)
      const cid = companyCode.trim().toUpperCase()
      if (!cid) return 'no-company' as const
      const roster = companyMembers.filter((m) => m.companyId.toUpperCase() === cid)
      if (!roster.length) return 'no-roster' as const
      const addr = email.trim().toLowerCase()
      return roster.some((m) => m.email === addr && m.enabled) ? ('ok' as const) : ('denied' as const)
    },

    /* `i18n` is copied with the slugs: the editor holds the same shape it
       edits, and a store that handed out its own objects would be changed
       by somebody typing. */
    listExploreRails: async () => { await wait(); return exploreRails.map((r) => ({ ...r, slugs: [...r.slugs], i18n: r.i18n ? { ...r.i18n } : undefined })) },
    /* The fixtures have no cross-user history to count, and inventing a
       chart would make the demo look like it had real usage behind it. */
    topSessions: async () => { await wait(); return [] },
    saveExploreRails: async (rails) => {
      await wait()
      exploreRails = rails.map((r) => ({ ...r, slugs: [...r.slugs], i18n: r.i18n ? { ...r.i18n } : undefined }))
      persist('rails', exploreRails)
    },

    decideCredential: async (id, decision, reason, decidedBy) => {
      credentialRequests = credentialRequests.map((r) =>
        r.id === id ? { ...r, status: decision, reason, decidedAt: Date.now(), decidedBy } : r,
      )
      /* The demo clinician's own row is the one the workspace reads back. */
      if (id === DEMO_SELF_CRED) {
        demoTherapist = {
          ...demoTherapist,
          status: decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'more_info',
          reason,
        }
      }
      // approving a credential activates the matching therapist user, if present
      if (decision === 'approved') {
        const req = credentialRequests.find((r) => r.id === id)
        const u = adminUsers.find((x) => x.email === req?.email)
        if (u) u.active = true
      }
      await wait()
    },

    // --- Companies (tenants) ---
    /* In memory, like everything else here — and in a demo the person's own
       settings are seeded by `admin/preview.ts` into the local record, so
       there is nothing to send up. */
    getMySettings: async () => { await wait(60); return mySettings },
    saveMySettings: async (settings) => { await wait(60); mySettings = { ...settings } },

    /* In memory, like everything else here: a demo configures a company and
       it is forgotten with the tab, which is the point of a demo. */
    getCompanySettings: async () => { await wait(80); return companySettings },
    saveCompanySettings: async (settings) => { await wait(80); companySettings = { ...settings } },

    /* The fixtures ARE the registry here, so a code created in a demo is
       recognised in the same tab — which is what a walkthrough needs. */
    lookupCompanyCode: async (code: string) => {
      await wait(120)
      const asked = code.trim().toUpperCase()
      const found = companies.find((c) => c.id.toUpperCase() === asked)
      return found ? { name: found.name, active: found.status === 'active' } : null
    },
    listCompanies: () => delay(companies.map((c) => ({ ...c }))),
    saveCompany: async (company) => {
      const i = companies.findIndex((c) => c.id === company.id)
      if (i >= 0) companies[i] = { ...company }
      else companies.push({ ...company })
      await wait()
    },
    /* The same rule the database enforces (supabase/47): a company anybody's
       account points at cannot be deleted, because the delete would leave
       those people carrying a code that resolves to nothing. Refusing here
       too means a demo demonstrates the real behaviour. */
    deleteCompany: async (id) => {
      await wait()
      const cid = id.trim().toUpperCase()
      const onIt = adminUsers.filter((u) => u.companyId?.toUpperCase() === cid).length
      if (onIt > 0) {
        throw new Error(`Questa azienda ha ancora ${onIt} account collegati: sospendila invece di cancellarla.`)
      }
      const at = companies.findIndex((c) => c.id.toUpperCase() === cid)
      if (at < 0) throw new Error('Azienda non trovata.')
      companies.splice(at, 1)
      companyMembers = companyMembers.filter((m) => m.companyId.toUpperCase() !== cid)
      persist('members', companyMembers)
    },

    // --- Promo codes ---
    listPromoCodes: () => delay(promoCodes.map((c) => ({ ...c }))),
    createPromoCode: async (code, discountPct, createdBy) => {
      await wait()
      const c = normalizePromoCode(code)
      if (promoCodes.some((p) => p.code === c)) throw new Error(`Il codice ${c} esiste già.`)
      promoCodes = [{ code: c, discountPct, createdAt: Date.now(), createdBy, uses: 0 }, ...promoCodes]
      persist('promo', promoCodes)
    },
    deletePromoCode: async (code) => {
      await wait()
      promoCodes = promoCodes.filter((p) => p.code !== code)
      persist('promo', promoCodes)
    },
    checkPromoCode: async (code) => {
      await wait()
      return promoCodes.find((p) => p.code === normalizePromoCode(code))?.discountPct ?? null
    },

    // --- Partner products ---
    listPartnerProducts: () => delay(sortPartnerProducts(partnerProducts).map((p) => ({ ...p }))),
    savePartnerProduct: async (p) => {
      await wait()
      if (p.id && partnerProducts.some((x) => x.id === p.id)) {
        partnerProducts = partnerProducts.map((x) => (x.id === p.id ? { ...p } : x))
        persist('partners', partnerProducts)
        return p.id
      }
      const id = durableId('pp')
      partnerProducts = [...partnerProducts, { ...p, id, createdAt: Date.now() }]
      persist('partners', partnerProducts)
      return id
    },
    deletePartnerProduct: async (id) => {
      await wait()
      partnerProducts = partnerProducts.filter((x) => x.id !== id)
      persist('partners', partnerProducts)
    },

    // --- Users & roles ---
    listAdminUsers: () => delay(adminUsers.map((u) => ({ ...u }))),
    setUserRole: async (id, role) => {
      const u = adminUsers.find((x) => x.id === id)
      if (u) u.role = role
      await wait()
    },
    setUserActive: async (id, active) => {
      const u = adminUsers.find((x) => x.id === id)
      if (u) u.active = active
      await wait()
    },

    // --- Audit trail ---
    listAuditEvents: () => delay([...auditEvents].sort((a, b) => b.at - a.at)),
    logAudit: async (event) => {
      auditEvents = [...auditEvents, { ...event, id: nextId('audit'), at: Date.now() }]
      await wait(40)
    },

    // --- Employer NR-1 aggregates (computed from the response population) ---
    getPsychosocialAggregates: () => delay(aggregate(psychosocialResponses, { company: NR1_COMPANY, eligible: NR1_ELIGIBLE, minCellSize: NR1_K })),
    /* The demo keeps them in memory, like everything else here. The live
       provider puts them in a table the browser cannot clear. */
    listAssessments: async () => { await wait(); return [...assessmentRows] },

    /* In memory, like everything else here: a demo writes its readings and
       they die with the tab. The live provider puts them in a table. */
    listMoods: async () => { await wait(); return [...moodRows] },
    saveMoods: async (entries) => {
      moodRows = mergeMoods(moodRows, entries)
      await wait()
    },
    saveAssessments: async (records) => {
      for (const r of records) {
        const at = assessmentRows.findIndex((x) => x.id === r.id)
        if (at < 0) { assessmentRows.push(r); continue }
        if (assessmentRows[at].immutable) {
          throw new Error(`Assessment ${r.id} is completed and cannot be modified.`)
        }
        assessmentRows[at] = r
      }
      await wait()
    },

    submitPsychosocialAssessment: async (resp) => {
      // stamp to the current cycle; team defaults to the demo employee's team
      psychosocialResponses = [...psychosocialResponses, { ...resp, period: resp.period || NR1_CURRENT_PERIOD }]
      await wait()
    },

    /* ---- legal framework (localStorage-backed, see mockLegal.ts) ---- */
    getMyLegalProfile: async () => {
      await wait(40)
      return { ...loadMockLegal().profile }
    },
    updateMyProfile: async (patch) => {
      await wait(40)
      mutateMockLegal((s) => {
        const p = { ...s.profile }
        if (patch.name !== undefined) p.name = patch.name
        if (patch.personalEmail !== undefined) p.personalEmail = patch.personalEmail
        if (patch.birthDate !== undefined) p.birthDate = patch.birthDate
        if (patch.locale !== undefined) p.locale = patch.locale
        if (patch.country !== undefined) {
          p.country = patch.country
          p.market = patch.country === 'BR' ? 'BR' : patch.country === 'IT' ? 'EU' : p.market
        }
        s.profile = p
      })
    },
    recordAcceptance: async (a) => {
      await wait(40)
      mutateMockLegal((s) => {
        s.acceptances = [...s.acceptances, {
          id: nextMockLegalId('acc'), profileId: s.profile.id, docId: a.docId, version: a.version,
          locale: a.locale, channel: a.channel ?? 'app', acceptedAt: Date.now(),
        }]
      })
    },
    listMyAcceptances: async () => {
      await wait(40)
      return [...loadMockLegal().acceptances]
    },
    recordConsent: async (c) => {
      await wait(40)
      mutateMockLegal((s) => {
        s.consents = [...s.consents, {
          id: nextMockLegalId('cns'), profileId: s.profile.id, purpose: c.purpose, granted: c.granted,
          wording: c.wording, locale: c.locale, channel: c.channel ?? 'app', at: Date.now(),
        }]
      })
    },
    listMyConsents: async () => {
      await wait(40)
      return [...loadMockLegal().consents].sort((a, b) => a.at - b.at)
    },
    createDataRequest: async (kind, note) => {
      await wait()
      const now = Date.now()
      let created: DataRequest | null = null
      mutateMockLegal((s) => {
        created = {
          id: nextMockLegalId('dsr'), profileId: s.profile.id,
          requester: { name: s.profile.name, email: s.profile.email },
          kind, market: s.profile.market, status: 'open', note, receivedAt: now, dueAt: dueAtFrom(now),
        }
        s.dataRequests = [...s.dataRequests, created]
      })
      return created as unknown as DataRequest
    },
    listMyDataRequests: async () => {
      await wait(40)
      const s = loadMockLegal()
      return s.dataRequests.filter((r) => r.profileId === s.profile.id)
    },
    deleteMyAccount: async () => {
      await wait()
      wipeMockLegalPerson()
    },
    createReport: async (r) => {
      await wait()
      let created: Report | null = null
      mutateMockLegal((s) => {
        created = {
          id: nextMockLegalId('rep'), kind: r.kind, reporterId: s.profile.id, reporterEmail: s.profile.email,
          subject: r.subject, location: r.location, reason: r.reason, status: 'received', receivedAt: Date.now(),
        }
        s.reports = [...s.reports, created]
      })
      return created as unknown as Report
    },
    listCrisisResources: async () => [...loadMockLegal().crisis],
    listLegalVersions: async () => [...loadMockLegal().versions],
    listLegalTexts: async () => [...(loadMockLegal().texts ?? [])],

    // admin
    listDataRequests: async () => {
      await wait(40)
      return [...loadMockLegal().dataRequests].sort((a, b) => a.dueAt - b.dueAt)
    },
    updateDataRequest: async (id, patch) => {
      await wait(40)
      mutateMockLegal((s) => { s.dataRequests = s.dataRequests.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
    },
    listReports: async () => {
      await wait(40)
      return [...loadMockLegal().reports].sort((a, b) => a.receivedAt - b.receivedAt)
    },
    updateReport: async (id, patch) => {
      await wait(40)
      mutateMockLegal((s) => { s.reports = s.reports.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
    },
    saveLegalTexts: async ({ rows, version, changelog }) => {
      await wait(60)
      const at = Date.now()
      mutateMockLegal((s) => {
        const kept = (s.texts ?? []).filter((t) => !rows.some((r) => r.refId === t.refId && r.locale === t.locale))
        /* An empty body is a row being taken BACK, not stored blank: the
           build's own sentence should return, and a stored '' would show a
           disclaimer that says nothing. */
        const written = rows
          .filter((r) => r.body.trim())
          .map((r) => ({ refId: r.refId, locale: r.locale as 'it' | 'pt-BR' | 'en', body: r.body.trim(), version, updatedAt: at }))
        s.texts = [...kept, ...written]
        s.versions = [
          ...s.versions.map((x) => (x.docId === 'disclaimers' && !x.inForceTo ? { ...x, inForceTo: new Date(at).toISOString().slice(0, 10) } : x)),
          {
            id: nextMockLegalId('ver'), docId: 'disclaimers', version, locale: 'all',
            inForceFrom: new Date(at).toISOString().slice(0, 10), inForceTo: null,
            changelog, createdAt: at,
          },
        ]
      })
      return [...(loadMockLegal().texts ?? [])]
    },
    saveLegalVersion: async (v) => {
      await wait(40)
      mutateMockLegal((s) => {
        s.versions = [
          ...s.versions.map((x) => (x.docId === v.docId && x.locale === v.locale && !x.inForceTo ? { ...x, inForceTo: v.inForceFrom } : x)),
          { ...v, id: nextMockLegalId('ver'), createdAt: Date.now() },
        ]
      })
    },
    saveCrisisResource: async (r) => {
      await wait(40)
      mutateMockLegal((s) => {
        const exists = s.crisis.some((c) => c.id === r.id)
        s.crisis = exists ? s.crisis.map((c) => (c.id === r.id ? { ...r } : c)) : [...s.crisis, { ...r }]
      })
    },
    deleteCrisisResource: async (id) => {
      await wait(40)
      mutateMockLegal((s) => { s.crisis = s.crisis.filter((c) => c.id !== id) })
    },
    listUserLegalRecords: async (profileId) => {
      await wait(40)
      const s = loadMockLegal()
      if (profileId !== s.profile.id) return { acceptances: [], consents: [] }
      return { acceptances: [...s.acceptances], consents: [...s.consents] }
    },
    adminDeleteProfile: async (profileId) => {
      await wait()
      const u = adminUsers.find((x) => x.id === profileId)
      if (u) u.active = false
      adminUsers.splice(adminUsers.findIndex((x) => x.id === profileId), 1)
    },

    // the professional
    getMyProfessionalRecord: async () => {
      await wait(40)
      return { ...loadMockLegal().professional }
    },
    updateMyProfessionalRecord: async (patch) => {
      await wait(40)
      mutateMockLegal((s) => { s.professional = { ...s.professional, ...patch } })
    },
    getProfessionalCard: async (therapistId) => {
      await wait(40)
      const p = loadMockLegal().professional
      const name = therapistId === 'th-demo-2' ? 'Dr. Rafael Lima' : DEMO_CLINICIAN.name
      return {
        id: therapistId, name, registration: p.registration, registry: p.registry, registryRegion: p.registryRegion,
        verifiedAt: p.verifiedAt, consentTemplate: p.consentTemplate,
      }
    },
    acceptInformedConsent: async (therapistId, template) => {
      await wait(40)
      mutateMockLegal((s) => {
        s.informedConsents = [...s.informedConsents.filter((c) => !(c.therapistId === therapistId && c.templateVersion === template.version)), {
          id: nextMockLegalId('ic'), therapistId, templateVersion: template.version, acceptedAt: Date.now(),
        }]
      })
    },
    listMyInformedConsents: async () => {
      await wait(40)
      return [...loadMockLegal().informedConsents]
    },
    confirmSessionLocation: async (appointmentId, location) => {
      await wait(40)
      mutateMockLegal((s) => { s.locations = { ...s.locations, [appointmentId]: location } })
    },

    // the sponsor
    getSponsorTotals: async () => {
      await wait(40)
      /* Demo totals for a population comfortably above the threshold; a
         value below it would be null, and that is what the screen prints. */
      const eligible = 150
      const suppress = (n: number) => (n < MIN_COHORT ? null : n)
      return { companyId: 'AURORA-2026-Z5', minCohort: MIN_COHORT, eligible, registered: suppress(112), active30d: suppress(64), sessions30d: suppress(418) }
    },

    // gamification: the Loops economy
    getWallet: async () => delay(ledger.wallet(), 40),
    listLoopsLedger: async () => delay(ledger.loopsEntries(), 40),
    getEconomySettings: async () => delay({ ...ledger.settings }, 40),
    listMyAchievements: async () => delay(ledger.achievements(), 40),
    markAchievementsSeen: async (ids) => { ledger.markSeen(ids); await wait(20) },
    recordPathwayCompleted: async (slug) => { ledger.recordPathwayCompleted(slug); await wait(20) },

    getMyCollectiveProgress: async () => {
      await wait(40)
      const consented = hasConsent(loadMockLegal().consents, 'geo_ranking')
      const city = DEMO_MUNICIPALITIES.find((m) => m.ibgeCode === mockCity()) ?? null
      const w = ledger.wallet()
      const lifetime = ledger.pointsEntries().length ? ledger.lifetimeMinutes() : 0
      const unit = city ? DEMO_CITY_MONTH.find((c) => c.ref === city.ibgeCode) : undefined
      const cityOk = !!unit && unit.activeUsers >= ledger.settings.geoMinActiveUsers
      /* The demo's units: São Paulo's real fixture for the city goal, plain
         fixtures for the rest. Demo data only. */
      const share: Record<string, number | null> = {
        city_in_loop: cityOk && unit ? Math.min(1, unit.points / 100000) : null,
        calm_capital: null,
        collective_nights: cityOk ? 0.62 : null,
        state_in_tune: city ? 0.75 : null,
        region_in_loop: city ? 0.58 : null,
        brazil_in_loop: 0.31,
        company_in_loop: company.addon() ? Math.min(1, 41 / 60) : null,
        company_in_tune: company.addon() ? 0.68 : null,
      }
      return ledger.defs.filter((d) => d.kind === 'collective' && d.active).map((d) => ({
        slug: d.slug, unit: d.scope,
        unitRef: d.scope === 'company' ? GAM_COMPANY_ID : d.scope === 'national' ? 'BR' : d.scope === 'city' ? city?.ibgeCode ?? null : d.scope === 'state' ? city?.uf ?? null : city ? REGION_OF_UF[city.uf] : null,
        unitName: d.scope === 'city' ? city?.name ?? null : d.scope === 'company' ? companies.find((c) => c.id === GAM_COMPANY_ID)?.name ?? null : null,
        canTakePart: d.scope === 'company' ? !!company.addon() : consented && !!city,
        myMinutes: d.period === 'lifetime' ? lifetime : w.minutesMonth,
        neededMinutes: ledger.settings.minContributionPoints,
        unitShare: share[d.slug] ?? null,
      }))
    },
    getMyRankingPart: async () => {
      await wait(30)
      const consented = hasConsent(loadMockLegal().consents, 'geo_ranking')
      return consented ? { monthMinutes: ledger.wallet().minutesMonth, lifetimeMinutes: ledger.lifetimeMinutes() } : { monthMinutes: 0, lifetimeMinutes: 0 }
    },

    // gamification: geographic ranks
    searchMunicipalities: async (q) => delay(searchCities(DEMO_MUNICIPALITIES, q), 60),
    setMyCity: async (code) => {
      if (code !== null && !DEMO_MUNICIPALITIES.some((m) => m.ibgeCode === code)) throw new Error('unknown municipality')
      try { code === null ? localStorage.removeItem(MOCK_CITY_KEY) : localStorage.setItem(MOCK_CITY_KEY, code) } catch { /* fine */ }
      await wait(40)
    },
    getGeoRankings: async (scope, period, limit = 5) => {
      await wait(60)
      const threshold = scope === 'city' ? ledger.settings.geoMinActiveUsers : ledger.settings.hrMinCohort
      const ranked = rankUnits(mockGeoUnits(scope, period), threshold)
      const consented = hasConsent(loadMockLegal().consents, 'geo_ranking')
      const city = consented ? DEMO_MUNICIPALITIES.find((m) => m.ibgeCode === mockCity()) : undefined
      const mineRef = !city ? null : scope === 'city' ? city.ibgeCode : scope === 'state' ? city.uf : REGION_OF_UF[city.uf]
      const label = (ref: string) => {
        const m = scope === 'city' ? DEMO_MUNICIPALITIES.find((x) => x.ibgeCode === ref) : undefined
        return { name: m?.name ?? null, uf: m?.uf ?? null }
      }
      const mineRow = ranked.find((r) => r.ref === mineRef)
      return {
        scope, period, threshold,
        rows: ranked.slice(0, limit).map((r) => ({ ref: r.ref, ...label(r.ref), rank: r.rank, minutesPerActive: r.minutesPerActive, mine: r.ref === mineRef })),
        mine: mineRef ? { ref: mineRef, ...label(mineRef), rank: mineRow?.rank ?? null, eligible: !!mineRow } : null,
      }
    },
    getMyCityCard: async () => {
      await wait(40)
      const consented = hasConsent(loadMockLegal().consents, 'geo_ranking')
      const city = DEMO_MUNICIPALITIES.find((m) => m.ibgeCode === mockCity()) ?? null
      const unit = city ? DEMO_CITY_MONTH.find((c) => c.ref === city.ibgeCode) : undefined
      const eligible = !!unit && unit.activeUsers >= ledger.settings.geoMinActiveUsers
      const goal = ledger.defs.find((d) => d.slug === 'city_in_loop')?.threshold ?? 100000
      return {
        consented, city, eligible, goalSlug: 'city_in_loop',
        goalShare: eligible && unit ? Math.min(1, unit.points / goal) : null,
        myMinutesMonth: ledger.wallet().minutesMonth,
      }
    },
    adminRefreshGeo: async () => { await wait(200); return 0 },

    // gamification: benefits
    getAvailableBenefits: async () => delay(benefits.available(), 60),
    redeemBenefit: async (id, consent = false, employeeNumber) => { await wait(120); return benefits.redeem(id, consent, Date.now(), employeeNumber ?? null) },
    getIdentifiedPreview: async () => delay({ name: 'Mariana Alves', companyName: companies.find((c) => c.id === GAM_COMPANY_ID)?.name ?? null }, 40),
    listMyRedemptions: async () => delay(benefits.mine(), 40),
    listBenefitTags: async () => delay(benefits.tags.map((t) => ({ ...t })), 40),
    adminListBenefits: async () => delay(benefits.catalog.map((b) => ({ ...b, tagIds: [...b.tagIds] })), 40),
    adminSaveBenefit: async (b) => {
      await wait(80)
      if (b.companyId === null && b.status !== 'draft' && !b.tagIds.length) throw new Error('Un beneficio goodloop ha bisogno di almeno un tag.')
      const id = b.id || `ben-${Date.now()}`
      const i = benefits.catalog.findIndex((x) => x.id === id)
      const row = { ...b, id, tagIds: [...b.tagIds] }
      if (i >= 0) benefits.catalog[i] = row
      else benefits.catalog.push(row)
      return id
    },
    adminSaveTag: async (t) => {
      await wait(40)
      const id = t.id || `tag-${t.slug}`
      const i = benefits.tags.findIndex((x) => x.id === id)
      if (i >= 0) benefits.tags[i] = { ...t, id }
      else benefits.tags.push({ ...t, id })
    },
    adminUploadCodes: async (id, codes) => { await wait(60); return benefits.uploadCodes(id, codes) },
    adminBenefitCodeCounts: async () => delay(benefits.codeCounts(), 40),
    adminListRedemptions: async () => delay(benefits.all(), 40),
    adminRefundRedemption: async (id) => { await wait(60); benefits.refund(id) },

    // gamification: challenges
    listMyChallenges: async () => delay(challenges.mine(), 40),
    adminListChallenges: async () => delay(challenges.adminRows(), 40),
    adminSaveChallenge: async (c) => { await wait(80); return challenges.save(c) },
    adminChallengeAction: async (id, action) => { await wait(80); return challenges.action(id, action) },
    adminChallengeReach: async (scope, ref) => {
      await wait(60)
      const unit = scope === 'city' ? DEMO_CITY_MONTH.find((c) => c.ref === ref) : undefined
      const active = scope === 'national' ? DEMO_CITY_MONTH.reduce((a, c) => a + c.activeUsers, 0) : unit?.activeUsers ?? (scope === 'city' ? 0 : 400)
      const threshold = scope === 'city' ? ledger.settings.geoMinActiveUsers : ledger.settings.hrMinCohort
      return { people: Math.round(active * 1.4), activeLastMonth: active, threshold, enough: scope === 'national' || active >= threshold }
    },
    adminSettleChallenges: async () => { await wait(80); return 0 },

    // gamification: the company add-on (the demo's Aurora)
    hrGetAddon: async () => delay(company.addon(), 40),
    hrListTagFilter: async () => delay(company.tagFilter(), 40),
    hrSetTagDisabled: async (tagId, disabled) => { await wait(60); company.setTag(tagId, disabled) },
    hrTagFilterHistory: async () => delay(company.history.map((h) => ({ ...h })), 40),
    hrListCompanyBenefits: async () => delay(company.companyBenefits(), 40),
    hrSaveCompanyBenefit: async (b) => { await wait(80); return company.saveCompanyBenefit(b) },
    hrUploadCodes: async (id, codes) => { await wait(60); return benefits.uploadCodes(id, codes) },
    hrIdentifiedRedemptions: async () => delay(benefits.identified(GAM_COMPANY_ID).map((r) => ({ ...r, name: 'Mariana Alves' })), 40),
    listChallengeTemplates: async () => delay(company.templates.filter((t) => t.active !== false).map((t) => ({ ...t })), 40),
    adminListChallengeTemplates: async () => delay(company.templates.map((t) => ({ ...t })), 40),
    adminSaveChallengeTemplate: async (tp) => {
      await wait(60)
      if (!/^[a-z0-9_]+$/.test(tp.slug)) throw new Error('Lo slug usa solo lettere minuscole, cifre e _.')
      if (tp.goalKind === 'share_reaching_min' && (tp.format !== 'collective' || tp.goalValue > 100 || !tp.perPersonMin)) throw new Error('Una quota dell’azienda è collettiva, fino a 100%, con un minimo a persona.')
      const i = company.templates.findIndex((x) => x.slug === tp.slug)
      if (i >= 0) company.templates[i] = { ...tp }
      else company.templates.push({ ...tp, sortOrder: tp.sortOrder ?? (company.templates.length + 1) * 10 })
    },
    hrSaveCompanyChallenge: async (d) => { await wait(80); return company.saveCompanyChallenge(d) },
    hrCompanyChallengeAction: async (id, action) => { await wait(60); company.challengeAction(id, action) },
    hrAddonDashboard: async () => delay(company.dashboard(), 60),
    adminListPlans: async () => delay(company.plans.map((p) => ({ ...p })), 40),
    adminSavePlan: async (p) => {
      await wait(40)
      if (!CONTRACT_MULTIPLIERS.includes(p.multiplier)) throw new Error('Il moltiplicatore del contratto è 1, 1,5 o 2.')
      const i = company.plans.findIndex((x) => x.id === p.id)
      if (i >= 0) company.plans[i] = { ...p }
      else company.plans.push({ ...p })
    },
    adminListSubscriptions: async () => delay(company.subscriptions.map((s) => ({ ...s })), 40),
    adminListAchievementDefs: async () => delay(ledger.defs.map((d) => ({ ...d, id: d.slug })), 40),
    adminSaveAchievementDef: async (d) => {
      await wait(40)
      if (d.threshold <= 0 || d.bonusLoopsCenti < 0) throw new Error('Soglia > 0 e bonus ≥ 0.')
      const i = ledger.defs.findIndex((x) => x.slug === d.slug)
      if (i >= 0) ledger.defs[i] = { ...ledger.defs[i], threshold: d.threshold, bonusLoopsCenti: d.bonusLoopsCenti, active: d.active }
    },
    adminEvaluateAchievements: async () => { await wait(60); return ledger.evaluate().length },
    adminGamificationReport: async (from, to) => {
      await wait(80)
      const a = Date.parse(`${from}T00:00:00-03:00`)
      const b = Date.parse(`${to}T23:59:59-03:00`)
      const loops = ledger.loopsEntries().filter((e) => e.createdAt >= a && e.createdAt <= b)
      const by = new Map<string, { entryType: string; fundingSource: 'goodloop' | 'company'; centi: number; entries: number }>()
      for (const e of loops) {
        const k = `${e.entryType}|${e.fundingSource}`
        const cur = by.get(k) ?? { entryType: e.entryType, fundingSource: e.fundingSource, centi: 0, entries: 0 }
        cur.centi += e.amountCenti; cur.entries += 1
        by.set(k, cur)
      }
      const mult = loops.filter((e) => e.entryType === 'earn_company_multiplier' && e.companyId)
      const months = new Map<string, { companyId: string; companyName: string; month: string; loopsCenti: number; people: number }>()
      for (const e of mult) {
        const month = new Date(e.createdAt).toISOString().slice(0, 7) + '-01'
        const k = `${e.companyId}|${month}`
        const cur = months.get(k) ?? { companyId: e.companyId!, companyName: companies.find((c) => c.id === e.companyId)?.name ?? e.companyId!, month, loopsCenti: 0, people: 1 }
        cur.loopsCenti += e.amountCenti
        months.set(k, cur)
      }
      const reds = benefits.all().filter((r) => r.createdAt >= a && r.createdAt <= b)
      const perBenefit = new Map<string, { benefitId: string; title: string; companyId: string | null; redemptions: number; refunded: number; loopsCenti: number }>()
      for (const r of reds) {
        const cur = perBenefit.get(r.benefitId) ?? { benefitId: r.benefitId, title: r.title, companyId: benefits.catalog.find((x) => x.id === r.benefitId)?.companyId ?? null, redemptions: 0, refunded: 0, loopsCenti: 0 }
        if (r.status === 'refunded') cur.refunded += 1
        else { cur.redemptions += 1; cur.loopsCenti += r.loopsSpentCenti }
        perBenefit.set(r.benefitId, cur)
      }
      return {
        from, to,
        pointsIssued: ledger.pointsEntries().filter((p) => p.createdAt >= a && p.createdAt <= b).reduce((s, p) => s + p.points, 0),
        loopsBySource: [...by.values()],
        redemptionsByBenefit: [...perBenefit.values()],
        multiplierByCompanyMonth: [...months.values()],
        challengeResults: challenges.adminRows().map((c) => ({
          id: c.id, title: c.title, companyId: c.companyId, status: c.status, startsAt: c.startsAt, endsAt: c.endsAt,
          participants: c.participants, completed: c.completed, rewarded: c.rewarded,
          bonusCenti: loops.filter((e) => e.entryType === 'challenge_bonus' && e.sourceId === c.id).reduce((s, e) => s + e.amountCenti, 0),
        })),
      }
    },
    adminSetCompanyPlan: async (companyId, planId) => {
      await wait(60)
      company.setPlan(companyId, planId, companies.find((c) => c.id === companyId)?.name ?? companyId)
    },
    saveEconomySettings: async (next) => {
      if (next.hrMinCohort < MIN_COHORT) throw new Error(`The sponsor threshold cannot go below ${MIN_COHORT} (SPN-02).`)
      ledger.settings = { ...next }
      await wait(40)
    },
  }
}

/** Factory for a company id (used by the admin UI when creating a tenant). */
export function newCompanyId(): string {
  return nextId('c')
}
