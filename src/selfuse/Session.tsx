/* ============================================================================
   Self Use — the session experience (SES-1 … SES-5)

     SES-1  Pre-session card      set the pace before anything starts
     SES-2  Headphone check       EVERY session, between SES-1 and the player
     SES-3  Immersive player      eyes closed, no interaction needed after play
     SES-4  Post-session          Quick / Standard
     SES-5  Post-session          Deep — one extra re-orientation line

   The player is the screen the rest of the app exists to protect. Its rules:
   · Nothing is required of the person after they press play.
   · The screen follows the SIX PHASES: dim to near-black over Phase 1, the
     breathing orb in Phase 2, black through Phases 3–5, brighten over Phase 6.
   · Controls fade after 30 seconds; a tap brings them back.
   · The tab bar is hidden for the whole session (the shell handles that).
   · Leaving early asks first, and says plainly that progress is not saved.

   Phase 6 is re-orientation: NO metrics, NO celebration, NO pop-up. The
   post-session screen fades in only after the audio has finished.
   ============================================================================ */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BreathingOrb } from '../components/BreathingOrb'
import { SessionPlayer, playEarTone } from '../lib/audio'
import {
  startCheck, tonePlayed, markFailed, retryEar, checkPassed, anyFailed,
  type Ear, type SideState, type StereoState,
} from '../lib/stereoCheck'
import { FeatureOff } from '../app/FeatureOff'
import { useFeature } from '../app/useFeature'
import { useI18n } from '../i18n'
import { useLegal } from '../legal/LegalContext'
import { getProtocol, versionLengthSeconds } from '../data/protocols'
import { durationLabel } from '../data/selfuse'
import { audioPick, type ResolvedSession } from '../data/liveCatalog'
import type { Addressee } from '../tts/voiceLang'
import type { Duration } from '../types/domain'
import { Icon } from './icons'
import { MoodSliders } from './MoodSliders'
import { vasFromMood, type MoodPoint } from '../data/measures'
import { coverCssUrl, coverFor } from './artwork'
import { useBackLayer } from './backStack'
import { usePageSessionGround } from '../ui2/pageGround'

/* A catalog row can arrive without phases (an import that only carried a
   timeline). The standard six-phase split keeps the player's screen
   behaviour correct rather than dividing by an empty list. */
const STANDARD_FRACTIONS = [0.11, 0.16, 0.16, 0.38, 0.1, 0.09]

export type PostFeedback = 'relaxed' | 'neutral' | 'restless' | 'support'


export interface SessionOutcome {
  slug: string
  duration: Duration
  startedAt: number
  completedAt: number
  /** false when the person ended it early from the player. */
  completed: boolean
  /** When the audio stopped — the end of listening, not the moment the
      post-session screen was answered. */
  endedAt: number
  /** Seconds the audio actually played: pauses, the background and seeks
      add nothing. What the server credits Points from (capped there at the
      nominal length). */
  listenedSec: number
  /** The stereo check ran and passed before this session. */
  stereoChecked: boolean
  feedback?: PostFeedback
  /**
   * The two-slider reading, before and after.
   *
   * One instrument, two moments — the delta only means something because the
   * second reading is the same question as the first. Both axes run −1…+1
   * (`data/measures.ts`). Absent when the person did not answer: the question
   * is optional and skipping it must not be recorded as a middling mood.
   */
  moodPre?: MoodPoint
  moodPost?: MoodPoint
  /** The same reading as the 1–5 the assessment series has always carried,
      derived from the mood axis so that series keeps its shape. */
  vasPre?: number
  vasPost?: number
}

interface SessionFlowProps {
  session: ResolvedSession
  duration: Duration
  /** Pathway context line under the feedback row, e.g. "3 of 5 this week." */
  contextLine?: string
  /** Testing hook: shorten every session to N seconds. null = full length. */
  demoSeconds?: number | null
  /** Called when the check finishes. `passed` is false when the person tapped
      "continue anyway" after a wrong ear — the session still starts, but the
      check is not retired. */
  onStereoChecked: (passed: boolean) => void
  /**
   * Whether the headphone check has to run before this session.
   *
   * It ran before EVERY session (POs, 2026-11-03), and the PO who walked
   * the app through said what that costs: three taps in front of every
   * single session. It runs once per device now (owner, 2025-11-30) and
   * again the moment the output changes, which is what the every-session
   * rule was protecting ("the headphones are not the same headphones").
   * The app decides, because the fact lives on the device
   * (`lib/audioOutputs.ts`); this screen only obeys.
   */
  stereoNeeded: boolean
  onDone: (o: SessionOutcome) => void
  onCancel: () => void
  /** "Need support" — hands control to the Safety Gateway Level 3. */
  onNeedSupport: () => void
  /** How this person is addressed — which of the two recordings to play. */
  addressedAs: Addressee
  /** PLY-4: the link every self-guided session ends with (M1-06). */
  onFindProfessional: () => void
}

/* The safe-use note (PLY-1, CRS-06) is shown once, before the first audio
   session ever, on this device. A first-occurrence note is static in the
   sense that matters: every person gets it on the same trigger, and nothing
   about the person is inferred. */
/* v1 → v2 ON 2026-11-22, and the bump is the point. PLY-1 gained the one
   thing it never said — that the audio can put you to sleep, and that driving
   is not the only task that is wrong to be in the middle of. Everybody who
   dismissed v1 dismissed a note that did not carry that sentence, and a
   first-occurrence note keyed to the old text would never show them the new
   one. A second OK is a cheap price for the warning actually arriving. */
const SAFE_USE_KEY = 'gl.legal.safeuse.v2'
function safeUseSeen(): boolean {
  try { return localStorage.getItem(SAFE_USE_KEY) === '1' } catch { return true }
}
function markSafeUseSeen(): void {
  try { localStorage.setItem(SAFE_USE_KEY, '1') } catch { /* storage unavailable */ }
}

type Stage = 'pre' | 'stereo' | 'play' | 'post'

/* A session is a dark room on purpose: the screen goes out, the eyes close.
   `su-dark` keeps the night palette on every screen of the flow even when the
   rest of the app is set to daylight — see selfuse-studio.css § 06. */
const SESSION_FRAME = 'app-frame su-studio su-dark'

/**
 * Every screen of the session flow, standing on the protocol's own cover.
 *
 * The flow used to paint itself flat `su-dark` while the page behind it was
 * the surface's photograph (ui2/shell.css) — two grounds, meeting at the edge
 * of the frame. There is one now, and it is the picture of the session you
 * are about to hear, darkened enough to read on (`sessionGround`).
 *
 * The style sits on the ELEMENT, so leaving the session takes the standard
 * ground back by itself: there is no global to set and no cleanup to forget.
 */
function SessionFrame({ ground, children }: { ground: CSSProperties; children: ReactNode }) {
  return <div className={`${SESSION_FRAME} su-session`} style={ground}>{children}</div>
}

/** The cover of the session being played, as a full-bleed ground.

    It is set on the element AND, through `usePageSessionGround`, on the page
    — the element because the frame has to carry it even where the page is
    covered, the page because the Help now strip above the frame is
    transparent and was showing the app's own photograph through it (one
    screen, two pictures). The second one wins where both apply: see
    `data-gl-session` in `ui2/shell.css`. */
function useSessionGround(session: ResolvedSession): CSSProperties {
  const image = useMemo(
    () => coverCssUrl(coverFor(session.slug, session.theme, session.coverUrl)),
    [session.slug, session.theme, session.coverUrl],
  )
  usePageSessionGround(image)
  return useMemo(() => ({ ['--gl-session-image' as string]: image }), [image])
}

export function SessionFlow(props: SessionFlowProps) {
  const { session, duration, onCancel } = props
  /* The player kill switch. Checked HERE, above every stage, because this is
     the one door into playback: the pre-session screen, the stereo check and
     the player itself are all behind it. */
  const playerOn = useFeature('player')
  const ground = useSessionGround(session)
  const [stage, setStage] = useState<Stage>('pre')
  /* Before the audio starts, back is the screen's own back: leave the session.
     While it plays, the player catches it (below). Afterwards there is nothing
     to go back TO — the session happened — so the press is caught and the
     screen stays where the person can still answer how it went. */
  useBackLayer(true, () => {
    if (stage === 'pre' || stage === 'stereo') onCancel()
  })
  const startedAt = useRef(Date.now())
  const completed = useRef(true)
  const endedAt = useRef(0)
  const listenedSec = useRef(0)
  const stereoChecked = useRef(false)
  const moodPre = useRef<MoodPoint | null>(null)
  /* No "other language / other form" notice any more: a person is offered
     only versions recorded in their language and their form (owner's rule,
     2026-10-21; playableDurations + audioPick in data/liveCatalog). */
  /* BELOW every hook, never above one: flipping the switch changes this
     branch, and a conditional return over a useRef would change the hook
     count between renders and take the whole screen down with it. */
  if (!playerOn) return <FeatureOff area="player" onBack={onCancel} />

  /* Asked for by hand from the pre-session card, whatever the device
     says. Detection cannot be perfect — a browser that does not fire
     `devicechange` and will not list its outputs leaves nothing to compare
     — so somebody who has just changed headphones can always say so. */
  const [checkAgain, setCheckAgain] = useState(false)

  function begin(pre: MoodPoint | null) {
    moodPre.current = pre
    startedAt.current = Date.now()
    /* Straight to the audio when the check is not due. One button between
       the person and the session instead of two and two taps. */
    setStage(props.stereoNeeded || checkAgain ? 'stereo' : 'play')
  }

  if (stage === 'pre') {
    return (
      <PreSession
        session={session}
        duration={duration}
        onBegin={begin}
        onCancel={onCancel}
        /* Absent while the check is about to run anyway: offering to do a
           thing that is already happening is noise. */
        onCheckHeadphones={props.stereoNeeded || checkAgain ? undefined : () => setCheckAgain(true)}
      />
    )
  }
  if (stage === 'stereo') {
    return (
      <StereoCheck
        ground={ground}
        onDone={(passed) => { stereoChecked.current = passed; props.onStereoChecked(passed); setStage('play') }}
        onBack={onCancel}
      />
    )
  }
  if (stage === 'play') {
    return (
      <ImmersiveSession
        session={session}
        duration={duration}
        addressedAs={props.addressedAs}
        demoSeconds={props.demoSeconds ?? null}
        onEnd={(finished, listened) => {
          completed.current = finished
          endedAt.current = Date.now()
          listenedSec.current = listened
          setStage('post')
        }}
      />
    )
  }
  return (
    <PostSession
      session={session}
      duration={duration}
      contextLine={props.contextLine}
      onFeedback={(f, post) => {
        if (f === 'support') { props.onNeedSupport(); return }
        props.onDone({
          slug: session.slug,
          duration,
          startedAt: startedAt.current,
          completedAt: Date.now(),
          completed: completed.current,
          endedAt: endedAt.current || Date.now(),
          listenedSec: Math.round(listenedSec.current),
          stereoChecked: stereoChecked.current,
          feedback: f ?? undefined,
          moodPre: moodPre.current ?? undefined,
          moodPost: post ?? undefined,
          vasPre: moodPre.current ? vasFromMood(moodPre.current) : undefined,
          vasPost: post ? vasFromMood(post) : undefined,
        })
      }}
      onFindProfessional={props.onFindProfessional}
    />
  )
}

/* ------------------------------------------------------------- SES-1 ----- */

function PreSession({
  session,
  duration,
  onBegin,
  onCancel,
  onCheckHeadphones,
}: {
  session: ResolvedSession
  duration: Duration
  onBegin: (pre: MoodPoint | null) => void
  onCancel: () => void
  /** Absent when the check is about to run anyway. */
  onCheckHeadphones?: () => void
}) {
  const { t } = useI18n()
  const { m } = useLegal()
  const [mood, setMood] = useState<MoodPoint | null>(null)
  const [safeNote, setSafeNote] = useState(() => !safeUseSeen())
  const ground = useSessionGround(session)
  return (
    <SessionFrame ground={ground}>
      <div className="screen screen--center pre-session">
        <div className="screen__body pre-session__body">
          <span className="pre-session__len">{t('{n} min', { n: duration })}</span>
          <h2 className="display">{t(session.name)}</h2>
          {/* "Get comfortable." used to be the third of these. It left the
              screen when the safety line below the sliders arrived saying
              `Find a comfortable position.` in full — the two were a
              sentence apart and said the same thing twice. */}
          <ul className="pre-session__list">
            <li>{t('Find a quiet place.')}</li>
            <li>{t('Put on your headphones.')}</li>
          </ul>
          <p className="small muted"><Icon name="headphones" size={15} /> {t('Headphones recommended')}</p>
          {/* The check is not in front of every session any more, so this is
              how a person who has just swapped headphones gets it back. It
              is also the honest answer to detection that cannot be perfect:
              Safari does not list audio outputs at all. */}
          {onCheckHeadphones && (
            <button type="button" className="btn btn--quiet pre-session__recheck" onClick={onCheckHeadphones}>
              {t('Check my headphones')}
            </button>
          )}

          {/* Said before it plays, not discovered during it. A protocol gets
              its second recording when it is made; until then this is the
              honest version of "we only have one". */}
          {/* PLY-1 — once, before the first audio session (Tier C). */}
          {safeNote && (
            <div className="legal-note legal-note--safety" role="note">
              <p className="legal-note__text">{m('PLY-1')}</p>
              <button type="button" className="legal-note__ok" onClick={() => { markSafeUseSeen(); setSafeNote(false) }}>{t('OK')}</button>
            </div>
          )}

          {/* PLY-3 — optional, skippable, shown back only as the person's own
              history; never compared to a threshold, never labelled (M1-08).
              Two sliders rather than five faces (POs, 2026-11-02), and the
              question is asked in words that do not agree with a gender:
              nothing has been asked about that yet. */}
          <div className="vas-block">
            <p className="small">{t('How are you right now? — optional.')}</p>
            <MoodSliders value={mood} onChange={setMood} />
          </div>
        </div>
        <div className="screen__footer btn-stack">
          {/* PLY-2 — EVERY SESSION, not once (analysts, 2026-11-22). The
              drowsiness is the half of it a person needs in front of them
              each time, because the circumstances are what change: the same
              listener is at a desk on Tuesday and in a passenger seat on
              Friday. PLY-1 above fires once and then never again, so without
              this line the warning would live in one dismissed box.

              Two sentences, two homes, on purpose. The first is safety copy
              and comes from the catalogue by ID (MN-26 — no safety wording
              hard-coded outside it). The second is ordinary interface copy
              and goes through t() like the rest of the screen. They print as
              one paragraph, which is how the analysts wrote them. */}
          <p className="pre-session__safety" role="note">
            <strong>{m('PLY-2')}</strong>{' '}
            {t('Find a comfortable position. Close your eyes when you are ready.')}
          </p>
          <button className="btn btn--primary" onClick={() => onBegin(mood)}>
            {t('Begin Session')}
          </button>
          <button className="btn btn--quiet" onClick={onCancel}>{t('Cancel')}</button>
        </div>
      </div>
    </SessionFrame>
  )
}

/* ------------------------------------------------------------- SES-2 ----- */

/**
 * Two buttons. Tap each one, hear each side, Start appears.
 *
 * EVERY SESSION, AFTER THE MOOD QUESTION (POs, 2026-11-03). It used to run
 * once per device, on the first session ever, and then never again — which
 * is why the POs could not find it any more. Once is the wrong number: the
 * headphones are not the same headphones. A person who passed this in
 * October on wired earbuds is in November on one borrowed Bluetooth earpiece
 * with a flat left side, and a treatment that moves between the ears does
 * nothing at all for them. Two taps is the whole cost of knowing.
 *
 * The rules are in `lib/stereoCheck.ts`, with what this shape gives up and
 * why. What lives here is the screen, and the one thing it must not get
 * wrong: the tone plays from inside the TAP. Browsers start audio only in a
 * user-gesture call stack, so a tone played from an effect comes out of a
 * suspended context — silent, while the button turns green.
 *
 * Passing is the only way into the session. Back is the other door, and it
 * leaves the session rather than entering it.
 */
function SideButton({ ear, state, label, onPlay, onSilent }: {
  ear: Ear
  state: SideState
  label: string
  onPlay(ear: Ear): void
  onSilent(ear: Ear): void
}) {
  const { t } = useI18n()
  return (
    <div className="stereo2-side">
      <button
        type="button"
        className={`stereo2-btn is-${state}`}
        onClick={() => onPlay(ear)}
        aria-pressed={state === 'ok'}
      >
        <span className="stereo2-btn__mark" aria-hidden="true">
          {state === 'ok' ? '✓' : state === 'failed' ? '✕' : '♪'}
        </span>
        <span className="stereo2-btn__label">{label}</span>
      </button>
      {/* The only way a side goes red. Without it, green would mean "was
          tapped" rather than "was heard". */}
      {state !== 'failed' && (
        <button type="button" className="stereo2-silent" onClick={() => onSilent(ear)}>
          {t('I heard nothing on this side')}
        </button>
      )}
      {state === 'failed' && (
        <span className="stereo2-again">{t('Tap again to retry')}</span>
      )}
    </div>
  )
}

function StereoCheck({ ground, onDone, onBack }: { ground: CSSProperties; onDone: (passed: boolean) => void; onBack: () => void }) {
  const { t } = useI18n()
  const [check, setCheck] = useState<StereoState>(() => startCheck())
  /* No audio on this machine at all: the screen says so rather than asking
     somebody to confirm a sound that cannot be produced. */
  const [noAudio, setNoAudio] = useState(false)

  const play = useCallback((ear: Ear) => {
    const ok = playEarTone(ear)
    setNoAudio(!ok)
    setCheck((s) => (ok ? tonePlayed(s, ear) : retryEar(s, ear)))
  }, [])

  const silent = useCallback((ear: Ear) => { setCheck((s) => markFailed(s, ear)) }, [])
  const passed = checkPassed(check)

  return (
    <SessionFrame ground={ground}>
      <div className="screen screen--center stereo">
        <div className="screen__body stereo__body">
          <div className="stereo__art" aria-hidden="true"><Icon name="headphones" size={54} /></div>
          <h2 className="display">{t("Let's check your headphones")}</h2>
          <p className="lead">{t('Put your headphones on and tap each side. You should hear a tone in that ear.')}</p>

          <div className="stereo2-row">
            <SideButton ear="left" state={check.left} label={t('Left')} onPlay={play} onSilent={silent} />
            <SideButton ear="right" state={check.right} label={t('Right')} onPlay={play} onSilent={silent} />
          </div>

          {anyFailed(check) && (
            <p className="small stereo__warn">
              {t('Check that both sides are plugged in and worn the right way round, then tap that side again.')}
            </p>
          )}

          {noAudio && (
            <p className="small stereo__warn">
              {t('This device cannot play a sound right now, so the check cannot run.')}
            </p>
          )}

          {/* Only once both sides have been heard. */}
          {passed && (
            <button className="btn btn--primary stereo2-go" onClick={() => onDone(true)}>
              {t('Start')}
            </button>
          )}

          <button className="btn btn--quiet" onClick={onBack}>{t('Go back')}</button>
        </div>
      </div>
    </SessionFrame>
  )
}

/* ------------------------------------------------------------- SES-3 ----- */

function fmt(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Which of the six phases `elapsed` falls in, and how far through it is. */
function phaseAt(elapsed: number, total: number, fractions: number[]): { index: number; within: number } {
  let acc = 0
  for (let i = 0; i < fractions.length; i += 1) {
    const span = fractions[i] * total
    if (elapsed < acc + span || i === fractions.length - 1) {
      return { index: i, within: span > 0 ? Math.min(1, (elapsed - acc) / span) : 1 }
    }
    acc += span
  }
  return { index: fractions.length - 1, within: 1 }
}

const CONTROLS_FADE_MS = 30_000

function ImmersiveSession({
  session,
  duration,
  demoSeconds,
  addressedAs,
  onEnd,
}: {
  session: ResolvedSession
  duration: Duration
  demoSeconds: number | null
  addressedAs: Addressee
  onEnd: (completed: boolean, listenedSec: number) => void
}) {
  const { t, locale } = useI18n()
  const ground = useSessionGround(session)
  /*
   * The CATALOG ROW the session already carries is the authority, not the
   * runtime registry.
   *
   * `getProtocol()` reads a registry that is hydrated asynchronously from the
   * catalog. Until that lands — and for anything the hydration filtered out —
   * it returns the STATIC SEED, which has no `audioUrl` at all. Resolving
   * audio through it therefore played the placeholder bed even when a PO had
   * published a real mixdown, which is exactly the bug this fixes.
   */
  /* There is deliberately no last-resort protocol here. It used to fall back
     to GL-ANX 1.1, so a session whose protocol had been deleted, disabled or
     renamed played SOMETHING — a different protocol's phases over a
     placeholder bed — and looked like it had worked. Nothing is a safer
     outcome than the wrong thing played silently. */
  const protocol = session.entry ?? getProtocol(session.protocolCode)
  /* The recording that addresses this person — and whether it is the one
     they asked for. A protocol voiced for a man and not yet for a woman is
     still played, because an empty library is worse than a mismatched
     pronoun; `exact` is what lets the screen say so instead of letting her
     find out by being called "pronto". */
  const pick = protocol ? audioPick(protocol, duration, locale, addressedAs) : undefined
  const audioUrl = pick?.url
  const total = demoSeconds ?? (protocol ? versionLengthSeconds(protocol, duration) : duration * 60)
  const fractions = protocol?.phases.length ? protocol.phases.map((p) => p.fraction) : STANDARD_FRACTIONS
  /* Set when a published file existed but would not play. */
  const [audioFailed, setAudioFailed] = useState<string | null>(null)

  const [started, setStarted] = useState(false)
  const startedRef = useRef(false)
  startedRef.current = started
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [volume, setVolume] = useState(0.55)
  const [controls, setControls] = useState(true)
  const [confirmExit, setConfirmExit] = useState(false)
  /* The ✕ asks before it ends a session, so the back gesture asks too — and a
     second back, on that question, is "keep listening", the way back dismisses
     any dialog. A swipe must never end a session outright. */
  useBackLayer(true, () => {
    /* Nothing has started yet (the "Begin" screen, or a session that cannot
       play): there is nothing to interrupt, so back is that screen's Back. */
    if (!startedRef.current) { onEnd(false, 0); return }
    setConfirmExit((open) => !open)
  })

  /* While a finger (or the keyboard) is on the position control, the clock
     shows where it is being moved TO, not where the audio still is. Null
     when nobody is holding it. */

  const playerRef = useRef<SessionPlayer | null>(null)
  const tickRef = useRef<number | null>(null)
  const lastRef = useRef(0)
  const elapsedRef = useRef(0)
  /* Seconds of audio actually heard. Not elapsedRef: a seek moves that, and
     skipping to the end is not listening to the end. One tick never counts
     for more than a second, so a stalled timer cannot credit the stall. */
  const listenedRef = useRef(0)
  const playingRef = useRef(false)
  const endedRef = useRef(false)
  const fadeRef = useRef<number | null>(null)

  /* The position the screen is showing: where the session is, or where it is
     being dragged to. */
  const shown = elapsed
  const { index: phaseIdx, within } = phaseAt(shown, total, fractions)
  const isBreath = phaseIdx === 1
  const isClosing = phaseIdx === fractions.length - 1

  /* Phase 1 dims to near-black; Phases 2–5 stay dark; Phase 6 brings the light
     back over its own length so nobody is startled awake by a bright screen. */
  const veil = phaseIdx === 0 ? Math.min(0.9, within * 0.9) : isClosing ? 0.9 * (1 - within) : 0.9

  const cleanup = useCallback(() => {
    if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null }
    if (fadeRef.current) { clearTimeout(fadeRef.current); fadeRef.current = null }
    playerRef.current?.stop()
    playerRef.current = null
    playingRef.current = false
  }, [])

  useEffect(() => cleanup, [cleanup])

  const armFade = useCallback(() => {
    setControls(true)
    if (fadeRef.current) clearTimeout(fadeRef.current)
    fadeRef.current = window.setTimeout(() => setControls(false), CONTROLS_FADE_MS)
  }, [])

  function loop() {
    const now = Date.now()
    const dt = (now - lastRef.current) / 1000
    lastRef.current = now
    if (!playingRef.current) return
    elapsedRef.current += dt
    listenedRef.current += Math.min(dt, 1)
    if (elapsedRef.current >= total && !endedRef.current) {
      endedRef.current = true
      cleanup()
      onEnd(true, listenedRef.current)
      return
    }
    setElapsed(elapsedRef.current)
    /* Keep the OS progress bar honest. Cheap, and it is what makes the lock
       screen look like a real player rather than a notification. */
    playerRef.current?.reportPosition(elapsedRef.current)
  }

  async function begin() {
    setStarted(true)
    const p = new SessionPlayer({
      audioUrl,
      volume,
      onFallback: (reason) => setAudioFailed(reason),
      /* What the lock screen shows once the screen goes dark — which is the
         normal way this product is used, not an edge case. The session's own
         name, never the protocol code: a person reads "Calma e sicurezza",
         not "GL-ANX 1.1". */
      nowPlaying: {
        title: t(session.name),
        artist: 'goodloop',
        durationSec: total,
      },
    })
    playerRef.current = p
    await p.play()
    playingRef.current = true
    setPlaying(true)
    lastRef.current = Date.now()
    tickRef.current = window.setInterval(loop, 200)
    armFade()
  }

  /* ---- moving within the session ----
     A guided protocol has a shape, and for a long time this had no position
     control at all for that reason: you started at the beginning and you
     listened. What that meant in practice was that a person who fell asleep,
     or was interrupted at minute nine, had one option — begin again. The
     shape survives being re-entered; twelve minutes of a person's evening
     does not survive being spent twice.

     So: the bar is draggable, and it ends one second short of the end. A
     drag is a way to move inside a session, never a way to finish one — the
     session completes by being listened to, or not at all. */
  /* ---- THE TIMELINE DOES NOT MOVE (POs, 2026-11-06) -------------------

     This bar used to be draggable, and the reasoning for that is still in
     the history: a person interrupted at minute nine had one option, begin
     again, and twelve minutes of somebody's evening does not survive being
     spent twice.

     It is removed anyway, because a Loop is a minute of listening and a
     draggable bar is a way to earn one without listening — drag to the end,
     collect, repeat. The economy cannot be built on an honour system that
     the interface itself offers to break.

     What goes with it: the keyboard seek, and the LOCK SCREEN's scrubber,
     which was the same hole with the screen dark (`onSeekRequest` is no
     longer passed, so the OS is never offered a seek handler). What stays
     is pause, resume, volume and leaving — none of which skips anything.

     The bar is a readout now: it still shows every phase, which is what
     makes the shape of a session visible while it plays. */

  function toggle() {
    const p = playerRef.current
    if (!p) return
    if (playingRef.current) { p.pause(); playingRef.current = false; setPlaying(false) }
    else { void p.resume(); playingRef.current = true; setPlaying(true); lastRef.current = Date.now() }
    armFade()
  }

  /* ---- WHAT THOSE TWO BUTTONS DO --------------------------------------

     Asked after a walkthrough: "I'm just thinking whether the buttons − and
     + left and right of the play are clear about what they should achieve
     and useful to the user (isn't it simpler to change the volume with the
     actual buttons of the device?)".

     Half of that is a product decision and is the POs' and Giampiero's to
     take. The other half is a defect and is answered here: a bare − and a
     bare + beside a play button say nothing about WHICH quantity they
     change — skip, speed and loudness are all plausible, and the only thing
     on the screen that said "volume" was an `aria-label` nobody sees. They
     are speakers now, and the level shows itself for a moment when it
     moves, so one press tells you what the pair is for.

     Why an in-app volume exists at all, next to the phone's own keys: this
     player mixes its own tracks, and the engine's gain is not the device's
     output. A phone in a pocket for twenty-four minutes cannot be reached
     either. Neither of those makes a slider wrong — that is the open
     question. */
  const [volShown, setVolShown] = useState(false)
  const volTimer = useRef<number | null>(null)
  useEffect(() => () => { if (volTimer.current) window.clearTimeout(volTimer.current) }, [])

  function nudgeVolume(delta: number) {
    setVolume((v) => {
      const next = Math.min(1, Math.max(0, Number((v + delta).toFixed(2))))
      playerRef.current?.setVolume(next)
      return next
    })
    setVolShown(true)
    if (volTimer.current) window.clearTimeout(volTimer.current)
    volTimer.current = window.setTimeout(() => setVolShown(false), 1600)
    armFade()
  }

  function exitNow() {
    if (endedRef.current) return
    endedRef.current = true
    cleanup()
    onEnd(false, listenedRef.current)
  }

  // Backgrounding the app pauses rather than races the timer on.
  useEffect(() => {
    function onHidden() {
      if (document.hidden && playingRef.current) {
        playerRef.current?.pause()
        playingRef.current = false
        setPlaying(false)
        setControls(true)
      }
    }
    document.addEventListener('visibilitychange', onHidden)
    return () => document.removeEventListener('visibilitychange', onHidden)
  }, [])

  /* Every hook above has run, so this return is safe. The session cannot be
     played: rather than substituting another protocol, say so. */
  if (!protocol) {
    return (
      <SessionFrame ground={ground}>
        <div className="player">
          <div className="fade-in player__ready">
            <p className="lead player__readytext">
              {t('This session is not available at the moment. Your therapist or the goodloop team can restore it.')}
            </p>
            <button className="btn btn--light player__begin" onClick={() => onEnd(false, 0)}>{t('Back')}</button>
          </div>
        </div>
      </SessionFrame>
    )
  }

  if (!started) {
    return (
      <SessionFrame ground={ground}>
        <div className="player">
          <div className="fade-in player__ready">
            <BreathingOrb size={150} breathing={false} />
            <p className="lead player__readytext">
              {t("Find a comfortable position. Close your eyes when you're ready.")}
            </p>
            <button className="btn btn--light player__begin" onClick={begin}><Icon name="play" size={18} /> {t('Begin')}</button>
            {!audioUrl && (
              <p className="small player__placeholder">
                {t('No recorded voice is published for this length yet — this plays an ambient bed.')}
              </p>
            )}
          </div>
        </div>
      </SessionFrame>
    )
  }

  const showControls = controls || !playing
  const pct = total > 0 ? Math.max(0, Math.min(100, (shown / total) * 100)) : 0

  return (
    <SessionFrame ground={ground}>
      <div className="player" onClick={armFade}>
        {/* The orb, for the WHOLE session, not only phase 2.
            It used to appear during the breathing phase and be replaced by a
            flat radial glow everywhere else, so a twelve-minute session was
            eleven minutes of a still screen. It is the one thing on here that
            says the session is running — it breathes while the audio plays and
            holds still when paused, which is also the honest signal. */}
        <div className="player__orb">
          <BreathingOrb size={216} breathing={playing} />
        </div>
        <div className="player__veil" style={{ opacity: veil }} />

        {isBreath && controls && !audioFailed && <div className="player__hint">{t('Breathe in…')}</div>}
        {audioFailed && controls && (
          <div className="player__hint player__hint--warn">
            {t('The recorded audio could not be played, so this is the ambient bed.')}
          </div>
        )}

        <div
          className="hud"
          style={{ opacity: showControls ? 1 : 0, pointerEvents: showControls ? 'auto' : 'none' }}
        >
          <div className="hud__top">
            <button
              className="hud__x"
              onClick={(e) => { e.stopPropagation(); setConfirmExit(true) }}
              aria-label={t('End session')}
            >
              <Icon name="close" size={18} />
            </button>
            {/* A person reads WHICH PHASE they are in and never the phase's
                clinical NAME: "Processing" and "Integration" are the
                therapeutic-arc framing Path A strips from anything
                client-facing (Lexicon_Avoid 16).

                The word is "phase" and it used to be "part". Everything the
                methodology says out loud is already phases — "sei fasi in
                ogni sessione" on the public page, "fasi per sessione" in the
                numbers, "fases estruturadas" in the app's own science card —
                so a player that counted PARTS was the one surface using a
                second word for the thing the whole product is built on. The
                number it counts is unchanged. */}
            <span className="hud__phase">{t('Phase {n} of {total}', { n: phaseIdx + 1, total: session.entry?.phases.length ?? 6 })}</span>
            <span className="hud__spacer" aria-hidden="true" />
          </div>

          {/* The clock belongs UNDER the orb, at the size a person can read
              with their eyes half closed — it was in the top bar beside the
              phase label, where a 46px numeral has nowhere to go. */}
          <div className="hud__foot">
            <div className="hud__meta">
              <span className="hud__time">{fmt(shown)}</span>
              <span className="hud__sub">{t(session.name)} · {t('{n} min', { n: duration })}</span>
            </div>

            {/* Every phase at once, so the shape of the session is visible
                rather than only the one it is in. A READOUT, not a control:
                see the block above `toggle` for why it stopped being
                draggable. */}
            <div
              className="hud__seek is-fixed"
              role="img"
              aria-label={`${t('Position in the session')}: ${fmt(shown)} / ${fmt(total)}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="hud__ticks" aria-hidden="true">
                {fractions.map((f, i) => (
                  <i
                    key={i}
                    style={i === phaseIdx
                      ? ({ flex: f, '--within': `${Math.round(within * 100)}%` } as CSSProperties)
                      : { flex: f }}
                    className={i < phaseIdx ? 'is-done' : i === phaseIdx ? 'is-now' : undefined}
                  />
                ))}
              </div>
              {/* The line that says where the audio is — the thing a person
                  was already looking for, now with something to take hold
                  of. */}
              <div className="hud__knob" style={{ '--pos': `${pct}%` } as CSSProperties} aria-hidden="true" />
            </div>

            {/* The level, only while it is moving. It is also the only
                thing on this screen that names the quantity those two
                buttons change. */}
            <div className={`hud__vol${volShown ? ' is-on' : ''}`} aria-hidden="true">
              <Icon name="volumeDown" size={15} />
              <span>{t('Volume')} {Math.round(volume * 100)}%</span>
            </div>

            <div className="hud__controls">
            <button
              className="hud__btn"
              onClick={(e) => { e.stopPropagation(); nudgeVolume(-0.1) }}
              aria-label={t('Volume down')}
              title={t('Volume down')}
            >
              <Icon name="volumeDown" size={22} />
            </button>
            <button
              className="hud__btn hud__btn--play"
              onClick={(e) => { e.stopPropagation(); toggle() }}
              aria-label={playing ? t('Pause') : t('Resume')}
            >
              <Icon name={playing ? 'pause' : 'play'} size={26} />
            </button>
            <button
              className="hud__btn"
              onClick={(e) => { e.stopPropagation(); nudgeVolume(0.1) }}
              aria-label={t('Volume up')}
              title={t('Volume up')}
            >
              <Icon name="volumeUp" size={22} />
            </button>
            </div>
          </div>
        </div>

        {confirmExit && (
          <div className="player__confirm" onClick={(e) => e.stopPropagation()}>
            {/* Said warmly, and said straight (POs, 2026-11-06). Two
                sentences, in this order: what leaving costs, and why
                staying is worth it. The second one describes the PROTOCOL
                — the closing phase is re-orientation, which is a fact
                about the audio — and promises nothing about how the person
                will feel afterwards (MN-05, M1-08). */}
            <div className="player__confirmbox fade-in">
              <p>{t('If you stop now, this session earns no LOOPS — they are for the ones you go all the way through.')}</p>
              <p className="player__confirmwarm">{t('And the last minutes are the ones that bring you back gently. Stay with it if you can.')}</p>
              <div className="chip-row">
                <button className="btn btn--light" onClick={() => setConfirmExit(false)}>{t('Keep listening')}</button>
                <button className="btn btn--light" onClick={exitNow}>{t('End session')}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </SessionFrame>
  )
}

/* --------------------------------------------------------- SES-4 / SES-5 -- */

function PostSession({
  session,
  duration,
  contextLine,
  onFeedback,
  onFindProfessional,
}: {
  session: ResolvedSession
  duration: Duration
  contextLine?: string
  onFeedback: (f: PostFeedback | null, post: MoodPoint | null) => void
  onFindProfessional: () => void
}) {
  const { t } = useI18n()
  const { m } = useLegal()
  const [picked, setPicked] = useState<PostFeedback | null>(null)
  const [mood, setMood] = useState<MoodPoint | null>(null)
  const ground = useSessionGround(session)
  const isDeep = duration === 24

  function choose(f: PostFeedback) {
    setPicked(f)
    // Support hands over immediately rather than waiting for the person to
    // press on to the next screen first.
    if (f === 'support') onFeedback('support', mood)
  }

  return (
    <SessionFrame ground={ground}>
      <div className="screen screen--center post fade-in">
        <div className="screen__body post__body">
          <h2 className="display">{t('Well done')}</h2>
          <p className="muted post__what">{t(session.name)} · {t('{n} min', { n: duration })}</p>
          {isDeep && <p className="lead post__reorient">{t('Take a moment before moving on.')}</p>}

          {/* ONE question, asked once, with the same instrument as before the
              session — the delta between the two is the only thing here that
              means anything, and it exists because it is the same question.

              This is also the only place the mood calendar is filled from:
              this answer IS today's entry (`selfuse/SelfUseApp.tsx`), which
              is why that screen no longer has a button of its own. */}
          <div className="vas-block">
            <p className="small">{t('How are you right now? — optional.')}</p>
            <MoodSliders value={mood} onChange={setMood} />
          </div>

          {/* PLY-4 — the one link every self-guided session ends with: a
              professional. Static, the same for everyone (D-17). */}
          <button type="button" className="legal-link post__pro" onClick={onFindProfessional}>{m('PLY-4')}</button>

          {/* The way out. A door, standing open. */}
          <button className="btn btn--quiet post__support" onClick={() => choose('support')}>
            <Icon name="support" size={16} /> {t('I need support')}
          </button>

          {contextLine && <p className="small muted post__context">{contextLine}</p>}
        </div>

        <div className="screen__footer">
          <button className="btn btn--primary" onClick={() => onFeedback(picked, mood)}>
            {t('Back to Home')}
          </button>
        </div>
      </div>
    </SessionFrame>
  )
}

export { durationLabel }
