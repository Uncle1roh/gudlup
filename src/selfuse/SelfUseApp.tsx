/* ============================================================================
   Self Use — the app shell

   Five tabs, always visible EXCEPT during an active session (the immersive
   player) or an active videocall. No badge counts on any tab, and the
   Therapist tab is shown to everyone — what varies is what is inside it.

   The shell owns two things the tabs must not each re-derive:
   · the onboarding gate,
   · the session launcher (which decides whether a finished session ticks off a
     pathway week, a selected session, or neither).

   What it no longer owns: a "Safety Gateway Level 2" that watched the
   check-in and mood series and opened a sheet saying "we've noticed things
   have felt heavier". A notice triggered by what a person entered or rated is
   an output about that person — the behaviour that pulls a wellbeing product
   inside the medical-device definition (Feature Register MN-03, MN-19; Part
   VII.4 of the Terms deliverable). The route to help is the Help now button,
   on every screen, for everyone, always: static, never inferred.
   ============================================================================ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/auth'
import { FeatureOff } from '../app/FeatureOff'
import { useFeature } from '../app/useFeature'
import { useDataProvider } from '../data/provider'
import { useI18n } from '../i18n'
import { Explore } from './Explore'
import { FirstRun } from './FirstRun'
import { useArrived } from '../components/ambient/stage'
import { AddressedAsGate } from './AddressedAsGate'
import { SessionFlow, type SessionOutcome } from './Session'
import { TherapistTab } from './TherapistTab'
import { ProfileTab } from './ProfileTab'
import { LoopsTab, type LoopsView } from './LoopsTab'
import { SafetyLevel3 } from './Safety'
import { HelpNowButton } from '../legal/HelpNow'
import { useLegal } from '../legal/LegalContext'
import { buildDataExport } from '../legal/dataExport'
import { PatientVideoCall } from './VideoCall'
import { useSelfUseStore, takeSignupIntake, type Launch } from '../data/selfUseStore'
import { accountName, displayName } from './greeting'
import { useTherapyStore, linkFromServer, profileFor, withoutFixtures } from './therapyStore'
import { previewing, PREVIEW_USER_ID } from '../admin/preview'
import { demoProfile } from '../demo/world'
import { demoFixturesOn } from '../app/environment'
import { resolveCompanyCode, conventionFor, hasProfessionalSupport, isDemoTenantCode, type ContractRow } from '../data/convention'
import { UNKNOWN_OUTPUTS, fingerprintOutputs, needsStereoCheck, onOutputsChanged } from '../lib/audioOutputs'
import { LiveCatalogProvider, useCatalog, useSetListener, findPathway } from '../data/liveCatalog'
import { weekCount, SELF_USE_SESSIONS, type PathwayId } from '../data/selfuse'
import { useAssessments, vasRecord, SELF_USE_PATIENT_ID } from '../data/assessmentStore'
import { addMood, dayKey, mergeMoods, moodEntryFrom } from '../data/measures'
import type { Appointment } from '../data/scheduling'
import type { Duration } from '../types/domain'

import { useBackLayer } from './backStack'
import { UnlockSheet } from './UnlockSheet'
import { unseenUnlocks, type AchievementView } from '../gamification/achievements'
import { pickHomeChallenge, visibleChallenges, type ChallengeView } from '../gamification/challenges'
import { ChallengeCard } from './ChallengeCard'
import { ChallengeDetail } from './ChallengeDetail'
import { Shell, DESTS, type Dest } from '../ui2/Shell'
import { GroundProvider } from '../ui2/Ground'
import { MoodProvider } from '../ui2/MoodPill'
import { Path } from '../ui2/Path'
import { usePrescriptions } from '../ui2/prescriptions'

/* Home IS the library. There is no separate Explore tab: the rails, the
   pathways and the continue card are one screen, because a person opening the
   app wants to choose something, and a Home that only linked to the place
   where you choose was a hop with nothing in it. */
type Tab = 'home' | 'therapist' | 'path' | 'loops' | 'profile'


/* The rail's destinations and this surface's tabs are the same six things
   under two names. "Percurso" is the only one without a tab behind it yet —
   it is built at its own stop. */
const DEST_OF: Record<Tab, Dest> = {
  home: 'home', therapist: 'therapy', path: 'path',
  loops: 'loops', profile: 'profile',
}
/* Only the library stands on the colour of the mood. Every other mockup is
   the same photograph under a dark wash — a room you go into, rather than
   the shelf you browse. A screen gets the deep surface once it is ported. */
const DEEP: Tab[] = ['therapist', 'path', 'loops', 'profile']

const TAB_OF: Record<Dest, Tab> = {
  home: 'home', therapy: 'therapist', path: 'path',
  loops: 'loops', profile: 'profile',
}

type Overlay =
  | { kind: 'none' }
  | { kind: 'safety3' }
  | { kind: 'call' }

interface SelfUseAppProps {
  /** Testing hook: shorten every session. null = full length. */
  demoSeconds?: number | null
  onDemoToggle?: () => void
}

/** The catalog is loaded once for the whole surface, so Home, Explore and the
    player can never disagree about what a session offers. */
export function SelfUseApp(props: SelfUseAppProps) {
  return (
    <LiveCatalogProvider>
      <GroundProvider>
      {/* One tap from every screen — the first run, the player, a call, every
          tab (CRS-01). It used to float over the surface as a direct child of
          #root, where `#root > * { width: 100% }` stretched it across the
          screen and it sat on top of the primary buttons. It is now a slim
          bar ABOVE whatever the surface shows, in the flow, so it can never
          cover a control; on a desk the tab bar is at the top and carries it
          instead (see `.su-shell` in legal.css). */}
      <div className="su-shell">
        <div className="su-shell__bar su-studio">
          <HelpNowButton variant="bar" />
        </div>
        <SelfUseSurface {...props} />
      </div>
      </GroundProvider>
    </LiveCatalogProvider>
  )
}

function SelfUseSurface({ demoSeconds = null, onDemoToggle }: SelfUseAppProps) {
  const { t } = useI18n()
  const catalog = useCatalog()
  const { user, role, signOut } = useAuth()
  const dp = useDataProvider()
  const legal = useLegal()
  /* In an admin's preview the local state is keyed to the preview, not to
     whoever is signed in: a sales walkthrough must not write itself into the
     admin's own Self Use record, and must not read one either. */
  const storeId = previewing() ? PREVIEW_USER_ID : user?.id
  /* In a demo the person on screen is Mariana, not the salesperson signed in
     to the console — her name comes from the legal profile and her address
     has to come from the same place, or the profile card reads
     "Mariana Alves / comercial@goodloop.app" in front of a prospect. */
  const accountEmail = (previewing() ? demoProfile('person').email : user?.email) ?? ''
  const { state, update, reset, loaded: settingsLoaded } = useSelfUseStore(storeId)
  /* The catalog offers this person only what is recorded in their language
     and their form (owner's rule, 2026-10-21): tell it who is listening. */
  const setListener = useSetListener()
  useEffect(() => { setListener(state.addressedAs) }, [setListener, state.addressedAs])

  /* ---- the mood calendar's history (supabase/32-mood-readings.sql) ----

     The readings used to live in `localStorage` alone, and end-to-end
     testing reported the consequence: on every account the previous days
     were empty. Not the grid and not the colours — the only copy of a
     person's month was the one browser profile that happened to write it,
     so clearing site data, reinstalling, or opening the app on a second
     device showed an empty calendar, which does not read as "we lost this"
     but as "you never answered".

     So: the same arrangement the assessment queue already has. The record
     lives in Postgres, the local one is a CACHE — the month paints
     instantly from it and a dead connection never blanks it — and the two
     are MERGED, never replaced, in both directions. A reading given on a
     plane has to survive the next pull, and one given on the phone has to
     survive opening the laptop.

     Once per mount, which is the right number: a calendar is a history, and
     a history does not change while you are looking at it. */
  const moodsRef = useRef(state.moods)
  moodsRef.current = state.moods
  useEffect(() => {
    let active = true
    void dp.listMoods()
      .then((server) => {
        if (!active) return
        const local = moodsRef.current
        if (server.length) {
          update((s) => {
            const merged = mergeMoods(s.moods, server)
            return merged.length === s.moods.length ? s : { ...s, moods: merged }
          })
        }
        /* Whatever this device has and the server does not: a reading taken
           offline, or one written before the table existed. Pushed here
           rather than retried on a timer, because a mount is exactly when
           we have both lists in hand. */
        const known = new Set(server.map((m) => m.at))
        const unsent = local.filter((m) => !known.has(m.at))
        if (unsent.length) void dp.saveMoods(unsent).catch(() => undefined)
      })
      .catch(() => { /* offline, or the table is not there yet — the cache stands */ })
    return () => { active = false }
  }, [dp, update])
  const { update: updateAssessments } = useAssessments()
  const { state: therapy, update: updateTherapy } = useTherapyStore(storeId)

  const [tab, setTab] = useState<Tab>('home')
  /* Set by the door when a sign-in succeeded, and true only for the couple
     of seconds the background takes to travel from the person in the
     photograph out to the corner of the library. It is what gives the
     library its one entrance: the content waits for the rings and then
     fades up under them. Tapping Inicio later is not an arrival and gets
     nothing (brief 10.3 / 10.4). */
  const arriving = useArrived()
  /* Tapping the tab you are already on takes that tab back to its root, the
     way a phone's tab bar does: the Therapist tab left on "Find a therapist"
     used to stay there however often its tab was tapped. The counter keys the
     tab's view, so a re-tap remounts it at its first screen (and at the top). */
  const [tabReset, setTabReset] = useState(0)
  const selectTab = (id: Tab) => {
    if (id === tab) setTabReset((n) => n + 1)
    else setTab(id)
  }
  /* One search, shared by the top bar and the library's own header, so a
     query typed in either place is the same query. */
  const [query, setQuery] = useState('')
  const [launch, setLaunch] = useState<(Launch & { prescriptionId?: string }) | null>(null)
  const [overlay, setOverlay] = useState<Overlay>({ kind: 'none' })
  /* Percurso's list, read once for the whole surface. */
  const prescriptions = usePrescriptions(therapy)
  const videoOn = useFeature('video')

  /* The browser's back, one layer at a time (see backStack.ts). Registered in
     the order they can open, so the most recent is the one a press reaches.

     A tab other than Home goes back to Home, the way a phone's tab bar does:
     tabs are siblings, not a stack, so Profile → Progress → back is Home, not
     Profile. A sheet on top of a tab closes. A videocall is the exception — it
     has its own Leave, and a stray back gesture must not hang up on a
     therapist, so while a call is up the back is caught and does nothing. */
  useBackLayer(tab !== 'home', () => setTab('home'))
  useBackLayer(overlay.kind !== 'none', () => {
    if (overlay.kind === 'call') return
    setOverlay({ kind: 'none' })
  })

  /* Achievements unlocked, and the sheet that says so (SPEC §3.4).
     Read when the app opens, when it comes back to the foreground, and —
     since 2026-11-03, the POs — THE MOMENT A SESSION ENDS. It used to wait
     for the next open, so the one thing that unlocks an achievement was
     also the one thing that never showed it: somebody finished their first
     session, earned "First Loop", and heard about it the following day, if
     at all.

     What has not changed is where it is NOT shown: not on the post-session
     screen, which keeps its one metric and two actions (GAM-R6, RN-UX-03).
     The sheet opens over whatever screen the person lands back on once the
     player has closed — a second later, and never over the player, a
     launch or another sheet. */
  const [unlocks, setUnlocks] = useState<AchievementView[]>([])
  const [loopsView, setLoopsView] = useState<LoopsView>('hub')
  const checkUnlocks = useCallback(() => {
    if (document.visibilityState !== 'visible') return
    void dp.listMyAchievements()
      .then((rows) => setUnlocks(unseenUnlocks(rows)))
      .catch(() => { /* offline — they wait for the next open */ })
  }, [dp])
  useEffect(() => {
    checkUnlocks()
    document.addEventListener('visibilitychange', checkUnlocks)
    return () => { document.removeEventListener('visibilitychange', checkUnlocks) }
  }, [checkUnlocks, storeId])
  const closeUnlocks = () => {
    const ids = unlocks.map((a) => a.id)
    setUnlocks([])
    if (ids.length) void dp.markAchievementsSeen(ids).catch(() => { /* shown again next open */ })
  }
  const unlockSheetUp = unlocks.length > 0 && !launch && overlay.kind === 'none'
  useBackLayer(unlockSheetUp, closeUnlocks)

  /* Challenges (SPEC §5.5): read when the app opens and again after a
     session, for the one card on Home and its detail. */
  const [challenges, setChallenges] = useState<ChallengeView[]>([])
  const [challengeOpen, setChallengeOpen] = useState<string | null>(null)
  const loadChallenges = useCallback(() => {
    void dp.listMyChallenges().then(setChallenges).catch(() => setChallenges([]))
  }, [dp])
  useEffect(() => { loadChallenges() }, [loadChallenges, storeId])
  useBackLayer(challengeOpen !== null, () => setChallengeOpen(null))
  /* ---- WHICH CONTRACT this person is on ---------------------------------

     Two answers, and the ROW is the one that decides whether professional
     support is on (`conventionFor`, data/convention.ts):

       · the company row, through `my_convention` (supabase/47). This is
         where the contract lives: the commercial console writes it, and
         every company sold through that console is in no registry at all;
       · the registry — the built-in conventions plus whatever the
         deployment put in `VITE_COMPANY_CONVENTIONS` — which is how a pilot
         with no row yet is declared, and the only place an EAP and a term
         are written down.

     The row used to be asked ONLY when the registry had no answer, and the
     registry won when it did. So "an employee registered with the company
     code cannot see the therapist content" had two different causes wearing
     one face: a database where script 47 has not been run (no function, no
     row, nothing to read), and a code the registry happens to know, where
     the console could set the contract to Self Use + Professional Support
     and the app would go on reading the type baked into the build. It is
     asked whenever this person has a code now.

     A failed read is not an answer: `null` leaves the registry's verdict
     standing, exactly as before this existed. */
  const registered = useMemo(() => resolveCompanyCode(state.companyCode), [state.companyCode])
  const [contract, setContract] = useState<ContractRow | null>(null)
  useEffect(() => {
    if (!state.companyCode) { setContract(null); return }
    let alive = true
    void dp.getMyConvention()
      .then((r) => { if (alive) setContract(r) })
      .catch(() => { if (alive) setContract(null) })
    return () => { alive = false }
  }, [dp, state.companyCode])
  const convention = useMemo(
    () => conventionFor(state.companyCode, registered, contract),
    [state.companyCode, registered, contract],
  )
  /* THE ONE QUESTION every therapist-side surface asks. Computed here, next
     to the contract it comes from, because the rail is drawn from it before
     any of those surfaces exist. */
  const professional = hasProfessionalSupport(convention)

  /* ---- THE HEADPHONES, and whether they are still the same ones -------

     The check ran before every session, which is three taps in front of
     every session, and the PO who walked the app through asked whether that
     is a good experience. It runs once per device now (owner, 2025-11-30).

     What the every-session rule was protecting is real, though — "the
     headphones are not the same headphones" — so the two signals that
     say the output moved are watched here, on the device where the fact
     lives. The event catches a swap WHILE the app is open; the fingerprint
     catches one made while it was closed. Neither is reliable everywhere
     (Safari lists no audio outputs at all), which is why the pre-session
     card also offers the check by hand. See `lib/audioOutputs.ts`. */
  const [outputs, setOutputs] = useState<string>(UNKNOWN_OUTPUTS)
  useEffect(() => {
    let alive = true
    const read = () => { void fingerprintOutputs().then((f) => { if (alive) setOutputs(f) }) }
    read()
    const off = onOutputsChanged(() => {
      /* Stamped, not acted on: the person may be mid-session, and the next
         one is when the check is due. */
      update((st) => ({ ...st, stereoOutputsMovedAt: Date.now() }))
      read()
    })
    return () => { alive = false; off() }
  }, [update])

  const stereoNeeded = needsStereoCheck(
    {
      checkedAt: state.stereoCheckedAt,
      outputs: state.stereoOutputs,
      outputsMovedAt: state.stereoOutputsMovedAt,
    },
    outputs,
  )

  const hasCompany = Boolean(state.companyCode)

  /* ---- WHICH STOPS THIS PERSON HAS ------------------------------------

     Two of the five belong to the therapist side, and both are drawn only
     for somebody who can use them.

     "There may be a company that buys the software without the therapist
      module completely, meaning their employees will have only the
      self-guided part to use." That company is `self-use` on its row, and
     its employees were still given Terapia — a stop whose whole content
     was a page saying their plan does not include it, with a button back to
     the library — and Percurso, a list of what a clinician prescribed,
     which nobody can ever prescribe for them. An empty room is not a
     feature of the plan they bought. What the product has to say about
     professional support is said once, in Perfil, where it can be read
     without walking into it.

     PERCURSO needs professional support for the same reason: a path is a
     list of protocols a PROFESSIONAL parameterised. It was drawn for
     anybody with a company code at all, which is every self-guided
     employee.

     THE LINK IS CHECKED AS WELL, and it is what makes this safe: a
     therapist can connect somebody from their own console, and a company
     that lapses or is corrected to Self Use must not take a person's
     clinician, their next session and their prescriptions off the rail
     from under them. */
  const hasTherapy = professional || Boolean(therapy.link)
  const dests = useMemo<Dest[]>(
    () => DESTS.filter((d) => (d === 'therapy' || d === 'path' ? hasTherapy : true)),
    [hasTherapy],
  )
  /* Losing the plan while standing on one of them must not leave the person
     on a screen the rail no longer reaches. */
  useEffect(() => {
    if (!hasTherapy) setTab((cur) => (cur === 'path' || cur === 'therapist' ? 'home' : cur))
  }, [hasTherapy])
  /* WHERE "talk to a professional" GOES. PLY-4 ends every self-guided
     session and is a tier-D line that is the same for everybody (D-17), so
     it does not disappear with the plan — but for somebody whose company
     did not buy the therapist module it cannot lead to a stop that is not
     drawn. It leads to Perfil, where the card says what professional
     support is and who to ask for it. */
  const goProfessional = () => setTab(hasTherapy ? 'therapist' : 'profile')

  const mine = useMemo(() => visibleChallenges(challenges, hasCompany), [challenges, hasCompany])
  const homeChallenge = pickHomeChallenge(mine, Date.now())
  const openChallenge = mine.find((c) => c.id === challengeOpen) ?? null
  const eap = convention?.eap ?? null

  /* The real appointment is what makes a call possible: its id is the ROOM
     both devices join, and its start time is what opens the join window.
     Booking writes it, both sides read it, and neither has to be told a
     room id by hand. */
  const [appointment, setAppointment] = useState<Appointment | null>(null)
  const loadAppointment = useCallback(() => {
    void dp.getMyAppointment().then(setAppointment).catch(() => setAppointment(null))
  }, [dp])
  useEffect(loadAppointment, [loadAppointment])

  /* ------------------------------------------- what the server knows -----

     Both of these live in localStorage, which is right for a person's own
     device and wrong as the ONLY source: a session recorded on their phone,
     or a therapist who linked them from the console, exists in the database
     and this app could not see it. Signing in on a second device — or on a
     demo account provisioned entirely server-side — showed "you have not done
     a session yet" and no therapist, both of which were false.

     Merged, never replaced. The local copy is the newer one during a session
     and must survive; the server fills in what this device has not seen. */

  useEffect(() => {
    let alive = true
    void dp.listSessions()
      .then((rows) => {
        if (!alive || !rows.length) return
        update((s) => {
          /* MATCHED ON A WINDOW, not on an exact timestamp. A local log is
             stamped when the session ENDED (`finishSession`) and the record
             carries when it STARTED, so keying on equality never matched:
             every session a person finished came back from the server as a
             second one, and the profile counted it twice. Found while the
             demo person's month showed 22 sessions for the 14 she had done,
             but it is not a demo bug — it doubles a real history too, on
             the next open. Same length, started within the session's own
             span: that is the same session. */
          const same = (r: { startedAt: number; duration: number }) =>
            s.logs.some((l) => l.duration === r.duration && Math.abs(l.at - r.startedAt) <= (r.duration + 5) * 60_000)
          const extra = rows
            .filter((r) => !same(r))
            .map((r) => ({
              at: r.startedAt,
              /* The log is keyed by SESSION SLUG and the record carries a
                 protocol code; a code the catalog cannot place is kept with an
                 empty slug rather than dropped, so the count and the streak
                 stay true even when the name cannot be shown. */
              slug: SELF_USE_SESSIONS.find((x) => x.protocolCode === r.protocolCode)?.slug ?? '',
              duration: r.duration,
            }))
          if (!extra.length) return s
          return { ...s, logs: [...s.logs, ...extra].sort((a, b) => a.at - b.at) }
        })
      })
      .catch(() => { /* offline: the local history stands */ })
    return () => { alive = false }
  }, [dp, update])

  /* The company on the person's PROFILE, when this browser does not know one.
     Onboarding writes it locally; an account that never went through
     onboarding here — a second device, or one provisioned server-side — had no
     company, so the convention resolved to nothing and the app told them their
     plan has no professional support. A code typed here is never overwritten. */
  /* Asked once, and remembered on the ACCOUNT: somebody who answered on their
     phone is not asked again on a laptop. */
  useEffect(() => {
    if (state.addressedAs) return
    let alive = true
    void dp.getMyAddressedAs()
      .then((to) => {
        if (!alive || !to) return
        update((s) => (s.addressedAs ? s : { ...s, addressedAs: to }))
      })
      .catch(() => { /* offline: the gate asks, and writing it back retries */ })
    return () => { alive = false }
  }, [dp, state.addressedAs, update])

  useEffect(() => {
    if (state.companyCode) return
    let alive = true
    void dp.getMyCompanyCode()
      .then((code) => {
        if (!alive || !code) return
        update((s) => (s.companyCode ? s : { ...s, companyCode: code }))
      })
      .catch(() => { /* offline: no convention, which is the safe default */ })
    return () => { alive = false }
  }, [dp, state.companyCode, update])

  /* ---- the sweep: fixtures a previous build left in this browser -------

     The demo's company code and the demo's therapist are off unless a
     deployment asks for them (`demoFixturesOn`, data/mock.ts). That switch
     governs what the data layer HANDS OUT — and it arrived after people had
     already signed in to builds where the fixtures were on. Those builds
     wrote both into this browser, and local state outlives the deployment
     that wrote it: `gl.therapy.<account>` kept Dr. Ana Silva, with her
     sessions and her plan, on an account with no company at all.

     The link survived because the rule below deliberately protects a link
     IN USE — somebody mid-treatment whose company lapses must not lose
     their therapist. A seeded link is full of sessions, prescriptions and
     goals, so it looked exactly like one. The test is not how full it is:
     it is whether the person on the card exists.

     Clearing the cached company code is safe for the same reason caching it
     was: the effect above asks the account again on the next load, so a
     code that is really on the profile comes straight back. One that was
     never anything but furniture does not. */
  useEffect(() => {
    if (demoFixturesOn()) return
    update((s) => (isDemoTenantCode(s.companyCode) ? { ...s, companyCode: null } : s))
    updateTherapy(withoutFixtures)
  }, [update, updateTherapy])

  /* A therapist is what `self-use-plus` opens and nothing else opens
     (data/convention.ts). This read used to run for everybody and write
     whatever came back, so any surface that hands out a link — the demo
     provider does, to whoever signs in — gave a person with no company code
     a professional, a next session and a treatment plan. Ask only when the
     plan allows one.

     A link already in use is left alone: somebody mid-treatment whose
     company lapses must not lose their therapist from under them. What is
     dropped is an UNUSED link that should never have been written. */
  useEffect(() => {
    if (!professional) {
      updateTherapy((s) => {
        const l = s.link
        if (!l) return s
        const untouched = !l.sessions.length && !l.prescriptions.length && !l.goals.length
        return untouched ? { ...s, link: null } : s
      })
      return
    }
    let alive = true
    void dp.getMyTherapistLink()
      .then((found) => {
        if (!alive || !found) return
        updateTherapy((s) => {
          // a link already on this device wins: it carries the session
          // history, goals and intake this app has collected since
          if (s.link) return s
          return {
            request: null,
            link: linkFromServer(profileFor({ id: found.therapistId, name: found.therapistName }), found.since),
          }
        })
      })
      .catch(() => { /* no backend, or no therapist: State A stands */ })
    return () => { alive = false }
  }, [dp, updateTherapy])

  /* ------------------------------------------------------ first run -----

     There is no onboarding any more. A person registers and lands on the
     library: the seven screens that used to stand between the two — welcome,
     account, consents, four intake questions, a recommended pathway and a
     "ready for your first session?" flourish — are gone. Consent is taken at
     registration, which is the last honest moment to ask for it, and the
     company code is a field on the same form.

     Nobody is recommended a pathway any more either. They browse the Pathways
     rail and choose one, which is a smaller promise than a recommendation
     built from four questions.

     This effect is what "first run" now means: apply what registration
     answered and mark the account started. An account that arrives without a
     handoff — an existing person signing in on a new device — is marked
     started with usage consent only, because they consented when they
     registered and this device simply has not heard about it. */
  useEffect(() => {
    if (state.onboardedAt) return
    const signup = takeSignupIntake()
    const now = Date.now()
    update((s) => (s.onboardedAt ? s : {
      ...s,
      onboardedAt: now,
      companyCode: signup?.companyCode ?? s.companyCode,
      addressedAs: signup?.addressedAs ?? s.addressedAs,
      consents: {
        ...s.consents,
        usageAt: s.consents.usageAt ?? now,
        measurementAt: signup ? (signup.measurement ? now : null) : s.consents.measurementAt,
      },
    }))
  }, [state.onboardedAt, update])

  /* ----------------------------------------------------- the first run ---

     What the app IS, once, before anything else. Registration hands a person
     straight to a shelf of covers, and a shelf only works for someone who
     already knows what is on it — the POs' report was people opening Good
     Loop and not knowing what it does.

     Three cards answer that and then never appear again: `tutorialSeenAt` is
     stamped whether they read it or skip it, and it is stored with the rest
     of the person's state (per account, on this device, like `onboardedAt`).
     Profile → "How Good Loop Works" is where it lives from then on. */
  /* The acceptance lives server-side (LEG-01): a person who accepted the
     current version on another device is not asked again here, and one who
     accepted an OLDER version is (LEG-09). The local stamp is only a mirror
     for the device. Until the legal context has answered, nothing is shown
     rather than a screen that might be wrong. */
  /* An admin's preview runs on the mock data layer, which has no acceptance
     row for anybody, so the server-side check could never pass and the
     walkthrough opened on the legal first run instead of the library. The
     preview's seeded state carries its own `termsAt`; in preview (and only
     there — `previewing()` is an admin-only, per-tab flag) that stamp is
     enough. A real first-time person still sees the first run. */
  const termsAccepted = legal.accepted('terms')
    || (!legal.loaded && !!state.consents.termsAt)
    || (previewing() && role === 'admin' && !!state.consents.termsAt)
  if (legal.loaded && legal.profile && legal.accepted('terms') && !state.consents.termsAt) {
    update((s) => ({ ...s, consents: { ...s.consents, termsAt: Date.now() } }))
  }
  if (!termsAccepted || !state.tutorialSeenAt) {
    /* AND NOT UNTIL THE ACCOUNT HAS ANSWERED EITHER. `tutorialSeenAt` moved
       onto the account in script 40 precisely so a second device would not
       introduce the app again — but this device paints from its own cache
       first, and a device that has never seen this account caches `null`.
       So the three cards were drawn and then taken away a round trip later,
       and "I keep on receiving the Introductory Wizard" survived its own
       migration as a flash. `settingsLoaded` is false only while that one
       request is in flight, and a failure sets it true. */
    if (!legal.loaded || !settingsLoaded) return <div className="app-frame su-studio" />
    return (
      <FirstRun
        hasCompanyCode={!!convention}
        sponsorName={convention?.companyName}
        professional={professional}
        needsTerms={!termsAccepted}
        needsTutorial={!state.tutorialSeenAt}
        onAcceptTerms={() => update((s) => ({ ...s, consents: { ...s.consents, termsAt: Date.now() } }))}
        onDone={() => update((s) => ({ ...s, tutorialSeenAt: Date.now() }))}
      />
    )
  }

  /* Accounts from before the female recordings existed have no answer, and
     there is no default worth guessing — "male" is what they have silently
     been getting. Asked once, then never again. */
  if (!state.addressedAs) {
    return (
      <AddressedAsGate
        onChoose={(to) => {
          update((s) => ({ ...s, addressedAs: to }))
          void dp.setMyAddressedAs(to).catch(() => { /* retried by the hydrate above */ })
        }}
      />
    )
  }

  /* ------------------------------------------------------ the session --- */
  if (launch) {
    const session = catalog.sessions.find((x) => x.slug === launch.slug)
    /* A launch that resolves to nothing used to fall through to the tab UI
       with `launch` still set: the tap did nothing, no message, and the stale
       state sat there. Reachable through a prescription whose session left
       the catalog — so say what happened instead of appearing broken. */
    if (!session) {
      return (
        <div className="app-frame su-studio">
          <div className="screen screen--center">
            <div className="screen__body">
              <h2 className="display">{t('This session is not available')}</h2>
              <p className="lead">
                {t('It is no longer in the catalog. If your therapist prescribed it, they can prescribe it again.')}
              </p>
              <button className="btn btn--primary" onClick={() => setLaunch(null)}>{t('Go back')}</button>
            </div>
          </div>
        </div>
      )
    }
    if (session) {
      const pw = findPathway(catalog.pathways, state.pathway?.id)
      const planWeek = pw?.plan.find((w) => w.week === launch.pathwayWeek)
      const doneThisWeek = launch.pathwayWeek ? state.pathway?.done[launch.pathwayWeek] ?? 0 : 0
      const context = planWeek
        ? t('{done} of {total} this week.', { done: doneThisWeek + 1, total: weekCount(planWeek) })
        : undefined

      return (
        <SessionFlow
          session={session}
          duration={launch.duration}
          /* The gate above guarantees an answer; 'm' is only the type's
             floor, never a silent default anybody actually hears. */
          addressedAs={state.addressedAs ?? 'm'}
          contextLine={context}
          demoSeconds={demoSeconds}
          /* ONCE PER DEVICE, and again when the output changes (owner,
             2025-11-30). It ran before every session from 2026-11-03, for
             the reason SES-2 in `selfuse/Session.tsx` gives; that reason is
             now served by watching the outputs instead of by asking the
             person every time. A pass records WHAT it passed with, so the
             next session can tell whether it is still the same pair. */
          stereoNeeded={stereoNeeded}
          onStereoChecked={(passed) => {
            if (!passed) return
            update((st) => ({
              ...st,
              stereoCheckedAt: Date.now(),
              stereoOutputs: outputs,
              /* The move has been accounted for: clearing it is what stops
                 the check running for ever after one unplugged cable. */
              stereoOutputsMovedAt: null,
            }))
          }}
          onCancel={() => setLaunch(null)}
          onNeedSupport={() => { setLaunch(null); setOverlay({ kind: 'safety3' }) }}
          /* PLY-4: the end of every self-guided session links to a
             professional — the Therapist tab, which is also the way into
             professionally guided use (M1-06). */
          onFindProfessional={() => { setLaunch(null); goProfessional() }}
          onDone={(o) => { void finishSession(o) }}
        />
      )
    }
  }

  async function finishSession(o: SessionOutcome) {
    const l = launch
    setLaunch(null)

    /* THE MOOD CALENDAR FILLS ITSELF (POs, 2026-11-02). The reading taken
       after the session is today's entry — one per day, the latest answer
       winning — which is why Minha jornada no longer carries a "How was your
       day?" button. Nothing is written when the person skipped the sliders:
       an unanswered question is not a neutral mood.

       ABOVE the early-stop return below: Loops are what finishing earns, and
       how somebody feels is not a reward. A person who stopped at minute
       four still answered the question, and their answer is theirs. */
    if (o.moodPost) {
      const entry = moodEntryFrom(o.moodPost, o.completedAt)
      update((s) => ({ ...s, moods: addMood(s.moods, entry) }))
      /* Up it goes, so the square is still there on another device and after
         a cleared browser. Failure is not an error path: the entry is in the
         local record either way, and the next mount's pull finds it unsent
         and sends it. */
      void dp.saveMoods([entry]).catch(() => { /* offline — the next pull pushes it */ })
    }

    /* Ended early: the row is still recorded, and it earns NOTHING — a Loop
       is a minute of a protocol a person went through to the end (POs,
       2026-11-02; docs/gamification/SPEC.md §2.2). The row goes to the
       server anyway, because the minutes are real and a professional's
       history reads them; `credit_session()` is what decides they are worth
       zero, here and in the database, so no caller can disagree with it.
       The local log, the pathway, the "recent" shelf and the VAS stay what
       they were: completed sessions only. Under a minute there is nothing
       worth recording at all, so nothing is sent. */
    if (!o.completed) {
      const s = catalog.sessions.find((x) => x.slug === o.slug)
      if (s && o.listenedSec >= 60) {
        await dp.recordSession({
          id: `s-${o.startedAt}`, protocolCode: s.protocolCode, duration: o.duration,
          startedAt: o.startedAt, completedAt: o.endedAt, completed: false,
          listenedSec: o.listenedSec, stereoChecked: o.stereoChecked,
        }).catch(() => { /* offline — nothing else depends on it */ })
        loadChallenges()
        /* An unfinished session earns nothing, so it unlocks nothing — but
           the read is cheap and the alternative is a rule written twice. */
        checkUnlocks()
      }
      return
    }

    /* The session's two readings. They run in this channel as well as the
       therapist one and land in the same series, so a person who does both
       produces one trend rather than two half-trends that no one can
       compare. It needs no confirmation and is frozen the moment it is
       written. */
    if (typeof o.vasPre === 'number' && typeof o.vasPost === 'number') {
      updateAssessments((rs) => [...rs, vasRecord(SELF_USE_PATIENT_ID, o.vasPre as number, o.vasPost as number, o.completedAt)])
    }

    const session = catalog.sessions.find((x) => x.slug === o.slug)
    // The clinical record still goes through the data layer, keyed on the
    // protocol behind the session — that is what a therapist's history reads.
    if (session) {
      await dp
        .recordSession({
          id: `s-${o.startedAt}`,
          protocolCode: session.protocolCode,
          duration: o.duration,
          startedAt: o.startedAt,
          completedAt: o.endedAt,
          completed: true,
          listenedSec: o.listenedSec,
          stereoChecked: o.stereoChecked,
        })
        .catch(() => { /* offline — the local log below still holds */ })
    }

    /* The same completion test the update below makes, read from the state
       this session started from, so the server hears of a pathway the moment
       it is finished — and only then: pathways finished before this build
       never reach it, which is what keeps achievements from paying out
       retroactively. Outside the updater, because an updater must not have
       side effects. */
    if (!l?.prescriptionId && l?.pathwayWeek && state.pathway && !state.pathway.completedAt) {
      const p = findPathway(catalog.pathways, state.pathway.id)
      const done = { ...state.pathway.done, [l.pathwayWeek]: (state.pathway.done[l.pathwayWeek] ?? 0) + 1 }
      if (p && p.plan.every((w) => (done[w.week] ?? 0) >= weekCount(w))) {
        void dp.recordPathwayCompleted(p.id).catch(() => { /* offline — the pathway is still finished locally */ })
      }
    }

    update((s) => {
      const log = {
        at: o.completedAt,
        slug: o.slug,
        duration: o.duration,
        prescriptionId: l?.prescriptionId,
        pathwayWeek: l?.prescriptionId ? undefined : l?.pathwayWeek,
        feedback: o.feedback,
      }
      // A prescribed session belongs to the THERAPY, never to the pathway.
      if (l?.prescriptionId || !l?.pathwayWeek || !s.pathway) {
        return { ...s, logs: [...s.logs, log] }
      }
      const week = l.pathwayWeek
      const done = { ...s.pathway.done, [week]: (s.pathway.done[week] ?? 0) + 1 }
      const p = findPathway(catalog.pathways, s.pathway.id)
      const complete = p ? p.plan.every((w) => (done[w.week] ?? 0) >= weekCount(w)) : false
      return {
        ...s,
        logs: [...s.logs, log],
        pathway: { ...s.pathway, done, completedAt: complete ? Date.now() : s.pathway.completedAt },
        completedPathways: complete && p ? [...s.completedPathways, { id: p.id, at: Date.now() }] : s.completedPathways,
      }
    })

    if (l?.prescriptionId) {
      updateTherapy((s) =>
        s.link
          ? {
              ...s,
              link: {
                ...s.link,
                prescriptions: s.link.prescriptions.map((rx) =>
                  rx.id === l.prescriptionId
                    ? { ...rx, done: rx.done + 1, status: rx.done + 1 >= rx.perWeek ? 'completed' : 'active' }
                    : rx,
                ),
              },
            }
          : s,
      )
    }

    setTab(l?.prescriptionId ? 'therapist' : 'home')
    loadChallenges()
    /* The unlock sheet, now rather than tomorrow (POs, 2026-11-03). Last
       in the function, after recordSession has been awaited: it is that
       write which unlocks anything, and asking before it returned read
       the achievements the person had BEFORE the session they just
       finished. */
    checkUnlocks()
  }

  /* --------------------------------------------------------- overlays --- */
  if (overlay.kind === 'safety3') {
    return <SafetyLevel3 eap={eap} onClose={() => { setOverlay({ kind: 'none' }); setTab('home') }} />
  }
  if (overlay.kind === 'call' && therapy.link) {
    /* Gated HERE and not inside the component: PatientVideoCall opens the
       camera and the peer connection from its own hooks, so a switch read
       after they have run would have started the very thing it is meant to
       stop. */
    if (!videoOn) {
      return <FeatureOff area="video" onBack={() => { setOverlay({ kind: 'none' }); setTab('therapist') }} />
    }
    return (
      <PatientVideoCall
        name={displayName(accountEmail, legal.profile?.name)}
        addressedAs={state.addressedAs ?? 'm'}
        therapist={therapy.link.therapist}
        startsAt={appointment?.startsAtMs ?? therapy.link.nextSessionAt}
        roomId={appointment?.id ?? null}
        appointmentId={appointment?.id ?? null}
        demoSeconds={demoSeconds}
        onLeave={() => { setOverlay({ kind: 'none' }); setTab('therapist'); loadAppointment() }}
      />
    )
  }

  /* ------------------------------------------------------------ tabs ---- */

  function startPathway(id: PathwayId) {
    update((s) => ({ ...s, pathway: { id, startedAt: Date.now(), done: {} } }))
  }

  function startFromExplore(l: Launch) {
    setLaunch(l)
  }

  /* THE MONTHLY REPORT AND THE THERAPY REPORT ARE GONE (POs, 2026-11-06).
     They were two buttons at the foot of "Minha jornada", and that screen
     was removed; asked where the orphans should live, the owner's answer
     was to let them go with it. `selfuse/progressPdf.ts` and the sheet that
     showed the result went too — a PDF builder nothing calls is not a
     feature in reserve, it is a file the next person has to read before
     they can be sure of that. "Exportar meus dados" in Perfil → Privacidade
     stays: that one is the legal portability copy (DAT-01), a different
     job, and it is still reachable. */

  /**
   * The data-subject request (DAT-01, DAT-02): a request row with a 15-day
   * clock, and the machine-readable copy itself, in the twelve domains of
   * the DSR specification with an express nil for each domain that holds
   * nothing — the statement that no score or risk classification exists is
   * the most valuable sentence in the package (DSR spec 3.3). A
   * professional's clinical record is NOT here: it is routed, not refused
   * (4.3), and the file says who holds it.
   */
  async function exportRawData() {
    let requestId: string | null = null
    try {
      const req = await dp.createDataRequest('portability')
      requestId = req.id
    } catch { /* offline — the copy is still produced */ }
    const [acceptances, consents, wallet, loops] = await Promise.all([
      dp.listMyAcceptances().catch(() => []),
      dp.listMyConsents().catch(() => []),
      dp.getWallet().catch(() => null),
      dp.listLoopsLedger().catch(() => null),
    ])
    const pkg = buildDataExport({
      requestId,
      profile: legal.profile,
      email: user?.email ?? null,
      companyCode: state.companyCode,
      acceptances,
      consents,
      state,
      sessions: catalog.sessions,
      therapy: therapy.link
        ? {
            therapistName: therapy.link.therapist.name,
            sessions: therapy.link.sessions,
            selected: therapy.link.prescriptions,
          }
        : null,
      gamification: wallet && loops ? { wallet, loops } : null,
    })
    downloadJson(`good-loop-my-data-${dayKey(Date.now())}.json`, pkg)
  }

  /** DAT-06: the person's rows and login go; the local mirror goes with them. */
  async function deleteAccount() {
    try { await dp.deleteMyAccount() } catch { /* the server refused — nothing local is wiped either */ return }
    reset()
    void signOut()
  }

  return (
    /* The mood readings reach the top bar's pill through a context: the bar
       is on every screen and none of those screens has anything to do with
       the mood (`ui2/MoodPill.tsx`). */
    <MoodProvider moods={state.moods}>
    <Shell dest={DEST_OF[tab]} onDest={(d) => selectTab(TAB_OF[d])} dests={dests} surface={DEEP.includes(tab) ? 'deep' : 'mood'}>
      <div className={`tabview${arriving && tab === 'home' ? ' is-arriving' : ''}`} key={`${tab}:${tabReset}`}>
        {tab === 'home' && openChallenge && (
          <ChallengeDetail c={openChallenge} onBack={() => setChallengeOpen(null)} onStart={() => setChallengeOpen(null)} />
        )}
        {tab === 'home' && !openChallenge && (
          <Explore
            topCard={homeChallenge ? <ChallengeCard c={homeChallenge} onOpen={() => setChallengeOpen(homeChallenge.id)} /> : null}
            name={displayName(accountEmail, legal.profile?.name)}
            pathway={state.pathway}
            onStartPathway={startPathway}
            onStart={startFromExplore}
            query={query}
            onQuery={setQuery}
            sponsored={!!convention}
            professionalOffered={professional}
            onFindProfessional={goProfessional}
            /* Completed sessions, newest first, one entry per session. Not
               "continue listening": nothing is logged here when a session is
               ended early, so there is no position to resume — this is the
               honest version of that shelf, built from data that exists. */
            recent={[...new Set([...state.logs].sort((a, b) => b.at - a.at).map((l) => l.slug))].filter(Boolean).slice(0, 12)}
            saved={state.saved}
            onToggleSave={(slug) => update((s) => ({
              ...s,
              /* Newest first, so the rail reads as a list being built rather
                 than whatever order the library happens to be in. */
              saved: s.saved.includes(slug) ? s.saved.filter((x) => x !== slug) : [slug, ...s.saved],
            }))}
          />
        )}

        {tab === 'path' && (
          <Path
            name={displayName(accountEmail, legal.profile?.name)}
            therapistName={therapy.link?.therapist.name ?? null}
            prescriptions={prescriptions}
            onStart={(slug, duration, id) => setLaunch({ slug, duration, prescriptionId: id })}
          />
        )}

        {tab === 'therapist' && (
          <TherapistTab
            name={displayName(accountEmail, legal.profile?.name)}
            hasConvention={professional}
            therapy={therapy}
            update={updateTherapy}
            appointment={appointment}
            onAppointmentChanged={loadAppointment}
            onGoSelfUse={() => setTab('home')}
            onStartPrescription={(l, id) => setLaunch({ ...l, prescriptionId: id })}
            onJoinCall={() => setOverlay({ kind: 'call' })}
          />
        )}

        {tab === 'loops' && (
          <LoopsTab
            hasCompany={hasCompany}
            name={displayName(accountEmail, legal.profile?.name)}
            view={loopsView}
            onView={setLoopsView}
            onStartSession={() => setTab('home')}
          />
        )}

        {tab === 'profile' && (
          <ProfileTab
            name={accountName(accountEmail, legal.profile?.name)}
            email={accountEmail}
            convention={convention}
            hasTherapist={Boolean(therapy.link)}
            state={state}
            update={update}
            onLogout={() => void signOut()}
            onDeleteAccount={() => void deleteAccount()}
            onExport={() => void exportRawData()}
            onFindProfessional={goProfessional}
          />
        )}
      </div>

      {unlockSheetUp && (
        <UnlockSheet
          queue={unlocks}
          onSeeAll={() => { closeUnlocks(); setLoopsView('achievements'); setTab('loops') }}
          onClose={closeUnlocks}
        />
      )}


      {onDemoToggle && (
        <button className="dev-toggle su-dev" onClick={onDemoToggle}>
          {demoSeconds ? t('demo {n}s', { n: demoSeconds }) : t('full length')}
        </button>
      )}
    </Shell>
    </MoodProvider>
  )
}

/* ------------------------------------------------------------------------- */


function downloadJson(filename: string, data: unknown): void {
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    /* download blocked — the person can still read their data on screen */
  }
}

export type { Duration }
