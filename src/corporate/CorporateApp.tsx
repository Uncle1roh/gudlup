/* ============================================================================
   Corporate Dashboard — shell (CORP-SHELL)

   Horizontal top navigation over a full-width content column, capped at
   1280px. The Therapist Workspace uses a sidebar because it navigates deep
   into one patient; this dashboard has six flat destinations and wants the
   width for charts and tables instead.

   ONE STOP depends on the convention: Terapeutas, which a company that did
   not buy the therapist module has nothing to do with — no professional on
   its list can be booked by anybody in its app. Every other convention
   difference lives inside a screen: the Professional Support card on
   Overview, the Therapists tab in Management, step 4 of the setup wizard.

   The setup wizard gates everything: an unconfigured tenant has no company
   code to share and therefore nothing to show.

   Note on scope: the NR-1 psychosocial report is a separate regulatory surface
   with its own vocabulary and is intentionally NOT in this nav — this
   dashboard is a wellbeing-program dashboard, and NR-1 language ("risk",
   "exposure") is exactly what its vocabulary rules exclude.
   ============================================================================ */

import { useEffect, useMemo, useState } from 'react'
import { useAuth, SignOutButton } from '../auth/auth'
import { useI18n } from '../i18n'
import { useDataProvider } from '../data/provider'
import { normalizeCode, resolveCompanyCode, DEMO_TENANT_CODE } from '../data/convention'
import { conventionOf } from '../admin/types'
import { previewing } from '../demo/flag'
import { demoProfile } from '../demo/world'
import { LanguagePicker } from '../components/LanguagePicker'
import { SetupWizard } from './Setup'
import { Overview, Engagement, Wellbeing, Reports } from './Screens'
import { Management } from './Management'
import { CompanyTherapists } from './CompanyTherapists'
import { Employees } from './Employees'
import { Settings } from './Settings'
import { buildAggregates, useCorporateState, FALLBACK_TENANT, tenantFromCode, tenantFromConvention, type Tenant } from './data'
import { PERIODS, type PeriodId, type ReportRow } from './metrics'
import { BrandLogo } from '../components/Brand'
import { useLegal } from '../legal/LegalContext'
import { HelpNowButton } from '../legal/HelpNow'
import { AddonBenefits, AddonChallenges, AddonPlan } from './Addon'
import type { AddonInfo } from '../gamification/company'

type Nav = 'overview' | 'engagement' | 'wellbeing' | 'reports' | 'therapists' | 'employees' | 'management' | 'settings'
  | 'addon_challenges' | 'addon_benefits' | 'plan'

/* ---- what this dashboard is FOR ----------------------------------------

   Four things, and the product owners were explicit that it is four:

     · anonymous, aggregate participation figures, with small groups
       suppressed so nobody can be identified;
     · no individual records, ever — which is a property of the data this
       screen receives, not a filter applied to it;
     · an activation code that puts a therapist on the company's list;
     · a panel to manage or remove the therapists on that list;
     · the addresses the company code is allowed to work for, so a code that
       travels enrols nobody and somebody who leaves can be cut off alone.

   Wellbeing trends, the PDF reports and the licence tables are NOT gone —
   they are behind this flag, code and all, because "not now" and "never"
   are different decisions and only one of them is reversible. Turning it on
   restores them; nobody has to rebuild them from the git history. */
const EXTRAS = false

const ALL_NAV: { id: Nav; label: string; extra?: boolean }[] = [
  { id: 'overview', label: 'Participation' },
  { id: 'therapists', label: 'Therapists' },
  { id: 'employees', label: 'Employees' },
  { id: 'engagement', label: 'Engagement', extra: true },
  { id: 'wellbeing', label: 'Wellbeing', extra: true },
  { id: 'reports', label: 'Reports', extra: true },
  { id: 'management', label: 'Management', extra: true },
  { id: 'settings', label: 'Settings' },
]
const NAV = ALL_NAV.filter((n) => EXTRAS || !n.extra)
/* The gamification add-on (docs/gamification/SPEC.md §7.2): shown only while
   the company has one, after Participation and before Settings. */
const ADDON_NAV: { id: Nav; label: string }[] = [
  { id: 'addon_challenges', label: 'Challenges (Add-on)' },
  { id: 'addon_benefits', label: 'Benefits (Add-on)' },
  { id: 'plan', label: 'Plan' },
]

/**
 * The company the signed-in account belongs to, from its company code.
 *
 * Null while it is being read, so the dashboard never paints one frame of a
 * company that is not the account's. In demo mode the stored profile is the
 * last sign-up's, so it only counts when it is THIS account's; otherwise the
 * demo user list (Admin → Utenti) says which company the address belongs to.
 */
function useTenant(): Tenant | null {
  const dp = useDataProvider()
  const { user, mode } = useAuth()
  const email = user?.email?.toLowerCase() ?? ''
  const [tenant, setTenant] = useState<Tenant | null>(null)

  useEffect(() => {
    let live = true
    /* A DEMO: the dashboard is the demo company's, whoever is signed in.
       The salesperson is signed in as themselves — their address is in no
       company's user list — so this used to fall through to Acme
       Corporation, in front of a prospect, while the app surface beside it
       showed a different company entirely. One story: the person in the
       app works HERE (`demo/world.ts`). */
    if (previewing()) {
      const c = resolveCompanyCode(DEMO_TENANT_CODE)
      setTenant(c ? tenantFromConvention(c) : FALLBACK_TENANT)
      return () => { live = false }
    }
    void (async () => {
      let code: string | null = null
      try {
        const p = await dp.getMyLegalProfile()
        if (mode !== 'demo' || (p.email ?? '').toLowerCase() === email) code = p.companyId
      } catch { /* no profile row yet */ }
      if (!code && mode === 'demo' && email) {
        try {
          const users = await dp.listAdminUsers()
          code = users.find((u) => u.email.toLowerCase() === email)?.companyId ?? null
        } catch { /* not readable here */ }
      }
      let next: Tenant = FALLBACK_TENANT
      if (code) {
        const norm = normalizeCode(code)
        const conv = resolveCompanyCode(norm)
        /* THE COMPANY'S OWN ROW, whether or not the registry knows the code.
           It used to be read only when the registry had nothing, and the
           registry won when it did — so for a company that is in both, the
           contract and the suspension this panel is about were read from a
           build variable rather than from the row the commercial console
           writes. The row decides the contract and whether it is paused;
           the convention keeps supplying the term and the EAP, which a
           company row does not carry. Same rule as the employee app
           (`conventionFor`, data/convention.ts).

           HR reads exactly one row here, their own (`companies_own_read`),
           and a read that fails leaves the registry's answer standing. */
        const known = await dp.listCompanies().then(
          (list) => list.find((c) => normalizeCode(c.id) === norm) ?? null,
          () => null,
        )
        if (conv) {
          const base = tenantFromConvention(conv)
          next = known
            ? { ...base, conventionType: conventionOf(known), paused: known.status === 'paused' }
            : base
        } else {
          next = tenantFromCode(norm, known)
        }
      }
      if (live) setTenant(next)
    })()
    return () => { live = false }
  }, [dp, mode, email])

  return tenant
}

export function CorporateApp() {
  const tenant = useTenant()
  if (!tenant) return <div className="c-setup" aria-busy="true" />
  /* A SUSPENDED CONTRACT DOES NOT OPEN. Pausing a company in the commercial
     console wrote `companies.status` and nothing read it, so the panel
     opened as before — reported as "I deactivate a company, I can still
     access the company without a problem and no error message to show me
     it's deactivated".

     Here rather than inside the dashboard: a paused contract has no
     dashboard, and rendering one to then hide its parts would be a dozen
     decisions instead of this one. The employees' own apps are deliberately
     untouched — whether somebody loses a wellbeing app because their
     employer's invoice lapsed is a commercial decision, not a gate's. */
  if (tenant.paused) return <ContractPaused tenant={tenant} />
  return <Dashboard tenant={tenant} />
}

function ContractPaused({ tenant }: { tenant: Tenant }) {
  const { t } = useI18n()
  return (
    <div className="c-setup">
      <div className="c-card">
        <h1 className="c-h1">{t('{company} is paused on goodloop.', { company: tenant.name })}</h1>
        <p className="c-small">
          {t('The panel opens again as soon as the contract is active. Your settings and your employee list are kept.')}
        </p>
        <p className="c-small">{t('Talk to your goodloop contact to reactivate it.')}</p>
        <SignOutButton className="c-btn" />
      </div>
    </div>
  )
}

function Dashboard({ tenant }: { tenant: Tenant }) {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const { state, update, loaded: settingsLoaded } = useCorporateState(tenant)
  const [nav, setNav] = useState<Nav>('overview')
  const [period, setPeriod] = useState<PeriodId>('month')
  const [menu, setMenu] = useState(false)
  const dp = useDataProvider()
  const [addon, setAddon] = useState<AddonInfo | null>(null)
  useEffect(() => { void dp.hrGetAddon().then(setAddon).catch(() => setAddon(null)) }, [dp])
  /* THE THERAPIST STOP, only for a company that bought the therapist side.

     A company can buy the software without that module at all, and its
     panel still carried Terapeutas: an activation code for a professional
     who cannot be booked by anybody here, and a list to manage that nothing
     reads. The contract is on the company's own row (supabase/47) and this
     is the panel where it is confirmed on screen 1 of setup, so the stop
     follows it. Settings stays last, with the add-on stops before it. */
  const plus = state.conventionType === 'self-use-plus'
  const navAll = plus ? NAV : NAV.filter((n) => n.id !== 'therapists')
  const nav_ = addon ? [...navAll.slice(0, -1), ...ADDON_NAV, ...navAll.slice(-1)] : navAll
  /* A contract corrected to Self Use while this panel is open must not leave
     HR on a screen the tabs no longer reach. */
  useEffect(() => { if (!plus && nav === 'therapists') setNav('overview') }, [plus, nav])

  /* THE ONE REAL NUMBER on this dashboard: how many employee accounts carry
     the code. Everything the panel used to show was computed from the
     licence count and a hash of the company id, so a company with two
     people enrolled opened a dashboard about seventy-six (`data.ts`,
     `buildAggregates`). Undefined while the call is in flight and null when
     it could not be read — both arrive as "not counted", never as zero. */
  const [enrolled, setEnrolled] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    void dp.countCompanyEnrolled(tenant.code)
      .then((n) => { if (alive) setEnrolled(n) })
      .catch(() => { if (alive) setEnrolled(null) })
    return () => { alive = false }
  }, [dp, tenant.code])

  // locale: month labels and the renewal date are formatted inside
  const agg = useMemo(() => buildAggregates(state, { enrolled }), [state, enrolled, locale])
  const unread = state.reports.filter((r) => !r.viewed).length

  /* In a demo this is the company's own HR admin, not the salesperson
     signed in to the console — the dashboard greeted "Boa tarde, Comercial"
     in front of the prospect (`demo/world.ts`). */
  const adminName = previewing()
    ? demoProfile('company').name
    : state.profile.contactName || displayName(user?.email)

  /* ---- what the top right says -------------------------------------------

     THE COMPANY, and not a name manufactured out of an address. It used to
     print `adminName`, which when nobody had filled in a contact name was
     `displayName(email)` — the local part of the address with its dots
     turned into spaces and each piece capitalised. So "rh.aurora@…" became
     "Rh Aurora", which is not anybody's name: it is a guess, printed as a
     fact, as the identity of the whole console.

     This console belongs to a COMPANY. One person signs in, but what the
     screen is about, what the reports are about and what the licences
     belong to is the tenant, so that is what the corner names. Who is
     signed in is still one tap away, in the menu, as the ADDRESS they
     signed in with — true, and nothing invented from it.

     `state.profile.name` is the company's name and is re-seeded from the
     tenant on every load (`data.ts`), so a saved copy cannot drift from the
     registry; `tenant.name` is the belt and braces. */
  const companyName = state.profile.name || tenant.name
  const signedInAs = previewing() ? demoProfile('company').email : user?.email ?? ''

  /* SPN-07 — before anything else, once, logged: this service supports
     wellbeing and neither assesses workplace risk nor meets any legal
     obligation for the sponsor (D-09). Nothing in this console uses the
     statutory vocabulary that would let a buyer file it as a control. */
  const legal = useLegal()
  const [ack, setAck] = useState(false)
  const [ackBusy, setAckBusy] = useState(false)
  if (legal.loaded && legal.profile && !legal.accepted('D-09')) {
    return (
      <div className="c-setup">
        <div className="c-setup__card">
          <div className="c-brand"><BrandLogo /></div>
          <h1 className="c-h1">{t('Before you begin')}</h1>
          <p className="c-lead">{legal.m('SPC-1')}</p>
          <label className="c-checks legal-ack">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            <span>{t('I understand, on behalf of {company}.', { company: state.profile.name })}</span>
          </label>
          <p className="c-small">
            <a className="c-link" href="#legal/D-09" target="_blank" rel="noreferrer">{t('Read the full notice')}</a>
          </p>
          <div className="c-actions">
            <button className="c-btn c-btn--primary" disabled={!ack || ackBusy} onClick={() => { setAckBusy(true); void legal.accept('D-09').finally(() => setAckBusy(false)) }}>
              {t('Continue')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!state.setupDoneAt) {
    /* NOT BEFORE THE SERVER HAS ANSWERED. The configuration lives in a row
       (supabase/39) and the browser is only a cache, so a company admin on
       a new machine starts with a cache that says "never configured" — and
       the wizard was drawn from it, then taken away a round trip later.
       Reported as the setup wizard coming back for people who had already
       been through it. */
    if (!settingsLoaded) return <div className="c-app" />
    return (
      <SetupWizard
        state={state}
        onDone={(patch) =>
          update((s) => ({
            ...s,
            ...patch,
            admins: s.admins.length
              ? s.admins
              : [{ id: 'owner', name: adminName, email: user?.email ?? '', role: 'owner', addedAt: Date.now() }],
          }))
        }
      />
    )
  }

  /** The file is built by the Reports screen; this clears the "NEW" badge
      and the Overview notification once it has been downloaded. */
  function markViewed(r: ReportRow) {
    update((s) => ({ ...s, reports: s.reports.map((x) => (x.id === r.id ? { ...x, viewed: true } : x)) }))
  }

  return (
    <div className="c-app">
      <header className="c-topbar">
        <div className="c-topbar__left">
          <span className="c-brand"><BrandLogo /></span>
          <span className="c-topbar__company">{state.profile.name}</span>
          <HelpNowButton variant="inline" />
        </div>

        <nav className="c-nav" role="tablist">
          {nav_.map((n) => (
            <button key={n.id} role="tab" aria-selected={nav === n.id} onClick={() => setNav(n.id)}>
              {t(n.label)}
              {n.id === 'reports' && unread > 0 && <span className="c-navbadge">{unread}</span>}
            </button>
          ))}
        </nav>

        <div className="c-topbar__right">
          <button className="c-user" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label={t('Account menu')}>
            <span className="c-avatar" aria-hidden="true">{initials(companyName)}</span>
            <span className="c-user__name">{companyName}</span>
            <span className="c-user__caret" aria-hidden="true">⌄</span>
          </button>
          {menu && (
            <div className="c-usermenu">
              {/* Who is signed in, which the button no longer says. The
                  address, and the contact name only where the company
                  actually filled one in. */}
              <p className="c-usermenu__who">
                {state.profile.contactName && <b>{state.profile.contactName}</b>}
                <span>{signedInAs}</span>
              </p>
              <button className="c-usermenu__row" onClick={() => { setNav('settings'); setMenu(false) }}>{t('Profile')}</button>
              <a className="c-usermenu__row" href="mailto:Suporte@goodloop.com.br">{t('Contact support')}</a>
              <div className="c-usermenu__lang"><LanguagePicker className="c-input c-input--sm" /></div>
              <SignOutButton className="c-usermenu__row" />
            </div>
          )}
        </div>
      </header>

      <main className="c-main">
        {(nav === 'overview' || nav === 'engagement' || nav === 'wellbeing') && (
          <div className="c-periodbar">
            <select className="c-input c-input--sm" value={period} onChange={(e) => setPeriod(e.target.value as PeriodId)}>
              {PERIODS.map((p) => <option key={p.id} value={p.id}>{t(p.label)}</option>)}
            </select>
          </div>
        )}

        {nav === 'overview' && (
          <Overview
            admin={adminName.split(' ')[0]}
            agg={agg}
            state={state}
            onOpenReports={EXTRAS ? () => setNav('reports') : undefined}
            onOpenManagement={EXTRAS ? () => setNav('management') : undefined}
          />
        )}
        {nav === 'engagement' && <Engagement agg={agg} />}
        {nav === 'wellbeing' && <Wellbeing agg={agg} />}
        {nav === 'reports' && (
          <Reports
            state={state}
            agg={agg}
            onGenerate={(r) => update((s) => ({ ...s, reports: [...s.reports, r] }))}
            onView={markViewed}
          />
        )}
        {nav === 'therapists' && (
          <CompanyTherapists companyId={state.companyCode || undefined} actor={user?.email ?? undefined} />
        )}
        {nav === 'employees' && (
          <Employees companyId={state.companyCode || undefined} companyName={companyName} licences={state.licences} />
        )}
        {nav === 'management' && EXTRAS && <Management state={state} agg={agg} update={update} />}
        {nav === 'addon_challenges' && addon && <AddonChallenges addon={addon} />}
        {nav === 'addon_benefits' && addon && <AddonBenefits addon={addon} />}
        {nav === 'plan' && addon && <AddonPlan addon={addon} />}
        {nav === 'settings' && (
          <Settings state={state} registered={agg.kpis.enrolled} update={update} />
        )}
      </main>
    </div>
  )
}

/* ------------------------------------------------------------------------- */

function displayName(email?: string | null): string {
  if (!email) return 'Admin'
  const local = email.split('@')[0]
  return local
    .split(/[._-]/)
    .map((p) => p.replace(/^./, (c) => c.toUpperCase()))
    .join(' ')
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'GL'
}
