/* ============================================================================
   Self Use — Profile

     menu          the rows below, Log Out, and the static line (SafetyLevel1)
     account       rectification (DAT-07): name, personal e-mail, country,
                   language, appearance
     notifications the reminder switches
     prefs         session preferences
     privacy       the optional consents, one toggle each, withdrawable
                   without closing the account (LEG-04/05); the sponsorship
                   line (SET-7); "Download your data" (SET-4, DAT-01) and
                   "Close account"
     delete        the export offer (SET-5) then the deletion with its
                   retention explanation (SET-6, DAT-06), armed by typing
     report        a content report or a complaint (Terms cl. 9 / cl. 19)
     tutorial      the explainer again
     help          support, report, Help now
     about         the legal information (Tier E: pull only)

   Every consent switch records an event with the wording the person saw
   through the legal context (server-side), and mirrors the four purposes the
   rest of the app reads into the local store. Nothing here is pre-ticked.
   ============================================================================ */

import { useEffect, useState } from 'react'
import { useI18n, LOCALES, type Locale } from '../i18n'
import { SafetyLevel1 } from './Safety'
import { DURATIONS, INTAKE_TIMES, durationLabel } from '../data/selfuse'
import { streakDays, type SelfUseState } from '../data/selfUseStore'
import type { Duration } from '../types/domain'
import { conventionLabel, hasProfessionalSupport, type Convention } from '../data/convention'
import { useBackLayer } from './backStack'
import { useDataProvider } from '../data/provider'
import { Icon } from './icons'
import { BreathingOrb } from '../components/BreathingOrb'
import { TopBar, PageTitle } from '../ui2/TopBar'
import { initialsOf } from '../ui2/Home'
import { GROUND_OPTIONS, setGround, useGround, type Ground } from '../ui2/groundChoice'
import { useLegal } from '../legal/LegalContext'
import { useAuth, WRONG_PASSWORD } from '../auth/auth'
import { LegalSheet } from '../legal/LegalPage'
import { HelpNowButton } from '../legal/HelpNow'
import { SUPPORTED_COUNTRIES, OTHER_COUNTRIES } from '../legal/market'
import { LEGAL_VERSION, type LegalDocId } from '../legal/types'
import type { ConsentPurpose, ReportKind } from '../legal/records'
import { GEO_CONSENT_LABEL, GEO_CONSENT_NOTE, ProfileCity } from './Coletivas'

interface ProfileProps {
  name: string
  email: string
  convention: Convention | null
  hasTherapist: boolean
  state: SelfUseState
  update: (fn: (s: SelfUseState) => SelfUseState) => void
  onLogout: () => void
  onDeleteAccount: () => void
  onExport: () => void
  onFindProfessional: () => void
}

type Page = 'menu' | 'account' | 'notifications' | 'prefs' | 'privacy' | 'tutorial' | 'help' | 'about' | 'delete' | 'report' | 'contact' | 'suggest'

export function ProfileTab(props: ProfileProps) {
  const { t } = useI18n()
  const [page, setPage] = useState<Page>('menu')
  const UNDER_HELP: Page[] = ['report', 'contact', 'suggest']
  useBackLayer(page !== 'menu', () => setPage(page === 'delete' ? 'privacy' : UNDER_HELP.includes(page) ? 'help' : 'menu'))

  if (page !== 'menu') {
    const back = () => setPage('menu')
    /* `profile` on the subscreens too, not just the menu: it is what gives
       them the same centred measure as the therapist tab on a desktop.
       Without it they were bare `su-page`, which is uncapped by design. */
    return (
      <div className="su-page profile">
        <button className="su-back" onClick={back}>‹ {t('Back')}</button>
        {page === 'account' && <AccountSettings {...props} />}
        {page === 'notifications' && <NotificationSettings {...props} />}
        {page === 'prefs' && <SessionPrefs {...props} />}
        {page === 'privacy' && <PrivacyData {...props} onDelete={() => setPage('delete')} />}
        {page === 'tutorial' && <Tutorial hasTherapistConvention={props.convention?.type === 'self-use-plus'} onDone={back} />}
        {page === 'help' && (
          <Help
            onReport={() => setPage('report')}
            onContact={() => setPage('contact')}
            onSuggest={() => setPage('suggest')}
          />
        )}
        {page === 'report' && <ReportForm onDone={() => setPage('help')} />}
        {page === 'contact' && <WriteToUs kind="support" />}
        {page === 'suggest' && <WriteToUs kind="suggestion" />}
        {page === 'about' && <About />}
        {page === 'delete' && <DeleteAccount onCancel={() => setPage('privacy')} onConfirm={props.onDeleteAccount} onExport={props.onExport} />}
      </div>
    )
  }

  /* The three figures: finished sessions, the minutes they came to, and the
     run of days. All three are already counted — streakDays() is the app's
     own rule about what breaks a run and what does not. */
  const sessions = props.state.logs.length
  const minutes = props.state.logs.reduce((n, l) => n + l.duration, 0)
  const streak = streakDays(props.state.logs)

  /* Is the therapist side actually open to this person? The same test the
     rail uses, and for the same two halves: the contract on their company's
     row, or a clinician who connected them from their own console
     (`selfuse/SelfUseApp.tsx`). */
  const therapyOpen = hasProfessionalSupport(props.convention) || props.hasTherapist

  const rows: { id: Page; label: string }[] = [
    { id: 'account', label: 'Account Settings' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'prefs', label: 'Session Preferences' },
    { id: 'privacy', label: 'Privacy & Data' },
  ]

  /* These three used to be loose full-width rows below the cards, under no
     heading: "Como funciona a Good Loop" sat outside every box on the
     screen, which is both the odd one out and the first thing a new person
     looks for. It is a box like the others now, and it says what it is. */
  const about: { id: Page; label: string }[] = [
    { id: 'tutorial', label: 'How goodloop Works' },
    { id: 'help', label: 'Help & Support' },
    { id: 'about', label: 'Legal information' },
  ]

  return (
    <>
      <TopBar name={props.name} />
      <PageTitle title={t('Profile')} />

      {/* FOUR boxes, all the same box: who you are, your settings, the
          professional offer, and Good Loop itself. Two by two on a desk, one
          column on a phone, and every cell the height of its row — the
          screen used to be three cards of three different heights with two
          loose rows hanging off the bottom of them. Each one is a door the
          app already had: the rows are the same pages, in the same order,
          and nothing here sets a preference it does not own. */}
      <section className="g2x2">
        <article className="glass pf2-card">
          <div className="pf2-id">
            <span className="pf2-avatar" aria-hidden="true">{initialsOf(props.name)}</span>
            <div className="pf2-who">
              <strong>{props.name}</strong>
              <span className="call2-note">{props.email}</span>
            </div>
          </div>

          {/* ONE OF ANYTHING IS SINGULAR. Somebody's first week here reads
              "1 sessões · 1 minutos · 1 dias seguidos" — three plurals
              around three ones, on the screen that is supposed to tell them
              they have started. Italian and Portuguese inflect; so does the
              English these keys are written in. */}
          {/* THE NUMBER OVER THE WORD, not beside it (POs). Side by side, each
              box had to hold a figure and a word on one line in 95px, and
              "198 minutos" did not fit: the word ran out past the border of
              its own box. The label is a span rather than a bare text node
              so it can be given a line height and allowed to wrap — "dias
              seguidos" takes two lines and the three boxes stay level. */}
          {/* AND THE THREE BOXES TAKE THE SLACK. This card is one cell of a
              2x2 grid whose cells share a height, and it is the cell with
              the least to say: it used to end with a spacer that pushed Sair
              to the floor, which left a hand's width of nothing between the
              figures and the button. Reported with the hole circled. The row
              grows instead (`.pf2-stats`, call.css), the figures stay
              centred in their boxes, and the card has no gap in it. */}
          <div className="pf2-stats">
            <span className="pf2-stat">
              <b>{sessions}</b>
              <span className="pf2-stat__of">{t(sessions === 1 ? 'session' : 'sessions')}</span>
            </span>
            <span className="pf2-stat">
              <b>{minutes}</b>
              <span className="pf2-stat__of">{t(minutes === 1 ? 'minute' : 'minutes')}</span>
            </span>
            <span className="pf2-stat">
              <b>{streak}</b>
              <span className="pf2-stat__of">{t(streak === 1 ? 'day in a row' : 'days in a row')}</span>
            </span>
          </div>

          {/* The word had nothing beside it, which on a card of figures and
              rows read as one more row. The door says what it does. */}
          <button type="button" className="glass-btn call2-pill pf2-out" onClick={props.onLogout}>
            <Icon name="exit" size={18} />
            {t('Log Out')}
          </button>
        </article>

        <article className="glass pf2-card">
          {/* "Settings", not "Session Preferences" — that is one of the rows
              under it, and a heading that repeats a row is a heading that
              says nothing. */}
          <h2 className="call2-pane__h">{t('Settings')}</h2>
          <ul className="pf2-rows">
            {rows.map((r) => (
              <li key={r.id}>
                <button type="button" className="pf2-row" onClick={() => setPage(r.id)}>
                  <span>{t(r.label)}</span>
                  <span aria-hidden="true">›</span>
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="glass pf2-card">
          {/* WHO CAN ACTUALLY GET THIS, said before the offer and not after
              it (POs). Guided sessions with a licensed professional come
              with a company's contract; a person who signed up on their own
              reads the card, taps "Encontrar um terapeuta" and finds out at
              the end. The flag is at the top of the box because that is
              where it saves somebody the walk. */}
          <span className="pf2-flag">{t('Exclusive access with corporate contracts')}</span>
          <span className="pf2-tile" aria-hidden="true"><Icon name="therapist" size={20} /></span>
          <h2 className="pf2-h">{t('Professional support, when you need it')}</h2>
          <p className="call2-note">{t('Connect with a licensed professional for guided sessions tailored to your needs.')}</p>
          <div style={{ flex: 1 }} />
          {/* AND THIS IS WHERE IT IS SAID, for everybody who does not have
              it. A company can buy the software without the therapist
              module at all, and its employees used to carry a Terapia stop
              whose only content was a page telling them their plan does not
              include it. The stop is not drawn for them any more
              (`selfuse/SelfUseApp.tsx`), so this card is the one place the
              product says what else exists — which is what it was already
              for, for anybody who signed up on their own. No button: there
              is nothing behind it for them, and an offer that opens an
              empty room is worse than a sentence. */}
          {therapyOpen ? (
            <button type="button" className="call2-act" onClick={props.onFindProfessional}>
              {props.hasTherapist ? t('Therapy') : t('Find a therapist')}
            </button>
          ) : (
            <p className="small muted">
              {props.convention
                ? t("Your company's plan is the audio library on its own. Your HR team can say whether therapist-led sessions can be added to it.")
                : t('It comes with a company contract. If your employer offers goodloop, ask your HR team for the company code.')}
            </p>
          )}
        </article>

        <article className="glass pf2-card">
          <h2 className="call2-pane__h">{t('goodloop')}</h2>
          <ul className="pf2-rows">
            {about.map((r) => (
              <li key={r.id}>
                <button type="button" className="pf2-row" onClick={() => setPage(r.id)}>
                  <span>{t(r.label)}</span>
                  <span aria-hidden="true">›</span>
                </button>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <SafetyLevel1 />
    </>
  )
}

/* ------------------------------------------------------------------------- */

/**
 * Rectification (DAT-07): what the person told us, editable by them.
 *
 * The screen is a FORM, and it now behaves like one.
 *
 * It used to have its one Save button in the middle, with Language and
 * Appearance below it — two settings that commit the instant you touch them,
 * sitting under a button that commits the four above it. One screen, two
 * rules, and no way to tell from looking which field obeyed which. A person
 * who changed their name, then their language, then left, had saved exactly
 * one of the two, and the screen never said so.
 *
 * Now: one Save, at the top where it is always in reach and again at the
 * end of the screen where the eye lands after the last field; it is live
 * only while something is actually unsaved; and every field under it says
 * plainly whether it is saved to the account or kept on this device.
 */
function AccountSettings({ name, email, convention, state }: ProfileProps) {
  const { t, locale, setLocale } = useI18n()
  const dp = useDataProvider()
  const legal = useLegal()
  const ground = useGround()
  const [draftName, setDraftName] = useState(name)
  const [personalEmail, setPersonalEmail] = useState('')
  const [country, setCountry] = useState('')
  const [saved, setSaved] = useState<'idle' | 'saving' | 'done' | 'failed'>('idle')
  const [failure, setFailure] = useState<string | null>(null)
  /* What is on the server right now. The comparison against it is what makes
     "Save" mean something: a button that is always live cannot tell a person
     whether their change has landed, and the old one was always live. */
  const [base, setBase] = useState({ name, personalEmail: '', country: '', locale })

  useEffect(() => {
    if (!legal.profile) return
    const p = legal.profile
    setDraftName(p.name || name)
    setPersonalEmail(p.personalEmail ?? '')
    setCountry(p.country ?? '')
    setBase({ name: p.name || name, personalEmail: p.personalEmail ?? '', country: p.country ?? '', locale: (p.locale as Locale) ?? locale })
    // the locale is deliberately not a dependency: re-reading the profile is
    // what moves the baseline, and switching language must leave it dirty
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legal.profile, name])

  const dirty =
    draftName.trim() !== base.name.trim() ||
    personalEmail.trim() !== base.personalEmail.trim() ||
    country !== base.country ||
    locale !== base.locale

  async function save() {
    setSaved('saving')
    setFailure(null)
    try {
      await dp.updateMyProfile({
        name: draftName.trim() || name,
        personalEmail: personalEmail.trim() || null,
        country: country || undefined,
        locale,
      })
      /* Read it back before saying it is saved. Without this the screen was
         reporting the REQUEST, not the row: anything the database quietly
         refused still printed "Saved." */
      await legal.refresh()
      setBase({ name: draftName.trim() || name, personalEmail: personalEmail.trim(), country, locale })
      setSaved('done')
    } catch (e) {
      /* The real reason, not a shrug. "Could not save just now" is what a
         person reads for weeks without anybody learning why. */
      setFailure((e as Error)?.message || null)
      setSaved('failed')
    }
  }

  const saveBtn = (
    <button className="btn btn--primary" disabled={saved === 'saving' || !dirty} onClick={() => void save()}>
      {/* Three states, and the idle one is not "Saved": a screen that says
          "Saved" the moment it opens has told the person nothing. */}
      {saved === 'saving' ? t('Saving…') : dirty ? t('Save changes') : saved === 'done' ? t('Saved') : t('Nothing to save')}
    </button>
  )

  return (
    <>
      {/* Top: the title and the Save, pinned, so the button is on screen
          from whichever field the person is editing. */}
      <div className="acct__bar">
        <h2 className="display su-h1">{t('Account Settings')}</h2>
        {saveBtn}
      </div>

      <label className="ob-field">
        <span className="ob-field__label">{t('Name')}</span>
        <input className="ob-input" value={draftName} onChange={(e) => setDraftName(e.target.value)} autoComplete="name" />
      </label>
      <label className="ob-field">
        <span className="ob-field__label">{t('Email')}<em className="small muted"> · {t('sign-in address')}</em></span>
        <input className="ob-input" value={email} readOnly />
      </label>
      <label className="ob-field">
        <span className="ob-field__label">{t('Personal email')}</span>
        <input className="ob-input" type="email" value={personalEmail} onChange={(e) => setPersonalEmail(e.target.value)} autoComplete="email" placeholder={t('name@example.com')} />
        {convention && <span className="legal-consent__hint">{legal.m('ONB-4.3')}</span>}
      </label>
      <label className="ob-field">
        <span className="ob-field__label">{t('Where you live')}</span>
        <select className="ob-input" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">{t('Choose your country')}</option>
          {SUPPORTED_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label[locale]}</option>)}
          {OTHER_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label[locale]}</option>)}
        </select>
        <span className="legal-consent__hint">{legal.m('ONB-1.2')}</span>
      </label>
      {/* WHICH CONTRACT, under the company's name.

          The field printed the name alone, and read "Nessuna azienda" in the
          one case worth naming: a code IS on the account and nothing
          resolved it — which is what an employee sees when the company row
          cannot be read (supabase/47 not run) and is indistinguishable, from
          here, from never having typed a code. The code itself is printed
          then, so the person can read it back to whoever gave it to them.

          And when it does resolve, the plan is named: this is the line that
          answers "my company bought the therapist side, why do I not have
          it" without anybody having to guess. */}
      <label className="ob-field">
        <span className="ob-field__label">{t('Linked company')}<em className="small muted"> · {t('locked')}</em></span>
        <input
          className="ob-input"
          value={convention?.companyName ?? (state.companyCode || t('Not linked'))}
          readOnly
        />
        {convention
          ? <span className="legal-consent__hint">{t('Plan')}: {t(conventionLabel(convention.type))}</span>
          : state.companyCode
            ? <span className="legal-consent__hint">{t('We could not confirm this code with your company just now. Your sessions are unaffected; tell your HR team if it stays this way.')}</span>
            : null}
      </label>

      {/* The language changes the screen at once — a language picker that
          waited for a Save would be read in the language you are leaving —
          and it is ALSO on the account, which is what Save writes. Said
          here, because a field that does both is the one that confuses. */}
      <label className="ob-field">
        <span className="ob-field__label">{t('Language')}</span>
        <select className="ob-input" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
          {LOCALES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
        <span className="legal-consent__hint">{t('Changes straight away here. Save to keep it on your account, on every device.')}</span>
      </label>

      {/* The ground. Two choices, not the old three: "Sistema" asked the
          device a question the person had just answered themselves. It
          takes effect on the spot and it is NOT part of Save — it never
          leaves this device, which is what the line under it says.
          `selfuse/theme.ts` is untouched: the Studio and the other old
          surfaces still read their own setting. */}
      <label className="ob-field">
        <span className="ob-field__label">{t('Background')}</span>
        <select className="ob-input" value={ground} onChange={(e) => setGround(e.target.value as Ground)}>
          {GROUND_OPTIONS.map((g) => <option key={g.id} value={g.id}>{t(g.label)}</option>)}
        </select>
        <span className="legal-consent__hint">{t('Stays on this device. It is not saved to your account.')}</span>
      </label>

      {/* End of the screen: the same button, because the last field is where
          somebody finishes and the top of the page is not where they are. */}
      <div className="acct__end">
        {saveBtn}
        {saved === 'done' && !dirty && <p className="small muted">{t('Saved.')}</p>}
        {saved === 'failed' && (
          <p className="ob-error">
            {t('Could not save just now. Try again in a moment.')}
            {failure && <><br /><span className="small">{failure}</span></>}
          </p>
        )}
      </div>
    </>
  )
}

function NotificationSettings({ state, update, hasTherapist }: ProfileProps) {
  const { t } = useI18n()
  const n = state.notifications
  const set = (patch: Partial<typeof n>) => update((s) => ({ ...s, notifications: { ...s.notifications, ...patch } }))

  return (
    <>
      <h2 className="display su-h1">{t('Notifications')}</h2>
      <Toggle label={t('Self Use reminders')} on={n.selfUseReminder} onToggle={() => set({ selfUseReminder: !n.selfUseReminder })} />
      {n.selfUseReminder && (
        <label className="ob-field">
          <span className="ob-field__label">{t('Reminder time')}</span>
          <select className="ob-input" value={n.selfUseReminderTime} onChange={(e) => set({ selfUseReminderTime: e.target.value as typeof n.selfUseReminderTime })}>
            {INTAKE_TIMES.map((o) => <option key={o.id} value={o.id}>{t(o.label)}</option>)}
          </select>
        </label>
      )}
      <Toggle label={t('Weekly check-in reminder')} on={n.glCheck} onToggle={() => set({ glCheck: !n.glCheck })} />
      <Toggle label={t('Motivational nudges')} on={n.nudges} onToggle={() => set({ nudges: !n.nudges })} />
      {hasTherapist && (
        <>
          <Toggle label={t('Therapist session reminders')} on={n.therapistSessions} onToggle={() => set({ therapistSessions: !n.therapistSessions })} />
          <Toggle label={t('Reminders for sessions your therapist selected')} on={n.prescriptions} onToggle={() => set({ prescriptions: !n.prescriptions })} />
        </>
      )}
      <p className="small muted">{t('Each setting is independent. Reminders never contain health information.')}</p>
    </>
  )
}

function SessionPrefs({ state, update }: ProfileProps) {
  const { t } = useI18n()
  const dp = useDataProvider()
  const p = state.prefs
  const set = (patch: Partial<typeof p>) => update((s) => ({ ...s, prefs: { ...s.prefs, ...patch } }))

  return (
    <>
      <h2 className="display su-h1">{t('Session Preferences')}</h2>

      {/* The promise made at registration — "you can change it any time in
          Profile" — kept here. It writes the ACCOUNT, not just this browser,
          so the next session on any device is in the right words. */}
      <div className="ob-field__label">{t('How the audio addresses you')}</div>
      <div className="chip-row">
        {(['f', 'm'] as const).map((to) => (
          <button
            key={to}
            className="chip"
            aria-pressed={state.addressedAs === to}
            onClick={() => {
              update((s) => ({ ...s, addressedAs: to }))
              void dp.setMyAddressedAs(to).catch(() => { /* retried on next open */ })
            }}
          >
            <span className="chip__label">{to === 'f' ? t('Feminine') : t('Masculine')}</span>
            <span className="chip__hint">{to === 'f' ? t('feminine form') : t('masculine form')}</span>
          </button>
        ))}
      </div>
      {/* The line that used to stand here said a session with no recording
          in your form is played anyway. It is not: the catalogue offers a
          person only what is recorded in their language AND their form
          (`playableDurations`, owner's rule of 2026-10-21), so the case the
          sentence warned about cannot happen, and reading it here left
          people wondering which of their sessions were someone else's
          voice. */}

      <div className="ob-field__label">{t('Default duration')}</div>
      <div className="chip-row">
        {DURATIONS.map((d: Duration) => (
          <button key={d} className="chip" aria-pressed={p.defaultDuration === d} onClick={() => set({ defaultDuration: d })}>
            <span className="chip__label">{t(durationLabel(d))}</span>
            <span className="chip__hint">{d} min</span>
          </button>
        ))}
      </div>

      <label className="ob-field">
        <span className="ob-field__label">{t('Preferred time')}</span>
        <select className="ob-input" value={p.preferredTime} onChange={(e) => set({ preferredTime: e.target.value as typeof p.preferredTime })}>
          {INTAKE_TIMES.map((o) => <option key={o.id} value={o.id}>{t(o.label)}</option>)}
        </select>
      </label>

      {/* "Audio quality" is gone from the screen. Every session is one
          rendered file at one bitrate — there has never been a second
          encode to choose between — so the control offered a choice the
          product cannot keep. The stored field is left alone: it is in
          people's saved preferences, and the day there are two encodes the
          screen comes back. */}
    </>
  )
}

/* ------------------------------------------------------------ privacy ---- */

/** The optional purposes: label, and the consequence line the person sees
    (which is what the consent row records). Order matches the first run. */
/* `notYet` MARKS A CONSENT FOR SOMETHING THAT IS NOT RUNNING.

   Five of these switch nothing on: the weekly check-in has no screen in the
   app, nothing schedules or sends a reminder, and there is no mailing, no
   testimonial flow and no research export — each purpose appears in the
   consent registry and the data export and nowhere else. Somebody turning
   one on believed they had subscribed to a newsletter, or put their data in
   a research pool, and nothing happened either way.

   They are not removed. A consent already given has to stay visible and
   withdrawable, and these were collected in good faith for things that are
   coming. What they get is the truth printed next to them, so the switch
   stops promising. Taking the line off is what shipping the feature looks
   like. */
const PURPOSES: { purpose: ConsentPurpose; label: string; note: string; notYet?: true; local?: 'measurementAt' | 'aggregate' | 'notifications' | 'therapistBridge' }[] = [
  { purpose: 'measurement', label: 'Wellbeing check-ins', note: 'A short weekly self-report you can see back as your own history. Never scored, never compared to anything.', notYet: true, local: 'measurementAt' },
  { purpose: 'aggregate', label: 'Aggregate programme figures', note: 'Counted in totals for groups of 25 or more. Never shared individually.', local: 'aggregate' },
  { purpose: 'notifications', label: 'Reminders on this device', note: 'Reminders never contain health information.', notYet: true, local: 'notifications' },
  { purpose: 'therapist_bridge', label: 'Share Self Use history with your therapist', note: 'Your linked professional may see which sessions you listened to. Revocable anytime.', local: 'therapistBridge' },
  { purpose: 'marketing', label: 'News from goodloop', note: 'Occasional product news by e-mail.', notYet: true },
  { purpose: 'testimonial', label: 'Testimonials', note: 'An account of your experience may be published, with your name only if you say so.', notYet: true },
  { purpose: 'research', label: 'Research on the methodology', note: 'De-identified use, only in research about how the sessions work.', notYet: true },
  /* Gamification, SPEC §4.1: a separate purpose, so withdrawing it stops the
     city counting without touching anything else. */
  { purpose: 'geo_ranking', label: GEO_CONSENT_LABEL, note: GEO_CONSENT_NOTE },
]

function PrivacyData({ update, hasTherapist, convention, onExport, onDelete }: ProfileProps & { onDelete: () => void }) {
  const { t, d } = useI18n()
  const legal = useLegal()
  const [busy, setBusy] = useState<ConsentPurpose | null>(null)
  const [requested, setRequested] = useState(false)
  const [sheet, setSheet] = useState<LegalDocId | null>(null)

  async function flip(row: (typeof PURPOSES)[number]) {
    const next = !legal.consented(row.purpose)
    setBusy(row.purpose)
    try {
      await legal.setConsent(row.purpose, next, `${t(row.label)} — ${t(row.note)}`)
      /* Mirror into the local store for the flows that read it there. */
      if (row.local) {
        update((s) => {
          const now = Date.now()
          if (row.local === 'measurementAt') return { ...s, consents: { ...s.consents, measurementAt: next ? now : null } }
          const atField = `${row.local}At` as 'aggregateAt' | 'notificationsAt' | 'therapistBridgeAt'
          return { ...s, consents: { ...s.consents, [row.local as string]: next, [atField]: now } }
        })
      }
    } finally {
      setBusy(null)
    }
  }

  const rows = PURPOSES.filter((r) => r.purpose !== 'therapist_bridge' || hasTherapist)
    .filter((r) => r.purpose !== 'aggregate' || !!convention)

  return (
    <>
      <h2 className="display su-h1">{t('Privacy & Data')}</h2>
      <p className="lead">{legal.m('SET-3')}</p>

      <h3 className="home__sect">{t('Your choices')}</h3>
      {rows.map((row) => {
        const ev = legal.consents.filter((c) => c.purpose === row.purpose).sort((a, b) => b.at - a.at)[0]
        const hint = `${t(row.note)}${ev ? ` · ${t('Updated {date}', { date: d(ev.at, { day: 'numeric', month: 'short', year: 'numeric' }) })}` : ''}`
        return (
          <div key={row.purpose}>
            <Toggle label={t(row.label)} hint={hint} on={legal.consented(row.purpose)} disabled={busy === row.purpose} onToggle={() => void flip(row)} />
            {/* See `notYet` on PURPOSES: a switch for something that is not
                running yet says so, rather than letting somebody believe
                they just turned it on. */}
            {row.notYet && (
              <p className="small muted profile__notyet">{t('Not running yet — your answer is recorded for when it is.')}</p>
            )}
            {row.purpose === 'geo_ranking' && legal.consented('geo_ranking') && <ProfileCity />}
          </div>
        )
      })}

      <h3 className="home__sect">{t('What we hold on the contract')}</h3>
      <p className="small muted">{t('Your account, the sessions you play and your own notes are needed to provide the service; they are not a consent and cannot be switched off without closing the account.')}</p>

      {/* SET-7 — who pays, what they gave us, what they see (ONB-08). */}
      {convention && (
        <div className="profile__sponsor">
          <p>{legal.m('SET-7', { sponsor: convention.companyName, fields: (legal.profile?.sponsorFields ?? ['company code']).map((f) => t(f)).join(', ') })}</p>
          <button type="button" className="legal-link" onClick={() => setSheet('D-08')}>{t('Read the full notice')}</button>
        </div>
      )}

      <ChangePassword />

      <h3 className="home__sect">{t('Your data')}</h3>
      <p className="small muted">{t('Everything we hold about you, in a machine-readable copy with a note on each category. A request is logged and answered within fifteen days, in every country.')}</p>
      <button className="btn btn--ghost" onClick={() => { onExport(); setRequested(true) }}>{legal.m('SET-4')}</button>
      {requested && <p className="small muted">{t('Your copy is downloading. The request has been logged with the date it was received.')}</p>}
      <p className="small muted">
        {t('Your acceptances')}: {legal.acceptances.filter((a) => a.docId === 'terms').map((a) => `${a.version} · ${d(a.acceptedAt, { day: 'numeric', month: 'short', year: 'numeric' })}`).join(', ') || t('none recorded on this account yet')}
        {' · '}<button type="button" className="legal-link" onClick={() => setSheet('terms')}>{t('Terms')}</button>
        {' · '}<button type="button" className="legal-link" onClick={() => setSheet('privacy')}>{t('Privacy Notice')}</button>
      </p>
      <button className="btn btn--danger" onClick={onDelete}>{t('Close account')}</button>
      {sheet && <LegalSheet id={sheet} onClose={() => setSheet(null)} />}
    </>
  )
}

/* ---------------------------------------------------------- password ---- */

/**
 * Change the password, from inside the account.
 *
 * It lives in Privacy & Data because that is where the account's own
 * controls are — the export, the acceptances, the closure. Until now the only
 * way to change a password was to sign OUT and use "forgot your password",
 * which needs a mailbox you can reach and tells you nothing if the mail does
 * not arrive.
 *
 * Nothing here is shown in demo mode: there is no password to change.
 */
function ChangePassword() {
  const { t } = useI18n()
  const auth = useAuth()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (auth.mode === 'demo') return null

  /* Supabase's own floor is six. Saying so up front beats submitting and
     being told by the server. */
  const tooShort = next.length > 0 && next.length < 8
  const mismatch = again.length > 0 && next !== again
  const ready = current.length > 0 && next.length >= 8 && next === again && !busy

  async function submit() {
    setError(null)
    setBusy(true)
    try {
      await auth.updatePassword(current, next)
      setDone(true)
      setOpen(false)
      setCurrent(''); setNext(''); setAgain('')
    } catch (e) {
      setError((e as Error)?.message === WRONG_PASSWORD
        ? t('That is not your current password.')
        : t('We could not change it just now. Try again in a moment.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h3 className="home__sect">{t('Password')}</h3>
      {done && !open
        ? <p className="small muted">{t('Your password has been changed.')}</p>
        : <p className="small muted">{t('Choose a new password for this account. You will stay signed in on this device.')}</p>}
      {!open ? (
        <button className="btn btn--ghost" onClick={() => { setOpen(true); setDone(false) }}>{t('Change password')}</button>
      ) : (
        <div className="pwd-form">
          <label className="ob-field">
            <span className="ob-field__label">{t('Current password')}</span>
            <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
          <label className="ob-field">
            <span className="ob-field__label">{t('New password')}</span>
            <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            {tooShort && <span className="small muted">{t('At least 8 characters.')}</span>}
          </label>
          <label className="ob-field">
            <span className="ob-field__label">{t('Repeat the new password')}</span>
            <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
            {mismatch && <span className="small muted">{t('The two do not match.')}</span>}
          </label>
          {error && <p className="small" role="alert">{error}</p>}
          <div className="chip-row">
            <button className="btn btn--primary" disabled={!ready} onClick={() => void submit()}>
              {busy ? t('Saving…') : t('Save the new password')}
            </button>
            <button className="btn btn--ghost" disabled={busy} onClick={() => { setOpen(false); setError(null) }}>{t('Cancel')}</button>
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------- delete ---- */

/** SET-5 first — download everything you created — then SET-6, the deletion
    with its retention explanation, armed by typing (DAT-05, DAT-06). */
function DeleteAccount({ onCancel, onConfirm, onExport }: { onCancel: () => void; onConfirm: () => void; onExport: () => void }) {
  const { t } = useI18n()
  const legal = useLegal()
  const [typed, setTyped] = useState('')
  const [sheet, setSheet] = useState(false)
  const armed = typed.trim().toUpperCase() === 'DELETE'

  return (
    <>
      <h2 className="display su-h1">{t('Close your account?')}</h2>
      <div className="legal-note" role="note">
        <p className="legal-note__text">{legal.m('SET-5')}</p>
        <button type="button" className="legal-note__ok" onClick={onExport}>{t('Download')}</button>
      </div>
      <p className="lead">{legal.m('SET-6')}</p>
      <p className="small">
        <button type="button" className="legal-link" onClick={() => setSheet(true)}>{t('What we keep, and why')}</button>
      </p>
      <label className="ob-field">
        <span className="ob-field__label">{t('Type DELETE to confirm')}</span>
        <input className="ob-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" autoCapitalize="characters" />
      </label>
      <button className="btn btn--danger" disabled={!armed} onClick={onConfirm}>{t('Delete account')}</button>
      <button className="btn btn--quiet" onClick={onCancel}>{t('Cancel')}</button>
      {sheet && <LegalSheet id="privacy" onClose={() => setSheet(false)} />}
    </>
  )
}

/* ------------------------------------------------------------- report ---- */

/** Terms cl. 9 (content) and cl. 19 (complaints): a report goes into the
    queue with the date it was received, and a person is told what happens
    next. */
function ReportForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const dp = useDataProvider()
  const [kind, setKind] = useState<ReportKind>('complaint')
  const [subject, setSubject] = useState('')
  const [location, setLocation] = useState('')
  const [reason, setReason] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  async function send() {
    setState('sending')
    try {
      await dp.createReport({ kind, subject: subject.trim(), location: location.trim() || undefined, reason: reason.trim() })
      setState('sent')
    } catch {
      setState('failed')
    }
  }

  if (state === 'sent') {
    return (
      <>
        <h2 className="display su-h1">{t('Thank you')}</h2>
        <p className="lead">{kind === 'content'
          ? t('We assess every report. Where it is well founded we remove or restrict the content and tell you what we did.')
          : t('We will confirm within two working days and reply within ten, telling you what we found and what we propose to do.')}</p>
        <button className="btn btn--primary" onClick={onDone}>{t('Done')}</button>
      </>
    )
  }

  return (
    <>
      <h2 className="display su-h1">{t('Report a problem')}</h2>
      <div className="chip-row" role="group" aria-label={t('What is this about?')}>
        <button className="chip" aria-pressed={kind === 'complaint'} onClick={() => setKind('complaint')}><span className="chip__label">{t('A complaint')}</span></button>
        <button className="chip" aria-pressed={kind === 'content'} onClick={() => setKind('content')}><span className="chip__label">{t('Content that should not be here')}</span></button>
      </div>
      <label className="ob-field">
        <span className="ob-field__label">{t('What is it about?')}</span>
        <input className="ob-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </label>
      {kind === 'content' && (
        <label className="ob-field">
          <span className="ob-field__label">{t('Where is it? (a session name, a screen)')}</span>
          <input className="ob-input" value={location} onChange={(e) => setLocation(e.target.value)} />
        </label>
      )}
      <label className="ob-field">
        <span className="ob-field__label">{t('Tell us what happened')}</span>
        <textarea className="ob-input" rows={5} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      {state === 'failed' && <p className="ob-error">{t('Could not send just now. Try again in a moment.')}</p>}
      <button className="btn btn--primary" disabled={!subject.trim() || !reason.trim() || state === 'sending'} onClick={() => void send()}>
        {state === 'sending' ? t('Sending…') : t('Send')}
      </button>
    </>
  )
}

/* ------------------------------------------------------- the tutorial ---- */

const TUTORIAL = [
  {
    title: 'Why headphones matter',
    body: 'goodloop uses stereo audio. Always use wired stereo headphones for the full experience.',
  },
  {
    title: 'What happens during a session',
    body: 'The screen goes dark by design. Close your eyes, listen, and let the audio do the work.',
  },
  {
    title: 'Your series',
    body: 'A series is a few weeks of sessions that follow on from each other. No pressure: go at your own speed.',
  },
  {
    title: 'Check-ins',
    body: 'A weekly check-in lives in the Progress tab. Less than a minute, and completely optional.',
  },
]

const TUTORIAL_THERAPIST = {
  title: 'Professional support',
  body: 'Where your plan includes it, a licensed professional can work with you in a video session and may select sessions for you to listen to on your own. They decide what is used and when; goodloop provides the content and the tools.',
}

export function Tutorial({
  hasTherapistConvention,
  onDone,
}: {
  hasTherapistConvention: boolean
  onDone: () => void
}) {
  const { t } = useI18n()
  const screens = hasTherapistConvention ? [...TUTORIAL, TUTORIAL_THERAPIST] : TUTORIAL
  const [i, setI] = useState(0)
  const last = i === screens.length - 1

  return (
    <div className="tutorial">
      <button className="tutorial__skip" onClick={onDone}>{t('Skip')}</button>
      {/* The same orb the registration screens open on — see the note in
          `selfuse/TherapistTab.tsx`. */}
      <div className="tutorial__art" aria-hidden="true"><BreathingOrb size={150} /></div>
      <h2 className="display su-h1">{t(screens[i].title)}</h2>
      <p className="lead">{t(screens[i].body)}</p>
      <div className="progress-dots">
        {screens.map((_, n) => <span key={n} className={n === i ? 'is-on' : ''} />)}
      </div>
      <button className="btn btn--primary" onClick={() => (last ? onDone() : setI(i + 1))}>
        {last ? t('Done') : t('Next')}
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------------- */

/** Where to write to us. One address, said out loud rather than handed to
    whatever the device thinks an e-mail program is. */
export const SUPPORT_EMAIL = 'Suporte@goodloop.com.br'

function Help({ onReport, onContact, onSuggest }: { onReport: () => void; onContact: () => void; onSuggest: () => void }) {
  const { t } = useI18n()
  return (
    <>
      <h2 className="display su-h1">{t('Help & Support')}</h2>
      <ul className="menu">
        {/* These three were a `mailto:` and a form. The mailto opened
            whatever mail program the device has decided is the default —
            on a work laptop that is often a program the person never
            uses, and on a phone it can be nothing at all, so the tap
            appeared to do nothing. It shows the address now, and opening
            a mail program is a second, separate tap. */}
        <li><button className="menu__row" onClick={onContact}><span>{t('Contact support')}</span><span aria-hidden="true">›</span></button></li>
        <li><button className="menu__row" onClick={onSuggest}><span>{t('Send a suggestion')}</span><span aria-hidden="true">›</span></button></li>
        <li><button className="menu__row" onClick={onReport}><span>{t('Report a problem')}</span><span aria-hidden="true">›</span></button></li>
      </ul>
      <p className="small muted">{t('In an emergency, Emotional support is always in the menu:')}</p>
      <HelpNowButton variant="inline" />
    </>
  )
}

/** The address, in full, selectable, with a button that copies it — and
    one that opens a mail program for whoever wants that. Never both at
    once, and never the mail program on its own. */
function WriteToUs({ kind }: { kind: 'support' | 'suggestion' }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const subject = kind === 'support' ? t('Support') : t('A suggestion')

  function copy() {
    navigator.clipboard?.writeText(SUPPORT_EMAIL).then(
      () => { setCopied(true); window.setTimeout(() => setCopied(false), 2000) },
      () => { /* clipboard blocked — the address is selectable on screen */ },
    )
  }

  return (
    <>
      <h2 className="display su-h1">{kind === 'support' ? t('Contact support') : t('Send a suggestion')}</h2>
      <p className="lead">
        {kind === 'support'
          ? t('Write to us and tell us what is happening. We answer within two working days.')
          : t('Tell us what would make goodloop better for you. We read everything, and it is not a support request — nothing is broken on your side.')}
      </p>
      <p className="profile__mail"><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
      <div className="profile__acts">
        <button type="button" className="btn btn--primary" onClick={copy}>
          <Icon name="copy" size={18} /> {copied ? t('Copied') : t('Copy the address')}
        </button>
        <a className="btn btn--quiet" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`}>
          {t('Open my e-mail program')}
        </a>
      </div>
      {kind === 'suggestion' && (
        <p className="small muted">{t('If something is not working, use “Report a problem” instead — that one reaches us with a case number.')}</p>
      )}
    </>
  )
}

function About() {
  const { t } = useI18n()
  const [sheet, setSheet] = useState<LegalDocId | null>(null)
  const docs: { id: LegalDocId; label: string }[] = [
    { id: 'terms', label: 'Terms and Conditions' },
    { id: 'privacy', label: 'Privacy Notice' },
    { id: 'D-02', label: 'Nature of the service' },
    { id: 'D-04', label: 'Self-guided use' },
    { id: 'D-06', label: 'Automated features' },
    { id: 'D-10', label: 'Confidentiality and data' },
    { id: 'D-16', label: 'Intellectual property' },
  ]
  return (
    <>
      <h2 className="display su-h1">{t('About goodloop')}</h2>
      <p className="small muted">{t('Version')} 1.0 · {t('Legal texts')} {LEGAL_VERSION}</p>
      <p className="lead">
        {t('goodloop combines guided voice, stereo sound design and structured audio segments into short relaxation sessions you can fit into a working day.')}
      </p>
      <a href="https://goodloop.health">goodloop.health</a>

      <h3 className="home__sect profile__legal">{t('Legal information')}</h3>
      <ul className="menu">
        {docs.map((dd) => (
          <li key={dd.id}><button className="menu__row" onClick={() => setSheet(dd.id)}><span>{t(dd.label)}</span><span aria-hidden="true">›</span></button></li>
        ))}
        <li><a className="menu__row" href="#legal" target="_blank" rel="noreferrer"><span>{t('All notices and previous versions')}</span><span aria-hidden="true">↗</span></a></li>
      </ul>
      {/* D-16 — the footer notice on every surface. */}
      <p className="small muted">{t('The goodloop platform, its content and the GL Methodology are protected by copyright and other intellectual property rights.')}</p>
      {sheet && <LegalSheet id={sheet} onClose={() => setSheet(null)} />}
    </>
  )
}

function Toggle({ label, hint, on, onToggle, disabled }: { label: string; hint?: string; on: boolean; onToggle: () => void; disabled?: boolean }) {
  return (
    <div className="consent-row">
      <div className="consent-row__main">
        <div className="consent-row__text">
          <div className="consent-row__title">{label}</div>
          {hint && <span className="legal-consent__hint">{hint}</span>}
        </div>
        <button className={`switch${on ? ' is-on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={onToggle} disabled={disabled}>
          <span className="switch__knob" />
        </button>
      </div>
    </div>
  )
}
