/* ============================================================================
   Therapist Workspace — shell (TH-SHELL)

   Fixed 220px sidebar plus a top bar. Three sidebar groups, and the grouping
   is by CADENCE rather than by feature: Daily (patients, calendar),
   Weekly (prescriptions, reports), Utility (performance, sandbox, settings).
   A therapist opens the first group every working day and the last one rarely,
   so ordering by frequency is what keeps the daily path short.

   Badges follow the same logic: a red dot where something is waiting on a
   decision (booking requests, a patient whose adherence has fallen into the
   red), a number where something is countable.

   Below 1024px the workspace tells the user to switch to a desktop. That is a
   deliberate refusal rather than a missing responsive pass: this surface holds
   a live video feed, a three-tab clinical panel and audio transport at the
   same time, and a phone-sized version of it would be unsafe to run a session
   from.
   ============================================================================ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth, SignOutButton } from '../auth/auth'
import { useLegal } from '../legal/LegalContext'
import { HelpNowButton } from '../legal/HelpNow'
import { LanguagePicker } from '../components/LanguagePicker'
import { useI18n, fmtDate } from '../i18n'
import { useDataProvider } from '../data/provider'
import { hasSupabaseEnv } from '../auth/supabaseClient'
import { LiveCatalogProvider } from '../data/liveCatalog'
import { mergeServerPatients, applyAppointments, pendingBookings, linkBooking } from './data'
import { previewing, PREVIEW_USER_ID } from '../admin/preview'
import { useBackgrounds } from '../app/backgrounds'
import { demoProfile } from '../demo/world'
import type { Therapist } from '../b2b/data'
import { isUpcoming, type Appointment } from '../data/scheduling'
import { TherapistOnboarding, WithHelp } from './Onboarding'
import { Roster, PatientCard, initials } from './Patients'
import { Calendar, AvailabilityModal } from './Calendar'
import { LiveSession, type SessionResult } from './LiveSession'
import { SessionReport } from './Report'
import { Prescriptions, ReportsArchive,  WorkspaceSettings } from './Tools'
import { greeting } from '../selfuse/greeting'

/** The name a greeting uses: no title, first word only. */
function firstName(full: string): string {
  return full.replace(/^(Dra?|Dr|Prof)\.?\s+/i, '').split(/\s+/)[0] ?? full
}

import {
  useServerIdentity,
  demoWorkspace,
  useWorkspace,
  type SessionRow,
  type WorkspacePatient,
} from './data'

type Nav = 'patients' | 'calendar' | 'prescriptions' | 'reports' | 'sandbox' | 'settings'

/* The console used emoji for its six destinations. On the system's surface
   they read as somebody else's artwork, so each is the line glyph the rest
   of the app draws — same stroke, same weight. */
const NAV_PATHS: Record<Nav, string> = {
  patients: 'M9 8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 21a7 7 0 0 1 14 0M17 8.5a3 3 0 1 0 0-6M18 21a6.5 6.5 0 0 0-3-5.5',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  prescriptions: 'M4 19V5M4 19h16M7 16l4-5 3 3 5-7',
  reports: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6',
  sandbox: 'M7 4l13 8-13 8z',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 14.5H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 7.5a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
}

function NavGlyph({ id }: { id: Nav }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={NAV_PATHS[id]} />
    </svg>
  )
}

const GROUPS: { title: string; items: { id: Nav; label: string }[] }[] = [
  {
    title: 'Daily',
    items: [
      { id: 'patients', label: 'Patients' },
      { id: 'calendar', label: 'Calendar' },
    ],
  },
  {
    title: 'Weekly',
    items: [
      { id: 'prescriptions', label: 'Patient progress' },
      { id: 'reports', label: 'Reports' },
    ],
  },
  {
    title: 'Utility',
    items: [
      { id: 'sandbox', label: 'Sandbox' },
      { id: 'settings', label: 'Settings' },
    ],
  },
]

type View =
  | { kind: 'nav' }
  | { kind: 'patient'; id: string; open?: 'rx' | 'assessment' }
  | { kind: 'call'; id: string; sandbox?: boolean }
  | { kind: 'report'; patientId: string; row: SessionRow; quickNotes?: SessionResult['quickNotes'] }

interface WorkspaceAppProps {
  demoSeconds?: number | null
}

/** A stand-in patient for the Sandbox. Nothing about it is ever persisted. */
function virtualPatient(name: string): WorkspacePatient {
  const now = Date.now()
  return {
    id: 'sandbox', name, memberSince: now, status: 'active', linkedAt: now,
    sessions: [], assessments: [], notes: [], goals: [], prescriptions: [],
    bridged: false, bridgedSessions: [], consentTherapy: true,
  }
}

/** One resolved catalog for the whole workspace: the protocol wizard, the
    prescription modal and the treatment player must agree about which
    protocols exist and which time signatures they publish. */
export function WorkspaceApp(props: WorkspaceAppProps) {
  useConsolePhoto()
  return (
    <LiveCatalogProvider>
      <WorkspaceGate {...props} />
    </LiveCatalogProvider>
  )
}

/**
 * The photograph this console stands on, from the setting the commercial
 * console writes (console → Sfondi) rather than from the stylesheet.
 *
 * It is written on <html> and not on `.w-app`, because the live room
 * (`.w-call`, LiveSession) is a surface of its own and stands on the same
 * picture: one declaration, inherited by both, and no second element to
 * remember when a screen is added.
 *
 * The CSS keeps the shipped illustration as its fallback, so the first
 * paint and a build that cannot reach the setting still have a ground.
 */
function useConsolePhoto(): void {
  const app = useBackgrounds().app
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--w-photo', `url("${app}")`)
    return () => { root.style.removeProperty('--w-photo') }
  }, [app])
}

/**
 * Who may be in here, decided before the workspace exists.
 *
 * Its own component on purpose. The decision is asynchronous — it is a row on
 * the server — and a gate written as an early return inside the workspace
 * would change how many hooks that render called, which React refuses. Here,
 * the workspace below is simply not mounted until the answer is yes.
 */
function WorkspaceGate({ demoSeconds = null }: WorkspaceAppProps) {
  const { t } = useI18n()
  const dp = useDataProvider()
  const { user, signOut } = useAuth()
  /* No backend = the demo caseload, because otherwise nothing past this screen
     is reachable. With one, the roster is the server's answer and it starts
     empty rather than borrowed from a fictional colleague. */
  /* An admin's preview counts as no backend: the walkthrough opens on the demo
     caseload, which is the point of it, and writes nowhere near a real one. */
  const demo = previewing() || !hasSupabaseEnv()
  const { state, update } = useWorkspace(previewing() ? PREVIEW_USER_ID : user?.id ?? null, demo)
  const [sandboxOnEntry, setSandboxOnEntry] = useState(false)

  /* ---- may this account see patients? ------------------------------------

     The workspace used to ask its own local store, which held a `verification`
     field this browser wrote — with a button next to it that set the field to
     'approved'. The answer now comes from the `therapists` row, where only a
     reviewer can put it, and it is re-read every time the workspace opens.

     While it is unknown the workspace does not render. Failing OPEN here would
     mean an unreachable server hands out the roster, which is the one outcome
     this check exists to prevent. */
  const [cred, setCred] = useState<Therapist | null>(null)
  const [credErr, setCredErr] = useState<string | null>(null)
  const loadCred = useCallback(() => {
    setCredErr(null)
    void dp.getTherapist()
      .then(setCred)
      .catch((e: Error) => { setCred(null); setCredErr(e.message) })
  }, [dp])
  useEffect(loadCred, [loadCred])

  /* WHO this is: the credential row a reviewer approved, and the session they
     signed in with. The local store holds what a therapist writes about
     themselves; it does not get to name them.

     Called ABOVE the `if (!cred)` return, with the rest of the hooks — a hook
     after an early return changes how many run between renders, which is the
     mistake this file was split into two components to avoid. */
  /* IN A DEMO THE CLINICIAN IS HELENA, not the salesperson signed in.
     `useServerIdentity` copies the account's e-mail from the session, which
     is right everywhere else and wrong in front of a prospect: the
     workspace header read "Dra. Helena Costa" over `comercial@goodloop.app`.
     The app surface already makes this swap (`selfuse/SelfUseApp.tsx`);
     this is the same swap, one surface later. */
  const identityEmail = previewing() ? demoProfile('therapist').email : user?.email ?? null
  useServerIdentity(cred, identityEmail, update)
  /* Same rule: it was called below the `if (!cred)` return, so the first
     render after the credential arrived ran one hook more than the one before
     it (React #310) and every therapist sign-in landed on the error screen. */
  const legal = useLegal()

  /* ---- WAIT BEFORE DECIDING ---------------------------------------------

     The gate below asks whether the Professional Terms have been accepted.
     Until the acceptances arrive from the server, `legal.accepted()` answers
     from an empty list — which is indistinguishable from "never accepted".
     So a therapist signing in on a device with no local stamp was shown the
     Terms screen, and then had it taken away from under them when the real
     answer landed:

       "it still gave me for 2/3 seconds the screen with T&C that you have to
        accept the first time that you log in after you have been approved.
        Then, it went into the dashboard on its own."

     The local stamp is the exception, not the rule: when THIS device has one
     there is nothing to wait for and the workspace opens immediately, which
     is what a returning therapist should see. The server still wins once it
     answers — that is what `!legal.loaded` in `onboarded` is for, so a NEW
     version of the Terms is still asked for.

     Same shape as the person's app, which has always waited
     (`selfuse/SelfUseApp.tsx`: `if (!legal.loaded || !settingsLoaded)`). */
  const confirming = !cred || (!legal.loaded && !state.account.termsSignedAt)

  if (confirming) {
    return (
      <WithHelp>
        <div className="w-auth">
          <div className="w-auth__card w-auth__card--center">
            <div className="w-hourglass" aria-hidden="true">⏳</div>
            <h1 className="w-h1">{credErr ? t('We could not check your credentials') : t('One moment')}</h1>
            <p className="w-lead">
              {credErr
                ? t('The workspace stays closed until your registration can be confirmed. Try again in a moment.')
                : t('Confirming your registration…')}
            </p>
            {credErr && <button className="w-btn w-btn--primary w-btn--block" onClick={loadCred}>{t('Try again')}</button>}
            {/* The same dead end the verification screen had: every route
                comes back here, and without this the only way out is the
                browser's. */}
            {credErr && <button className="w-btn w-btn--ghost w-btn--block" onClick={() => void signOut()}>{t('Sign out')}</button>}
          </div>
        </div>
      </WithHelp>
    )
  }

  /* Approved by a reviewer AND the Professional Terms accepted, by version,
     on the server (M2R-05). The local stamp is a mirror for this device. */
  const onboarded = cred.status === 'approved' && (legal.accepted('professional') || (state.account.termsSignedAt && !legal.loaded))

  if (!onboarded) {
    return (
      <TherapistOnboarding
        account={state.account}
        cred={cred}
        onCredChanged={loadCred}
        onSubmit={(patch) => update((s) => ({ ...s, account: { ...s.account, ...patch } }))}
        onSign={() => update((s) => ({ ...s, account: { ...s.account, termsSignedAt: Date.now() } }))}
        onFinish={(sandbox) => {
          update((s) => ({
            ...s,
            account: { ...s.account, sandboxSeenAt: Date.now() },
            /* A brand-new therapist has an empty roster, and that is the
               truth: their patients arrive by connection code. Only a build
               with no backend seeds one. */
            patients: s.patients.length || !demo ? s.patients : demoWorkspace().patients,
          }))
          // the workspace does not exist yet; it opens on the sandbox instead
          if (sandbox) setSandboxOnEntry(true)
        }}
      />
    )
  }
  return <WorkspaceSurface demoSeconds={demoSeconds} sandboxOnEntry={sandboxOnEntry} cred={cred} />
}

function WorkspaceSurface({ demoSeconds = null, sandboxOnEntry, cred }: WorkspaceAppProps & { sandboxOnEntry?: boolean; cred: Therapist }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const dp = useDataProvider()
  const { state, update } = useWorkspace(previewing() ? PREVIEW_USER_ID : user?.id ?? null, previewing() || !hasSupabaseEnv())
  /* The surface keeps its own copy of the store, so it applies the identity
     itself: the gate's correction lives in the gate's copy, and the name on
     screen is this one. */
  useServerIdentity(cred, previewing() ? demoProfile('therapist').email : user?.email ?? null, update)
  const [nav, setNav] = useState<Nav>(sandboxOnEntry ? 'sandbox' : 'patients')
  const [view, setView] = useState<View>(sandboxOnEntry ? { kind: 'call', id: 'sandbox', sandbox: true } : { kind: 'nav' })
  const [menu, setMenu] = useState(false)
  const [availOpen, setAvailOpen] = useState(false)

  /* The appointment id is the ROOM both devices join. The patient books
     through the data layer and the therapist reads the same record, so
     neither side has to be handed a room id by hand.

     The workspace roster and the scheduling roster are two different lists
     in this build, so they are matched by name — the only key they share.
     No match means no shared room, and the call falls back to the in-tab
     simulated peer, which the waiting room states plainly rather than
     pretending to be a real session. */
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const loadAppointments = useCallback(() => {
    void dp.listMyAppointments().then(setAppointments).catch(() => setAppointments([]))
  }, [dp])
  useEffect(loadAppointments, [loadAppointments])

  /* A booking is a fact about this therapist's week, so it belongs on the
     roster — "Prossima sessione" used to show only what the therapist had
     typed into their own calendar, and a patient booking a time appeared
     nowhere on this side at all. Known people get their next session; the
     rest are offered below, because a booking from someone not yet on the
     roster is precisely what a company list produces. */
  useEffect(() => {
    if (!appointments.length) return
    update((s) => applyAppointments(s, appointments))
  }, [appointments, update])
  const bookings = useMemo(() => pendingBookings(state, appointments), [state, appointments])
  /* How many sessions fall on today, by the therapist's own clock. Counted
     from the same field the roster's "next session" column prints, so the
     greeting and the table can never disagree. */
  const todayCount = useMemo(() => {
    const today = new Date().toDateString()
    return state.patients.filter((p) => p.nextSessionAt != null && new Date(p.nextSessionAt).toDateString() === today).length
  }, [state.patients])

  const acceptBooking = useCallback(
    (b: Appointment) => {
      update((s) => linkBooking(s, b))
      /* Give the person a real record on the server too, so the plan, the
         prescriptions and the notes have somewhere to live. Best effort: the
         roster entry above already exists either way. */
      void dp.patientForAppointment(b)
        .then((serverId) => update((s) => ({
          ...s,
          patients: s.patients.map((p) =>
            p.id === `bk-${b.id}` && !p.linkedPatientId ? { ...p, linkedPatientId: serverId } : p),
        })))
        .catch(() => undefined)
    },
    [dp, update],
  )

  /* People who connected with a code exist in the database; this roster is
     local. Merge them in so a therapist actually SEES someone who joined —
     without which the connection code led nowhere on this side either. Local
     notes, goals and prescriptions survive the merge, and a hand-added record
     with the same name is adopted rather than duplicated. */
  useEffect(() => {
    let alive = true
    void dp.listPatients()
      .then((rows) => {
        if (!alive || !rows.length) return
        update((s) => mergeServerPatients(s, rows.map((r) => ({ id: r.id, name: r.name }))))
      })
      .catch(() => { /* no backend, or none yet: the local roster stands */ })
    return () => { alive = false }
  }, [dp, update])

  const roomFor = useMemo(() => {
    const byName = new Map<string, Appointment>()
    for (const a of appointments) {
      if (!isUpcoming(a, Date.now())) continue
      const key = (a.patientName ?? '').trim().toLowerCase()
      if (key && !byName.has(key)) byName.set(key, a)
    }
    return (name: string): string | null => byName.get(name.trim().toLowerCase())?.id ?? null
  }, [appointments])
  const patient = view.kind === 'patient' || view.kind === 'call' ? state.patients.find((p) => p.id === view.id) : undefined

  function startCall(id: string) {
    setView({ kind: 'call', id })
  }

  function saveSession(patientId: string, row: SessionRow, quickNotes: SessionResult['quickNotes']) {
    // The session note and the quick-notes are ONE clinical entry, tagged
    // "Session #N" — the notes list is unified and searchable.
    const noteText = [
      row.note,
      ...quickNotes.map((q) => `${fmtDate(q.at, { hour: '2-digit', minute: '2-digit' })} P${q.phase} — ${q.text}`),
    ]
      .filter(Boolean)
      .join('\n')

    update((s) => ({
      ...s,
      patients: s.patients.map((p) =>
        p.id === patientId
          ? {
              ...p,
              sessions: [row, ...p.sessions.filter((x) => x.id !== row.id)],
              lastSessionAt: row.at,
              nextSessionAt: undefined,
              notes: [
                ...p.notes.filter((n) => n.tag !== `Session #${row.noteNumber}`),
                {
                  id: `n-${row.id}`,
                  at: row.at,
                  tag: `Session #${row.noteNumber}`,
                  time: fmtDate(row.at, { hour: '2-digit', minute: '2-digit' }),
                  text: noteText,
                },
              ],
            }
          : p,
      ),
    }))
  }

  /* --------------------------------------------------- full-screen views -- */

  if (view.kind === 'call') {
    const p = view.sandbox ? virtualPatient(t('Virtual Patient')) : patient
    if (p) {
      /* Only a real booking can be called off. A roster entry the therapist
         typed in by hand has no appointment behind it, so the control is not
         offered rather than offered and silently doing nothing. */
      const bookingId = view.sandbox ? null : roomFor(p.name)
      return (
        <LiveSession
          patient={p}
          sandbox={view.sandbox}
          roomId={bookingId}
          demoSeconds={demoSeconds}
          onCancelAppointment={bookingId ? async () => {
            await dp.cancelAppointment(bookingId)
            update((s) => ({
              ...s,
              patients: s.patients.map((x) => (x.id === p.id ? { ...x, nextSessionAt: undefined } : x)),
            }))
          } : undefined}
          onExit={() => { setView({ kind: 'nav' }); loadAppointments() }}
          onEnd={(r) => {
            if (view.sandbox) { setView({ kind: 'nav' }); return }
            saveSession(p.id, r.row, r.quickNotes)
            loadAppointments()
            setView({ kind: 'report', patientId: p.id, row: r.row, quickNotes: r.quickNotes })
          }}
        />
      )
    }
  }

  if (view.kind === 'report') {
    const p = state.patients.find((x) => x.id === view.patientId)
    if (p) {
      return (
        <div className="w-app">
          <TooSmall />
          <Sidebar
            nav={nav}
            setNav={(n) => { setNav(n); setView({ kind: 'nav' }) }}
            account={state.account}
            requests={state.requests.length}
            /* NOT `collapsed` any more (owner, 2026-11-23). The session
               report was the one screen that hid the navigation's words,
               and the owner read the result as broken text rather than as
               a narrow rail — fairly, because the width override above it
               meant the rail did not narrow either: six unlabelled icons
               in a 196px green column. The report is a page like the
               others and gets the menu the others get. */
          />
          <div className="w-content">
            <TopBar
              crumbs={[t('Patients'), p.name, t('Session Report')]}
              account={state.account}
              menu={menu}
              setMenu={setMenu}
              onProfile={() => { setNav('settings'); setView({ kind: 'nav' }) }}
            />
            <main className="w-main">
              <SessionReport
                patient={p}
                account={state.account}
                row={view.row}
                quickNotes={view.quickNotes}
                onSave={(row) => saveSession(p.id, row, [])}
                /* The three cards on the post-session screen are doors, and
                   these are what is behind them. Two of them lead to modals
                   that live on the patient card, so the card is opened with
                   the right one already up. All three work on mock data as
                   they do on a database: nothing here goes through the
                   server, which is what makes the walkthrough demonstrable. */
                next={{
                  onSchedule: () => { setNav('calendar'); setView({ kind: 'nav' }) },
                  onSelectContent: () => setView({ kind: 'patient', id: p.id, open: 'rx' }),
                  onSendQuestionnaire: () => setView({ kind: 'patient', id: p.id, open: 'assessment' }),
                }}
                onBack={() => { setNav('patients'); setView({ kind: 'nav' }) }}
              />
            </main>
          </div>
        </div>
      )
    }
  }

  /* -------------------------------------------------------------- shell -- */

  const crumbs =
    view.kind === 'patient' && patient ? [t('Patients'), patient.name] : [t(labelFor(nav))]

  return (
    <div className="w-app">
      <TooSmall />

      <Sidebar
        nav={nav}
        setNav={(n) => {
          setNav(n)
          setView(n === 'sandbox' ? { kind: 'call', id: 'sandbox', sandbox: true } : { kind: 'nav' })
        }}
        account={state.account}
        requests={state.requests.length}
      />

      <div className="w-content">
        <TopBar
          crumbs={crumbs}
          account={state.account}
          menu={menu}
          setMenu={setMenu}
          onProfile={() => { setNav('settings'); setView({ kind: 'nav' }) }}
        />

        <main className="w-main">
          {/* TerapeutaAgenda opens on a greeting, not on a page title: the
              name, then how many sessions there are today, in the quieter
              ink. Both are what the console already knows. */}
          {view.kind === 'nav' && nav === 'patients' && (
            <div className="w-hello">
              <h1 className="w-hello__line">{t(greeting())}, {firstName(state.account.fullName)}.</h1>
              <span className="w-hello__count">{t('Sessions today: {n}', { n: todayCount })}</span>
            </div>
          )}
          {view.kind === 'patient' && patient ? (
            <>
              <button className="w-link w-back" onClick={() => setView({ kind: 'nav' })}>‹ {t('Patients')}</button>
              <PatientCard
                patient={patient}
                update={update}
                openOnArrival={view.kind === 'patient' ? view.open : undefined}
                onCall={() => startCall(patient.id)}
                onOpenReport={(sessionId) => {
                  const row = patient.sessions.find((s) => s.id === sessionId)
                  if (row) setView({ kind: 'report', patientId: patient.id, row })
                }}
              />
            </>
          ) : (
            <>
              {nav === 'patients' && (
                <Roster
                  state={state}
                  update={update}
                  onOpen={(id) => setView({ kind: 'patient', id })}
                  onCall={startCall}
                  bookings={bookings}
                  onAcceptBooking={acceptBooking}
                  onSchedule={() => setNav('calendar')}
                />
              )}
              {nav === 'calendar' && (
                <Calendar state={state} update={update} onOpenPatient={(id) => setView({ kind: 'patient', id })} onCall={startCall} />
              )}
              {nav === 'prescriptions' && (
                <Prescriptions state={state} update={update} onOpenPatient={(id) => setView({ kind: 'patient', id })} />
              )}
              {nav === 'reports' && (
                <ReportsArchive
                  state={state}
                  onOpen={(patientId, sessionId) => {
                    const p = state.patients.find((x) => x.id === patientId)
                    const row = p?.sessions.find((s) => s.id === sessionId)
                    if (row) setView({ kind: 'report', patientId, row })
                  }}
                />
              )}
              {nav === 'settings' && (
                <WorkspaceSettings state={state} update={update} onOpenAvailability={() => setAvailOpen(true)} />
              )}
            </>
          )}
        </main>
      </div>

      {availOpen && <AvailabilityModal state={state} update={update} onClose={() => setAvailOpen(false)} />}
      {user && null}
    </div>
  )
}

/* ------------------------------------------------------------------------- */

/**
 * Below 1024px the workspace refuses rather than shrinking — it runs a live
 * video call, a clinical panel and treatment transport at once, and a
 * phone-sized version would be unsafe to hold a session in.
 *
 * It is a component rather than markup repeated per view because the CSS hides
 * every sibling of it inside `.w-app`: a `.w-app` that forgets this element
 * renders a blank page on a phone, which is exactly what the session-report
 * view used to do.
 */
function TooSmall() {
  const { t } = useI18n()
  return (
    <div className="w-toosmall">
      <div className="w-toosmall__card">
        <span className="w-brand">goodloop</span>
        <h2 className="w-h2">{t('Please use a desktop')}</h2>
        <p className="w-lead">
          {t('The therapist workspace runs a live video call, a clinical panel and audio controls at once. It needs a screen at least 1024px wide.')}
        </p>
        {/* Help now is on every screen, this one included (CRS-01): a
            therapist who opened the workspace on a phone may still need it. */}
        <HelpNowButton variant="inline" className="w-toosmall__help" />
        <LanguagePicker className="w-input w-input--sm" />
        <SignOutButton className="w-btn w-btn--ghost w-btn--block" />
      </div>
    </div>
  )
}

function labelFor(n: Nav): string {
  return GROUPS.flatMap((g) => g.items).find((i) => i.id === n)?.label ?? 'Patients'
}

function Sidebar({
  nav,
  setNav,
  account,
  requests,
  collapsed,
}: {
  nav: Nav
  setNav: (n: Nav) => void
  account: { fullName: string; online: boolean }
  requests: number
  collapsed?: boolean
}) {
  const { t } = useI18n()
  return (
    <aside className={`w-sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="w-sidebar__top">
        <span className="w-brand">goodloop</span>
        <div className="w-sidebar__me">
          <span className="w-avatar" aria-hidden="true">{initials(account.fullName)}</span>
          <span className="w-sidebar__name">
            <strong>{account.fullName}</strong>
            <em className={`w-online${account.online ? ' is-on' : ''}`}>{account.online ? t('Online') : t('Offline')}</em>
          </span>
        </div>
      </div>

      {GROUPS.map((g) => (
        <nav key={g.title} className="w-sidebar__group">
          <div className="w-sidebar__grouptitle">{t(g.title)}</div>
          {g.items.map((i) => {
            const badge =
              i.id === 'calendar' && requests > 0 ? '·'
              : null
            return (
              /* `title`: between 1024 and 1279px the rail IS an icon rail
                 until it is hovered, and an icon with its label display:none
                 has no accessible name and no tooltip — six anonymous
                 glyphs. The attribute gives it both. */
              <button key={i.id} className={`w-navitem${nav === i.id ? ' is-on' : ''}`} title={t(i.label)} onClick={() => setNav(i.id)}>
                <span className="w-navitem__icon" aria-hidden="true"><NavGlyph id={i.id} /></span>
                <span className="w-navitem__label">{t(i.label)}</span>
                {badge && <span className={`w-navitem__badge${badge === '·' ? ' is-dot' : ''}`}>{badge === '·' ? '' : badge}</span>}
              </button>
            )
          })}
        </nav>
      ))}
    </aside>
  )
}

function TopBar({
  crumbs,
  account,
  menu,
  setMenu,
  onProfile,
}: {
  crumbs: string[]
  account: { fullName: string }
  menu: boolean
  setMenu: (v: boolean) => void
  onProfile: () => void
}) {
  const { t } = useI18n()
  return (
    <header className="w-topbar">
      <nav className="w-crumbs" aria-label={t('Breadcrumb')}>
        {crumbs.map((c, i) => (
          <span key={`${c}-${i}`}>
            {i > 0 && <span className="w-crumbs__sep" aria-hidden="true">/</span>}
            {c}
          </span>
        ))}
      </nav>
      <div className="w-topbar__right">
        {/* On every screen of every surface (CRS-01). */}
        <HelpNowButton variant="inline" />
        <button className="w-user" onClick={() => setMenu(!menu)} aria-expanded={menu}>
          <span>{account.fullName}</span>
          <span className="w-avatar" aria-hidden="true">{initials(account.fullName)}</span>
        </button>
        {menu && (
          <div className="w-usermenu">
            <button className="w-usermenu__row" onClick={() => { onProfile(); setMenu(false) }}>{t('Profile')}</button>
            <a className="w-usermenu__row" href="mailto:Suporte@goodloop.com.br">{t('Help')}</a>
            <a className="w-usermenu__row" href="#legal" target="_blank" rel="noreferrer">{t('Legal information')} ↗</a>
            <SignOutButton className="w-usermenu__row" />
          </div>
        )}
      </div>
    </header>
  )
}
