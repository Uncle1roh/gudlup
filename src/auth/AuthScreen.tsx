/* The sign-in / sign-up screen and the gate that decides whether to show it.
   In demo mode any credentials work (prefilled); in Supabase mode it's real. */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth, type Role } from './auth'
import { stashSignupIntake } from '../data/selfUseStore'
import { conventionLabel, looksLikeCompanyCode, normalizeCode, resolveCompanyCode } from '../data/convention'
import { useI18n, localeForCountry, localeWasChosen } from '../i18n'
import { readInvite, clearInvite } from './invite'
import { rememberIntended, takeIntended } from './intended'
import { authErrorKey } from './authError'
import { previewing, clearPreview } from '../admin/preview'
import { BrandLogo } from '../components/Brand'
import { useDataProvider, type CompanyEmailStatus } from '../data/provider'
import { isValidPromoCode, normalizePromoCode } from '../data/promo'
import { useLegal } from '../legal/LegalContext'
import { HelpNowButton } from '../legal/HelpNow'
import { LanguagePicker } from '../components/LanguagePicker'
import { SUPPORTED_COUNTRIES, OTHER_COUNTRIES, marketForCountry } from '../legal/market'
import { companyCodeRequired, rosterAllows } from './signupPolicy'
import { navigate, noteArrival, publicStage, R_LOGIN } from '../components/ambient/stage'
import { isBareRegistrationNumber } from '../b2b/registration'
import { CRP_REGIONS, ORDINE_REGIONS, practiceCountryFor } from '../b2b/registers'
import { uploadCredentialDoc } from '../b2b/credentials'
import { hasSupabaseEnv } from './supabaseClient'

/** Every field that can be missing, in the order the eye meets them — which
    is the order the button walks when it refuses. */
/* THE CLINICIAN'S OWN FIELDS ARE HERE NOW (owner, 2026-12-03).

   They were on a screen BEHIND this door, and that screen asked for the
   name and the address over again:

     "na parte do registro do terapeuta temos uma tela extra com várias
      informações duplicadas, como nome, email etc. idealmente poderíamos
      eliminar essas telas seguintes e somente colocar os campos únicos como
      import de documento e crp na mesma tela do registro."

   So the register, the number, its region, the GLCP number and the
   certificate are asked once, here, where the name and the address are
   already being typed. `workspace/Onboarding.tsx` stays as the one way back
   for an account that arrives with no document — an upload that failed, or
   an account made before this change — and no longer asks for anything it
   already has. */
type FieldKey = 'email' | 'password' | 'password2' | 'birth' | 'country' | 'name'
  | 'companyCode' | 'addressedAs' | 'licence' | 'region' | 'glcp' | 'certificate' | 'attested'
const FIELD_ORDER: FieldKey[] = ['email', 'password', 'password2', 'birth', 'country', 'name',
  'companyCode', 'addressedAs', 'licence', 'region', 'glcp', 'certificate', 'attested']

/**
 * The shortest password this form will CHOOSE. Eight, which is the ordinary
 * floor and twice what Supabase Auth enforces on its own.
 *
 * Checked only while a password is being chosen, never while one is being
 * typed to get in: an account created before this rule existed still opens.
 * That is not a courtesy, it is the difference between a password policy and
 * a lockout.
 */
const PASSWORD_MIN = 8

/** Whole years between a date of birth and today. */
export function ageAt(birthDate: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null
  const b = new Date(birthDate + 'T00:00:00')
  if (Number.isNaN(b.getTime())) return null
  let age = now.getFullYear() - b.getFullYear()
  const m = now.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1
  return age
}

/** `on` ? the field wearing a visible label : the field as it was. The
    label wraps rather than replaces, so there is one input in the tree with
    one ref and one handler however it is dressed. */
function labelled(on: boolean, text: string, field: ReactNode): ReactNode {
  if (!on) return field
  return (
    <label className="auth__lbl">
      <span className="auth__lbltext">{text}</span>
      {field}
    </label>
  )
}

export function AuthScreen({ mode }: { mode: 'b2c' | 'b2b' | 'admin' | 'hr' | 'sales' }) {
  const auth = useAuth()
  const dp = useDataProvider()
  const { t, locale, setLocale } = useI18n()
  const { m } = useLegal()
  const isB2b = mode === 'b2b'
  const isAdmin = mode === 'admin'
  const isHr = mode === 'hr'
  const isSales = mode === 'sales'
  /* The admin console has no sign-up and never will: an account that can read
     every company and every protocol is provisioned by hand, not claimed from
     a form. HR does sign up, but only against a company code an admin minted,
     which is what ties the account to the company panel it will open. */
  /* Neither console is claimed from a form. An account that can read every
     company, every contract and the whole points economy is provisioned by
     hand, like the admin one. */
  const noSignup = isAdmin || isSales
  const demo = auth.mode === 'demo'
  const [signup, setSignup] = useState(false)
  /* WHO is registering. The public door serves both the people who use the app
     and the clinicians who work in it — asking here is what lets a therapist
     register at all without knowing a second URL, and what sends them to the
     workspace instead of the library afterwards. */
  const [kind, setKind] = useState<'b2c_user' | 'therapist' | 'company'>('b2c_user')
  /* Changing which kind of account this is takes the company code with it.
     The code field is not on every kind's form, and a refusal about a field
     that is no longer on screen blocked the button permanently with nothing
     to look at: type a bad code under "For me", switch to "I am a therapist",
     and `codeCheck`/`rosterOk` were still false with the input gone. */
  function chooseKind(next: 'b2c_user' | 'therapist' | 'company') {
    if (next === kind) return
    setKind(next)
    setCompanyCode('')
    setError(null)
    setTried(false)
  }
  const asTherapist = isB2b || (mode === 'b2c' && signup && kind === 'therapist')
  /* ONE DOOR FOR THE THREE PUBLIC APPS (POs, 2026-11-06). The person's app,
     the clinic and the employer's panel had a sign-in page each; they share
     this one now, and WHO is registering is the third card below. The two
     internal consoles — admin and commercial — keep their own doors, because
     neither has a sign-up at all: those accounts are provisioned by hand. */
  const asCompany = isHr || (mode === 'b2c' && signup && kind === 'company')
  /* THE PUBLIC DOOR STANDS ON THE LANDING PAGE NOW (POs, 2026-11-06). It is
     the same component and the same handlers; what it no longer carries is a
     photograph of its own, because the window behind it already has one —
     the landing's, dimmed and softened, with the rings breathing around the
     person in it (`components/ambient/`). `hero` is that door; the four
     others are unchanged. */
  const hero = mode === 'b2c'
  /* The card the brief draws: title, subtitle, two labelled fields, the
     forgotten-password link, the button, and the company code in the foot.
     Sign-UP on the same door keeps its own longer form. */
  const heroIn = hero && !signup
  const role: Role = isAdmin ? 'admin' : isSales ? 'sales' : asCompany ? 'hr_admin' : asTherapist ? 'therapist' : 'b2c_user'
  const [email, setEmail] = useState(demo ? (isAdmin ? 'admin@goodloop.app' : isSales ? 'comercial@goodloop.app' : isHr ? 'camila@aurora.co' : isB2b ? 'helena@clinic.demo' : 'demo@goodloop.app') : '')
  const [password, setPassword] = useState(demo ? 'demo' : '')
  /* TYPED TWICE, when it is being CHOSEN (POs). A password typed once and
     wrong is not discovered at sign-up — the account is created with it,
     the person is signed in, and they find out days later when they come
     back and nothing works. The only way out is the reset mail, which is a
     long way round from a typo. Sign-up only: on the sign-in form there is
     nothing to confirm, and asking would be asking somebody to type their
     own password twice to get in. */
  const [password2, setPassword2] = useState(demo ? 'demo' : '')
  const [name, setName] = useState(demo && isB2b ? 'Dra. Helena Costa' : '')
  const [companyCode, setCompanyCode] = useState('')
  /* ---- THE CLINICIAN'S CREDENTIALS, asked here and nowhere else ------

     The register decides what the number means and which regions exist,
     so it comes first and carries the country of practice with it (D-12).
     The certificate is a FILE and not a filename: it is uploaded to the
     private `credentials` bucket the moment the account exists, which is
     the earliest moment there is a session to upload it under. */
  const [registry, setRegistry] = useState<'CRP' | 'Ordine'>('CRP')
  const [licence, setLicence] = useState('')
  const [region, setRegion] = useState('')
  const [glcp, setGlcp] = useState('')
  const [certificate, setCertificate] = useState<File | null>(null)
  /* Not a gate on anything: a professional record, kept because this is
     the only screen that asks for it. Booking does not depend on it. */
  const [insuranceExpires, setInsuranceExpires] = useState('')
  const [insuranceRef, setInsuranceRef] = useState('')
  /* THE DECLARATION (P2.1, P2.3). It is a statement the professional
     makes about themselves, and `attested_at` records the moment they
     made it — so it moves with the fields it is about. Recording a date
     against a declaration nobody was shown would be worse than not
     recording one. */
  const [attested, setAttested] = useState(false)

  /* ---- an invitation opens the form already filled in --------------------

     The code and the address are the two things somebody being invited has
     to get exactly right and no way to check: a company code read off an
     e-mail and typed from memory, and the one address their employer
     approved, which is often not the address they would reach for. The link
     in the invitation carries both (`auth/invite.ts`), and this is where
     they land.

     It grants nothing — the password is still set here, the address is still
     checked against the company's own roster inside the database, and the
     code still has to resolve to a live contract. It saves the typing.

     ONCE, on mount, and only on the public door: the other four surfaces
     are provisioned by hand and have no sign-up to open. The parameters are
     then taken out of the URL, because an address in the address bar
     outlives its usefulness. */
  useEffect(() => {
    if (mode !== 'b2c') return
    const invite = readInvite()
    if (!invite) return
    setSignup(true)
    if (invite.kind === 'company') setKind('company')
    if (invite.email) setEmail(invite.email)
    if (invite.code) setCompanyCode(invite.code)
    clearInvite()
  }, [mode])
  /* Screen 1 of the onboarding (ONB-05): age and country, asked before the
     account exists. The 18+ gate (ONB-01, D-11) blocks an under-age person
     with no account and no data retained; the country sets the market
     (ONB-03/04) — crisis numbers, withdrawal period, governing annex — and an
     unsupported one is told so honestly (ONB-1.4). The optional consents
     that used to sit here were moved to screen 3 of the first run, where
     nothing is pre-ticked (LEG-04, MN-14); account and session data are
     processed on the contract and are not a consent at all. */
  const [resetSent, setResetSent] = useState(false)
  const [birthDate, setBirthDate] = useState('')
  /* A date field with a year in it and no day is EMPTY: `value` is '' and
     nothing downstream can tell it apart from a field nobody touched. The
     browser can — `validity.badInput` — and it is the difference between
     "fill this in" and "finish this". */
  const [partialDate, setPartialDate] = useState(false)
  /* Which recording of a protocol this person hears: the scripts address the
     listener, and Italian and Portuguese make that audible. Required for a
     listener account, because the very first session needs it. */
  const [addressedAs, setAddressedAs] = useState<'m' | 'f' | null>(null)
  const [country, setCountry] = useState('')

  /**
   * SAYING WHERE YOU LIVE SETS THE LANGUAGE — once, and never over a choice.
   *
   * The app opens in Italian by default (the pilot's direction), so a
   * Brazilian creating an account read the whole of registration in Italian:
   * the consents, the Terms, the crisis notice. Those are the pages where
   * being in the wrong language costs something, which is why this fires the
   * moment the country is picked rather than after the account exists.
   *
   * `localeWasChosen()` is the guard, and it is the whole rule: the picker
   * is on this screen, so anybody who has used it has already said what they
   * want and the country must not argue. A device with no stored choice is
   * the only one this touches.
   */
  function pickCountry(code: string) {
    setCountry(code)
    if (localeWasChosen()) return
    const l = localeForCountry(code)
    if (l && l !== locale) setLocale(l)
  }
  const [promo, setPromo] = useState('')
  /* What the typed promo code is worth, asked while the person types:
     `checking` → a number (valid) or null (unknown). */
  const [promoPct, setPromoPct] = useState<number | null | 'checking'>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setError(null); setBusy(true)
    try {
      if (signup && offersPromo && promo.trim()) {
        /* Asked again at submit, not trusted from the live check: an unknown
           code must be refused BEFORE the account exists, or the person is
           left signed in to an account with no profile. */
        const pct = await dp.checkPromoCode(promo).catch(() => null)
        if (pct == null) {
          setPromoPct(null)
          throw new Error(t('This promo code is not valid. Check it, or leave the field empty.'))
        }
      }
      if (signup && !asCompany && normalizeCode(companyCode)) {
        /* Asked again at submit for the same reason the promo code is: the
           live check is a courtesy, and an address the company has not
           approved must be refused BEFORE the account exists. The database
           refuses it too — this is what turns that refusal into a sentence.

           A FAILED CHECK IS NOT A PASS. It used to fall back to
           'no-roster', which under the pilot rule would be the one answer
           that lets an unapproved address through on a network hiccup; the
           refusal now names the failure instead of guessing. */
        const status = await dp.checkCompanyEmail(normalizeCode(companyCode), email.trim())
          .catch(() => null)
        if (status === null) {
          throw new Error(t('We could not check your address with your company just now. Try again in a moment.'))
        }
        setRoster(status)
        if (!rosterAllows(status)) {
          throw new Error(
            status === 'no-roster'
              ? t('This company has not opened its list of addresses yet, so nobody can register with its code. Ask your HR contact to add you to it.')
              : t('This company only accepts addresses it has approved, and {email} is not one of them. Ask your HR contact to add it.', { email: email.trim() }),
          )
        }
      }
      if (signup) {
        /* Recorded BEFORE the account call, so a sign-up that succeeds can
           never land on a library with nothing behind it. Measurement is no
           longer answered here: it is an optional consent on screen 3. */
        if (needsConsent) {
          stashSignupIntake({
            usage: true,
            measurement: false,
            companyCode: normalizeCode(companyCode) || null,
            addressedAs,
          })
        }
        await auth.signUp(email.trim(), password, role, {
          name: name.trim() || undefined,
          // uppercase: the company row IS the code, and "acme-2026-9c" is not
          // the same primary key as the one the admin console minted
          companyId: normalizeCode(companyCode) || undefined,
          promoCode: offersPromo ? normalizePromoCode(promo) || undefined : undefined,
          birthDate,
          country,
          locale,
          addressedAs: addressedAs ?? undefined,
          /* The real number, at the moment the credential row is created.
             It used to be created with an empty `crp` and filled in on the
             screen behind this door. */
          crp: asTherapist ? licence.trim() : undefined,
        })
        /* ---- AND THE REST OF A CLINICIAN'S REGISTRATION --------------
           The account exists, so there is a session: the certificate can
           go to the private bucket and the credential row can be completed
           with the document behind the number. This is what used to be a
           second screen.

           IT NEVER UNDOES THE ACCOUNT. An upload that fails is a file to
           choose again, not an account to lose, and there is exactly one
           screen that asks for a missing document (`workspace/Onboarding.tsx`)
           — which is where this person lands if any of it fails, with
           nothing it already knows asked over again. */
        if (asTherapist) {
          try {
            /* A PREVIEW BUILD HAS NO BUCKET. The POs look at this app on a
               deployment with no Supabase environment (docs/ENVIRONMENTS.md),
               where the upload throws — and a clinician registration that
               cannot be walked through on a preview cannot be reviewed
               there. The file is recorded by name instead, which is all the
               mock layer ever reads. */
            const doc = !certificate
              ? null
              : hasSupabaseEnv()
                ? await uploadCredentialDoc(certificate)
                : { path: '', name: certificate.name, sizeBytes: certificate.size, at: Date.now() }
            if (doc) await dp.submitCredentials(licence.trim(), [doc])
            await dp.updateMyProfessionalRecord({
              registry,
              registryRegion: region,
              practiceCountry: practiceCountryFor(registry),
              /* A statement the professional makes, recorded with a date:
                 pressing the button on this form IS the statement. */
              attestedAt: Date.now(),
              insuranceExpiresAt: insuranceExpires || null,
              insuranceDoc: insuranceRef.trim() || null,
              glcpNumber: glcp.trim() || null,
            })
          } catch (e) {
            console.warn('[goodloop] The account was created; its credentials were not completed:', e)
          }
        }
      } else {
        /* The role goes with it for DEMO mode only, where there is no profile
           to read it from: signing in at the clinic door is what makes a demo
           account a clinician. Supabase ignores it and asks the profile. */
        /* The role goes with it only from a door that IS a role: admin and
           commercial. The public door serves three roles with one form, so
           it sends none and the account's own record answers — in demo
           mode, by its address (`auth/auth.tsx`). */
        await auth.signIn(email.trim(), password, isAdmin || isSales ? role : undefined)
        /* The screen they were trying to open when the door stopped them.
           Read once and cleared, so it can only ever steer the sign-in it
           was stored for. It takes precedence over the arrival below because
           it is a destination the PERSON chose, and the rings are an
           entrance to the library, not to an arbitrary screen — animating
           into somewhere they did not ask for is the wrong welcome. */
        const back = takeIntended()
        if (back) {
          /* A LOAD, not a hash change — the same reason `ToTheDoor` reloads.
             `navigate()` only moves the fragment, so the target gate renders
             inside THIS tree, where the provider has not read the session
             back yet: it saw a signed-out visitor, sent the person to the
             door again and re-stored the very hash we had just consumed.
             A load boots the tree with the session already in storage, and
             the gate sees who they are on the first render. */
          window.location.href = window.location.pathname + back
        } else if (hero) {
          /* Signed in from the public door: the background is told, so the
             rings leave the person in the photograph and open out across the
             library (brief 10.3). It is only ever set here — on the sign-UP
             path the next screen is the terms, which is not an arrival, and
             `FirstRun` clears the flag if it ever gets one. The hash follows
             WITHOUT a page load, or there would be nothing left to
             animate. */
          noteArrival()
          navigate('')
        }
      }
    } catch (e) {
      /* Supabase answers in English, in sentences written for a console.
         `authErrorKey` maps the refusals a person can actually reach onto
         keys the dictionaries carry, and passes anything else through as it
         came — a message nobody wrote for a human beats a shrug, and
         inventing a friendly sentence for a failure we have not understood
         is how a real cause gets hidden. */
      setError(t(authErrorKey(e)))
    } finally {
      setBusy(false)
    }
  }

  const needsConsent = signup && !asTherapist && !isAdmin && !asCompany
  /** The promo field is on the personal sign-up only — not the clinician, HR
      or admin doors. */
  const offersPromo = needsConsent

  useEffect(() => {
    const raw = promo.trim()
    if (!offersPromo || !raw || !isValidPromoCode(raw)) { setPromoPct(null); return }
    setPromoPct('checking')
    let alive = true
    const id = window.setTimeout(() => {
      dp.checkPromoCode(raw)
        .then((pct) => { if (alive) setPromoPct(pct) })
        .catch(() => { if (alive) setPromoPct(null) })
    }, 400)
    return () => { alive = false; window.clearTimeout(id) }
  }, [promo, offersPromo, dp])

  /**
   * The second gate: is THIS address allowed to use that company code?
   *
   * A company may keep a list of the addresses it approves — because a code
   * is one string shared with everybody, and a company that cannot take it
   * back from one person cannot take it back at all. The list is enforced in
   * the database; this asks the same question early, so a person reads why
   * the code did nothing while they are still looking at the form instead of
   * discovering it after the account exists.
   *
   * `null` means not asked (no code, no address, or still typing). A company
   * with no list answers 'no-roster', which is the behaviour every tenant
   * had before lists existed: the code alone.
   */
  /* The WHOLE answer, not a boolean. It used to be flattened to
     `s !== 'denied'`, which merged two different situations: an address the
     company refuses, and a company that has approved NOBODY. Under the
     pilot rule those need different sentences, because only one of them is
     the person's own doing (`auth/signupPolicy.ts`). */
  const [roster, setRoster] = useState<CompanyEmailStatus | null>(null)
  useEffect(() => {
    const code = normalizeCode(companyCode)
    const addr = email.trim().toLowerCase()
    if (!signup || asCompany || !code || !looksLikeCompanyCode(code) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      setRoster(null)
      return
    }
    let alive = true
    const id = window.setTimeout(() => {
      dp.checkCompanyEmail(code, addr)
        .then((st) => { if (alive) setRoster(st) })
        .catch(() => { if (alive) setRoster(null) })
    }, 400)
    return () => { alive = false; window.clearTimeout(id) }
  }, [companyCode, email, signup, asCompany, dp])
  const rosterOk = roster === null ? null : rosterAllows(roster)

  /**
   * WHAT THE CODE OPENS, asked of the database.
   *
   * `resolveCompanyCode()` below reads a registry built from an environment
   * variable and a list written in TypeScript — four demo tenants. Every
   * company sold through the commercial console was unknown to it by
   * construction, so the form told people their real code did not exist and
   * they registered with no company behind them. That is the whole of
   * "company codes are not being recognized".
   *
   * So the code is looked up for real, and the company's NAME is shown
   * (POs): a person about to tie their account to a contract should be able
   * to see which one before they do it. Narrow by design — a name and
   * whether the contract is live, nothing else (see
   * supabase/37-a-code-can-be-looked-up.sql).
   *
   * `undefined` is "not asked or still asking"; `null` is "asked, nothing
   * claims it". The built-in registry is checked first and synchronously,
   * so the demo tenants answer with no round trip.
   */
  const [codeCo, setCodeCo] = useState<{ name: string; active: boolean } | null | undefined>(undefined)
  useEffect(() => {
    const code = normalizeCode(companyCode)
    if (!signup || !code || !looksLikeCompanyCode(code) || resolveCompanyCode(code)) {
      setCodeCo(undefined)
      return
    }
    let alive = true
    const id = window.setTimeout(() => {
      dp.lookupCompanyCode(code)
        .then((co) => { if (alive) setCodeCo(co) })
        .catch(() => { if (alive) setCodeCo(undefined) })
    }, 400)
    return () => { alive = false; window.clearTimeout(id) }
  }, [companyCode, signup, dp])

  const promoCheck = useMemo(() => {
    // nothing to say about the first couple of characters
    if (!offersPromo || promo.trim().length < 3) return null
    if (promoPct === 'checking') return { ok: false, text: t('Checking the code…') }
    if (typeof promoPct === 'number') return { ok: true, text: t('Promo code accepted — {pct}% off.', { pct: String(promoPct) }) }
    return { ok: false, text: t('This promo code is not valid. Check it, or leave the field empty.') }
  }, [offersPromo, promo, promoPct, t])
  /**
   * Forgotten password.
   *
   * The confirmation is the SAME whether or not the address has an account:
   * "if that address has an account, a link is on its way". Saying "no such
   * user" turns the login form into a way to find out who has an account
   * here — and on a mental-health product that is a disclosure, not a
   * convenience.
   */
  async function forgot() {
    const address = email.trim()
    if (!address) { setError(t('Enter your email address first.')); return }
    setError(null)
    setBusy(true)
    try {
      await auth.resetPassword(address)
      setResetSent(true)
    } catch {
      setError(t('We could not send the link just now. Try again in a moment.'))
    } finally {
      setBusy(false)
    }
  }

  /**
   * What the typed company code actually is, said before the account exists.
   *
   * A code is the only thing on this form whose effect a person cannot see:
   * it decides whether therapist-led treatment is in their app at all, and a
   * wrong character just quietly meant "no company". So it is answered here —
   * the company and the plan when the code is registered, a nudge about the
   * shape when it is a typo, and an honest "not yet" otherwise, because a
   * pilot company may be registered after its people have signed up.
   */
  const codeCheck = useMemo(() => {
    const raw = companyCode.trim()
    if (!raw) return null
    const found = resolveCompanyCode(raw)
    /* The company approves addresses, and this one is not among them. Said
       before anything else about the code: the plan it opens is irrelevant
       while the door is shut. */
    if (rosterOk === false) {
      /* Two refusals, and only one of them is about this address. A company
         that has approved NOBODY cannot be fixed by the person reading
         this, so the sentence does not ask them to check their own
         spelling. */
      if (roster === 'no-roster') {
        return {
          ok: false,
          text: t('This company has not opened its list of addresses yet, so nobody can register with its code. Ask your HR contact to add you to it.'),
        }
      }
      return {
        ok: false,
        text: companyCodeRequired()
          ? t('This company only accepts addresses it has approved, and {email} is not one of them. Ask your HR contact to add it.', { email: email.trim() })
          : t('This company only accepts addresses it has approved, and {email} is not one of them. Ask your HR contact to add it — or leave the code out and create your account on your own.', { email: email.trim() }),
      }
    }
    if (found) return { ok: true, text: `${found.companyName} · ${t(conventionLabel(found.type))}` }
    if (!looksLikeCompanyCode(raw)) {
      return { ok: false, text: t('A company code looks like ACME-2026-K7. Check it with whoever gave it to you.') }
    }
    /* The database's answer, for every company the built-in registry has
       never heard of — which is all of them. The NAME is the point: it is
       how a person checks they are joining the company they think they are. */
    if (codeCo === undefined) return null
    if (codeCo && codeCo.active) return { ok: true, text: codeCo.name }
    if (codeCo && !codeCo.active) {
      return {
        ok: false,
        text: companyCodeRequired()
          ? t('{company} is paused on goodloop right now, so its code does not open an account. Ask your HR contact.', { company: codeCo.name })
          : t('{company} is paused on goodloop right now. Ask your HR contact, or create your account without the code and add it later.', { company: codeCo.name }),
      }
    }
    return {
      ok: false,
      text: companyCodeRequired()
        ? t('We do not know this code. Check it with whoever gave it to you — an account needs a company code that works.')
        : t('We do not know this code yet. You can create your account without it and add it later.'),
    }
  }, [companyCode, email, roster, rosterOk, codeCo, t])

  /* ---- what is missing, and where ----------------------------------------

     The form used to answer every one of these the same way: by greying the
     button out. A person who had typed a year and not a day, or who had left
     the country on "Choose your country", saw a dead button and no reason —
     and the one message that did exist, the 18+ refusal, was printed in the
     same 12px grey as the hint under the promo field.

     So every required field answers for itself, in place, and the button
     stays live: pressed while something is missing it does the only useful
     thing, which is to take the person to the first field that is and say
     what it wants. The two REFUSALS — under 18, country not served — are
     shown the moment they are true, because they are facts about what was
     entered, not things left undone. */
  const age = birthDate ? ageAt(birthDate) : null
  const underAge = signup && age != null && age < 18
  const unsupported = signup && !!country && marketForCountry(country) == null
  /* Typed digit by digit, a year passes through 0002 and 0201 on the way to
     2015 — both of which are "over 18". A date nobody could have been born
     on is its own answer, not a pass. */
  const impossibleAge = signup && age != null && (age > 120 || age < 0)

  const [tried, setTried] = useState(false)
  const fields = useRef<Partial<Record<FieldKey, HTMLElement | null>>>({})
  const hold = (k: FieldKey) => (el: HTMLElement | null) => { fields.current[k] = el }

  const problems: Partial<Record<FieldKey, string>> = {}
  if (!email.trim()) problems.email = t('Enter your email address.')
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) problems.email = t('That does not look like an email address.')
  if (!password) problems.password = t('Enter your password.')
  else if (signup && !demo && password.length < PASSWORD_MIN) {
    problems.password = t('A password needs at least {n} characters.', { n: PASSWORD_MIN })
  }
  if (signup && !problems.password) {
    if (!password2) problems.password2 = t('Type your password again.')
    else if (password2 !== password) problems.password2 = t('The two passwords are not the same.')
  }
  if (signup) {
    if (partialDate) problems.birth = t('Finish your date of birth — day, month and year.')
    else if (!birthDate) problems.birth = t('Enter your date of birth.')
    else if (impossibleAge) problems.birth = t('Check the year — that date of birth is not possible.')
    else if (underAge) problems.birth = m('ONB-1.3')
    if (!country) problems.country = t('Choose where you live.')
    else if (unsupported) problems.country = m('ONB-1.4')
    if (asTherapist) {
      if (!name.trim()) problems.name = t('Enter your full name.')
      /* THE CREDENTIALS, asked here (see FIELD_ORDER). A FORMAT check and
         only that: whether the number exists and belongs to this person is
         the document and a human reviewer. The region is a field of its own,
         so letters and slashes do not belong in the number
         (`b2b/registration.ts`). */
      if (!licence.trim()) problems.licence = t('Enter your registration number.')
      else if (!isBareRegistrationNumber(licence)) {
        problems.licence = t('Four to six digits, with no region and no letters — for example 158342.')
      }
      if (!region) problems.region = t('Choose the region you are registered in.')
      if (!glcp.trim()) problems.glcp = t('Enter your GLCP certification number.')
      /* The one thing that makes the review mean anything. A reviewer
         approving a number somebody typed about themselves is not a review,
         so the account is not created without a document behind it. */
      if (!certificate) problems.certificate = t('Attach your professional certificate.')
      if (!attested) problems.attested = t('Confirm the declaration to continue.')
    } else if (asCompany) {
      // an HR account with no company has no company panel to open
      if (!companyCode.trim()) problems.companyCode = t('Enter the company code.')
      else if (!looksLikeCompanyCode(companyCode)) problems.companyCode = t('A company code looks like ACME-2026-K7. Check it with whoever gave it to you.')
    } else {
      if (!name.trim()) problems.name = t('Enter your name.')
      /* THE COMPANY CODE, required for the pilot. An employee account is
         created against a company and an address that company approved;
         there is no individual account to fall back to
         (`auth/signupPolicy.ts`). Both halves are checked in the database
         as well (supabase/48) — this is the half that can explain
         itself before the account exists. */
      if (companyCodeRequired()) {
        if (!companyCode.trim()) problems.companyCode = t('Enter the company code your employer gave you.')
        else if (!looksLikeCompanyCode(companyCode)) problems.companyCode = t('A company code looks like ACME-2026-K7. Check it with whoever gave it to you.')
      }
      // a listener account must say which recording it hears
      if (!addressedAs) problems.addressedAs = t('Choose how the audio should address you.')
    }
  }
  /* These two already print their own sentence next to the field they belong
     to, so they block the button without adding a second one. */
  /* `codeCheck` is the sentence under the code field, and when it is a
     definite NO the button must not fire anyway.

     It used to print "We do not know this code yet. You can create your
     account without it and add it later" and let the person submit with the
     code still in the field — which could not work and was not harmless:
     `profiles.company_id` is a foreign key, so an unknown code is a
     violation, and until supabase/41 that refusal stranded the login and
     took the address with it. The same for a paused company: the row exists,
     so the key is satisfied and the code would quietly be stored by the one
     path that says it will not work.

     So the field's own sentence is the authority. A shape that is not a code
     at all is already answered next to the field by `problems.companyCode`. */
  const codeBlocked =
    rosterOk === false ||
    (signup && codeCheck?.ok === false) ||
    /* Only once there is something to SAY about the promo code. `promoCheck`
       stays silent for the first two characters, so blocking on them left the
       button dead with no sentence anywhere on the form. */
    (signup && !!promoCheck && !promoCheck.ok && promoPct !== 'checking')
  const firstBad = FIELD_ORDER.find((k) => problems[k])
  const blocked = !!firstBad || codeBlocked

  /** Shown now, or only after the button has been pressed once. */
  function bad(k: FieldKey): string | null {
    if (!problems[k]) return null
    const immediate =
      (k === 'birth' && (underAge || impossibleAge)) ||
      (k === 'country' && unsupported) ||
      /* Two passwords that DISAGREE, like the two above it, are things that
         are definitively wrong rather than merely unfinished — and this one
         is only knowable once both have been typed. Waiting for the button
         to say it means letting somebody commit to a password they did not
         mean to choose, and the only way back from that is the reset mail.
         An empty second field is still just unfinished, and says nothing. */
      (k === 'password2' && !!password2 && password2 !== password)
    return tried || immediate ? problems[k]! : null
  }

  /** The press that cannot submit: say what is wanted, and go there. */
  function nudge() {
    setTried(true)
    const el = firstBad ? fields.current[firstBad] : null
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) el.focus({ preventScroll: true })
  }

  const go = () => (blocked ? nudge() : void submit())

  return (
    /* `su-studio` is still here, and it still makes the door part of the
       Self Use surface — but that surface now opens in daylight, so the
       door does too: the cream palette is set on `.auth--b2c` itself
       (index.css, "the person's door"). It used to be near-black to match
       a dark app; a cream app behind a black door is the same mismatch the
       other way round. The clinician, employer and admin doors are
       unchanged. */
    <div className={`auth ${isB2b ? 'auth--b2b' : 'auth--b2c'}${isB2b || isAdmin || isHr || isSales ? '' : ' su-studio'}${hero ? ' auth--hero' : ''}`}>
      {/* ---- the desktop half ------------------------------------------------

          A door the size of a phone, centred in a 27-inch monitor, is a form
          floating in an empty room. From 900px the screen becomes two: the
          brand's own signature on the left, at the size it was drawn to be
          seen at, and the form on the right at the width a form wants.

          It carries no words. Everything a person has to READ is in the card,
          in one column, so the eye never crosses the fold — and a panel with
          nothing to read is a panel with nothing to translate, nothing to
          keep in step with the legal copy, and nothing to get wrong. Below
          900px it is not rendered at all: the phone layout is untouched.

          It carries the ridge the app itself opens on
          (`media/home-bg-mountains.jpg`, the Home's own photograph), so the
          door and the first room are one place. It used to carry a muted
          seventeen-second loop of still water: a different picture from
          anything else in the product, and 1.1 MB of video in front of
          somebody trying to sign in. The file stays in `public/media/` —
          nothing was thrown away — and the picture is now a still, drawn by
          CSS on the stage itself, so there is nothing to decode, nothing to
          autoplay and nothing to switch off for a person who has asked not
          to be animated. */}
      {/* NOT on the public door any more: the window behind it carries the
          landing photograph full-bleed, and a second cropped one beside the
          card was two pictures with a seam between them. The element and its
          CSS are untouched for the clinician, employer, admin and commercial
          doors, which still open on it. */}
      {!hero && (
        <div className="auth__stage" aria-hidden="true">
          <div className="auth__stage__scrim" />
        </div>
      )}
      <div className={`auth__card${signup ? ' auth__card--signup' : ''}`}>
        {/* The b2c door is the dark Self Use ground; the clinician, employer
            and admin doors are light. Same logo, the colourway its ground asks
            for. */}
        <div className="auth__brand">
          {/* Every door is light now, the person's included, so the mark is
              the green one on all of them. */}
          <BrandLogo variant="green" />
          {/* The language is the person's to choose, from the first screen.
              Not on the admin door: the console is pinned to Italian. */}
          {!isAdmin && !isSales && <LanguagePicker className="auth__lang" label={false} />}
        </div>
        <h1 className="auth__title">{isAdmin ? t('Administrator access') : isSales ? t('Commercial access') : isHr ? t('Employer access') : isB2b ? t('Clinician access') : hero ? t('Good to have you here') : t('Welcome')}</h1>
        {/* Only the sign-UP state says anything here. On the sign-in state the
            line under the title repeated what the title and the button had
            both already said — "Welcome / Sign in to continue / Sign in" is
            three ways of announcing a door somebody is already standing at. */}
        {signup && (
          <p className="auth__sub">{isHr ? t('Create the account for your company') : t('Create your account')}</p>
        )}
        {/* The sign-in state used to say nothing here, because "Welcome /
            Sign in to continue / Sign in" was three ways of announcing a
            door somebody was already standing at. With the title now a
            greeting rather than an instruction, one line saying what the
            door is for earns its place back. */}
        {heroIn && <p className="auth__sub">{t('Sign in to carry on with your pauses.')}</p>}
        {/* `hero` and not `heroIn` on the title above, so the sign-UP state
            of this door is greeted too. It used to fall through to
            t('Welcome') — "Bem-vindo" in Portuguese, which picks a gender
            for a visitor the form has not even asked yet, two fields above
            the question that does ask. The key stays where it is: a session
            phase is also called Welcome and that one is not about anybody. */}

        <div className="auth__fields">
          {/* One pair of inputs, worn two ways. On the public door's sign-in
              state they are labelled, because that card has room for a label
              and a placeholder that shows the SHAPE of the answer; everywhere
              else the placeholder is still the label, which is how all five
              doors were drawn. Same element, same handlers, same refs — the
              label is a wrapper, not a second field. */}
          {labelled(hero, t('E-mail'), (
            <input className="auth__input" type="email"
              placeholder={hero ? t('name@company.com') : t('Email')} autoComplete="email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              ref={hold('email')}
              onKeyDown={(e) => { if (e.key === 'Enter' && !busy) go() }} />
          ))}
          {bad('email') && <p className="auth__bad" role="alert">{bad('email')}</p>}
          {labelled(hero, t('Password'), (
            <input className="auth__input" type="password"
              placeholder={hero ? t('Your password') : t('Password')}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)}
              ref={hold('password')}
              onKeyDown={(e) => { if (e.key === 'Enter' && !busy) go() }} />
          ))}
          {bad('password') && <p className="auth__bad" role="alert">{bad('password')}</p>}
          {/* What makes a password acceptable, said BEFORE it is refused.
              Only while one is being chosen, and only while it is still
              short — a rule a person has already met is noise. */}
          {signup && !demo && !bad('password') && password.length > 0 && password.length < PASSWORD_MIN && (
            <p className="auth__hint">{t('A password needs at least {n} characters.', { n: PASSWORD_MIN })}</p>
          )}
          {signup && labelled(hero, t('Repeat the password'), (
            <input className="auth__input" type="password"
              placeholder={t('Repeat the password')}
              autoComplete="new-password"
              value={password2} onChange={(e) => setPassword2(e.target.value)}
              ref={hold('password2')}
              onKeyDown={(e) => { if (e.key === 'Enter' && !busy) go() }} />
          ))}
          {bad('password2') && <p className="auth__bad" role="alert">{bad('password2')}</p>}
          {/* Above the button on this door, not below it: the brief's order,
              and the order a person reads in — the thing you do when the
              password will not come to you belongs beside the password. */}
          {heroIn && !demo && (
            <button type="button" className="auth__forgot auth__forgot--row" disabled={busy} onClick={() => void forgot()}>
              {t('I forgot my password')}
            </button>
          )}

          {/* Which kind of account this will be. Two buttons rather than a
              second URL: a clinician who lands on the app's own door can
              register from here, and the gate takes them to the workspace. */}
          {/* Screen 1 — age and country, for every kind of account (D-11
              applies to everyone; a clinician has a market too). */}
          {signup && (
            <div className="auth__gate">
              <label className="auth__gatefield">
                <span>{m('ONB-1.1')} <i className="auth__req">{t('required')}</i></span>
                <input className="auth__input" type="date" value={birthDate} max={new Date().toISOString().slice(0, 10)}
                  autoComplete="bday" ref={hold('birth')}
                  onChange={(e) => { setBirthDate(e.target.value); setPartialDate(e.target.validity.badInput) }} />
              </label>
              {bad('birth') && <p className="auth__bad" role="alert">{bad('birth')}</p>}
              <label className="auth__gatefield">
                <span>{m('ONB-1.2')} <i className="auth__req">{t('required')}</i></span>
                <select className="auth__input" value={country} autoComplete="country" ref={hold('country')}
                  onChange={(e) => pickCountry(e.target.value)}>
                  <option value="">{t('Choose your country')}</option>
                  {SUPPORTED_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label[locale]}</option>)}
                  {OTHER_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label[locale]}</option>)}
                </select>
              </label>
              {bad('country') && <p className="auth__bad" role="alert">{bad('country')}</p>}
              {/* The reason the country is asked. It used to BE the question;
                  it is a footnote to it — and it comes after whatever the
                  field is still waiting for, because that is the more
                  urgent of the two. */}
              <small className="auth__why">{m('ONB-1.2b')}</small>
            </div>
          )}

          {signup && mode === 'b2c' && (
            /* The question was on this group as an `aria-label` only: a
               screen reader was told what the three cards are FOR and the
               eye was left to work it out from them. Every other group on
               this form asks out loud; this one asks too, in the same
               words it was already asking in. */
            <div className="auth__addressed" role="group" aria-label={t('What is this account for?')}>
              <span className="auth__addressed__q">{t('What is this account for?')}</span>
              <div className="auth__kind">
                <button type="button" className={`auth__kindbtn${kind === 'b2c_user' ? ' is-on' : ''}`}
                  aria-pressed={kind === 'b2c_user'} onClick={() => chooseKind('b2c_user')}>
                  <b>{t('For me')}</b>
                  {/* It says a code is needed, here, before the person has
                      filled anything in. Picking this card and finding out
                      three fields later is how somebody gives up on a form
                      (`auth/signupPolicy.ts`). */}
                  <small>{companyCodeRequired()
                    ? t('Sessions to listen to on my own — needs my company code')
                    : t('Sessions to listen to on my own')}</small>
                </button>
                <button type="button" className={`auth__kindbtn${kind === 'therapist' ? ' is-on' : ''}`}
                  aria-pressed={kind === 'therapist'} onClick={() => chooseKind('therapist')}>
                  <b>{t('I am a therapist')}</b>
                  <small>{t('I see people through goodloop')}</small>
                </button>
                {/* The third one (POs, 2026-11-06). It used to be a door of its
                    own at #hr, which meant the code in the invitation e-mail
                    had to carry a second address with it; the link is the
                    ordinary one now and this card is what it opens. */}
                <button type="button" className={`auth__kindbtn${kind === 'company' ? ' is-on' : ''}`}
                  aria-pressed={kind === 'company'} onClick={() => chooseKind('company')}>
                  <b>{t('For my company')}</b>
                  <small>{t('I manage goodloop where I work')}</small>
                </button>
              </div>
            </div>
          )}

          {signup && asTherapist && <>
            {labelled(hero, t('Full name'), (
              <input className="auth__input" type="text" placeholder={hero ? '' : t('Full name')}
                value={name} ref={hold('name')} onChange={(e) => setName(e.target.value)} />
            ))}
            {bad('name') && <p className="auth__bad" role="alert">{bad('name')}</p>}
            {/* NO REGISTRATION NUMBER HERE. It was asked on this door and
                asked again on the first screen behind it, and the two asked
                for different things: this field took anything ("CRP
                04/45821"), while the professional screen wants the digits
                alone beside a region of its own, and validates them. So the
                number a clinician typed at the door was in a shape no
                reviewer could check, and was written to `therapists.crp`
                before the real one arrived.

                Reported as "the CRP number is asked already during the 2nd
                screen of registration, so I would not ask it also during the
                first Sign Up screen" — and the answer then was to ask it on
                the screen behind this door. That screen was asking for the
                name and the address a second time, so the owner's answer is
                the other way round (2026-12-03): the number is asked HERE,
                beside the region it needs, and the screen behind the door is
                no longer in the way. The shape is checked, which is what was
                wrong with asking it here the first time. */}
            {labelled(hero, t('Professional body'), (
              <select className="auth__input" value={registry}
                onChange={(e) => {
                  const r = e.target.value as 'CRP' | 'Ordine'
                  setRegistry(r)
                  /* The regions are a different list entirely: keeping the
                     old choice would send a CRP council number to the
                     Ordine. */
                  setRegion('')
                }}>
                <option value="CRP">{t('CRP — Conselho Regional de Psicologia (Brazil)')}</option>
                <option value="Ordine">{t('Ordine degli Psicologi (Italy)')}</option>
              </select>
            ))}
            {labelled(hero, registry === 'CRP' ? t('CRP registration number') : t('Albo registration number'), (
              <input className="auth__input" type="text" inputMode="numeric"
                placeholder={hero ? '' : (registry === 'CRP' ? '158342' : '12345')}
                value={licence} ref={hold('licence')} onChange={(e) => setLicence(e.target.value)} />
            ))}
            <small className="auth__why">{t('the digits only — the region is the field below')}</small>
            {bad('licence') && <p className="auth__bad" role="alert">{bad('licence')}</p>}
            {labelled(hero, registry === 'CRP' ? t('CRP region') : t('Ordine region'), (
              <select className="auth__input" value={region} ref={hold('region')}
                onChange={(e) => setRegion(e.target.value)}>
                <option value="">{t('Choose…')}</option>
                {(registry === 'CRP' ? CRP_REGIONS : ORDINE_REGIONS).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            ))}
            {bad('region') && <p className="auth__bad" role="alert">{bad('region')}</p>}
            {labelled(hero, t('GLCP certification number'), (
              <input className="auth__input" type="text" placeholder={hero ? '' : t('GLCP certification number')}
                value={glcp} ref={hold('glcp')} onChange={(e) => setGlcp(e.target.value)} />
            ))}
            <small className="auth__why">{t('cross-validated with the training platform')}</small>
            {bad('glcp') && <p className="auth__bad" role="alert">{bad('glcp')}</p>}
            {/* THE FILE, not its name. It is held here and uploaded to the
                private `credentials` bucket the moment the account exists —
                the earliest moment there is a session to upload it under. */}
            {/* ONE LABEL. `labelled()` wraps its field in a label of its own
                on the public door, and a label inside a label is both invalid
                and ambiguous about which control the outer one names — so
                this field is its own label, with the hidden input inside it:
                a click anywhere on the box opens the picker. */}
            <label className="auth__lbl auth__filefield" ref={hold('certificate')}>
              {hero && <span className="auth__lbltext">{t('Professional certificate')}</span>}
              <span className="auth__file">
                {/* The label above already names the field where it is
                    shown; repeating it inside the box said the same two
                    words twice. Where there is no label — the compact
                    doors, which work by placeholder — the box is the
                    only thing that can name it. */}
                <span className="auth__filename">
                  {certificate?.name || (hero ? t('Choose file') : t('Professional certificate'))}
                </span>
              </span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" hidden
                onChange={(e) => setCertificate(e.target.files?.[0] ?? null)} />
            </label>
            <small className="auth__why">{t('PDF/JPG/PNG · 10MB max')}</small>
            {bad('certificate') && <p className="auth__bad" role="alert">{bad('certificate')}</p>}
            {/* Optional, and the only place that asks: a professional record
                nothing gates on, kept so a reviewer and the clinician's own
                profile line have it (M2R). */}
            {labelled(hero, t('Insurance expiry date (optional)'), (
              <input className="auth__input" type="date" value={insuranceExpires}
                onChange={(e) => setInsuranceExpires(e.target.value)} />
            ))}
            {labelled(hero, t('Insurer and policy number (optional)'), (
              <input className="auth__input" type="text" placeholder={hero ? '' : t('insurer · policy number')}
                value={insuranceRef} onChange={(e) => setInsuranceRef(e.target.value)} />
            ))}
            {/* LAST, because a declaration is about what is written above it.
                The same words the professional screen used, so what was
                agreed to does not quietly change with the screen it is on. */}
            <label className="auth__declare" ref={hold('attested')}>
              <input type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} />
              <span>{t('I confirm that I am registered and authorised to practise in the territory above, that I practise from it, and that no disciplinary proceedings are outstanding against me (P2.1, P2.3).')}</span>
            </label>
            {bad('attested') && <p className="auth__bad" role="alert">{bad('attested')}</p>}
          </>}
          {signup && asCompany && <>
            {labelled(hero, t('Company code (required)'), (
              <input className="auth__input" type="text" placeholder={hero ? '' : t('Company code (required)')}
                autoCapitalize="characters" spellCheck={false} ref={hold('companyCode')}
                value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} />
            ))}
            {bad('companyCode') && <p className="auth__bad" role="alert">{bad('companyCode')}</p>}
            {/* The SAME sentence the optional field below gets. Without it a
                well-shaped code for a company that is unknown or paused
                blocked the button with nothing marked anywhere: `problems`
                was empty, so `nudge()` had no field to scroll to and the only
                text on screen was "fill in the fields marked above". An
                invite link for a paused company landed here directly. */}
            {codeCheck && (
              <p className={`auth__code${codeCheck.ok ? ' is-ok' : ''}`} role={codeCheck.ok ? undefined : 'alert'}>{codeCheck.text}</p>
            )}
          </>}
          {signup && !asTherapist && !asCompany && <>
            {/* Not optional any more: it is the name the app greets this
                person by every morning, and "Bom dia," with nothing after
                the comma is not a greeting. */}
            {labelled(hero, t('Your name'), (
              <input className="auth__input" type="text" placeholder={hero ? '' : t('Your name')}
                value={name} ref={hold('name')} onChange={(e) => setName(e.target.value)} />
            ))}
            {bad('name') && <p className="auth__bad" role="alert">{bad('name')}</p>}
            {/* The code field is on the demo door too. It is the only way to
                hand a demo account a convention — and a demo of Professional
                Support that cannot be switched on is not a demo of it.

                REQUIRED now, and labelled so: an employee account is created
                against a company. It also needs a `ref`, which it never had
                while it was optional — without one, pressing the button
                with the field empty had nowhere to scroll to. */}
            {labelled(hero, companyCodeRequired() ? t('Company code (from HR)') : t('Company code (from HR, optional)'), (
              <input className="auth__input" type="text"
                placeholder={hero ? '' : (companyCodeRequired() ? t('Company code (from HR)') : t('Company code (from HR, optional)'))}
                autoCapitalize="characters" spellCheck={false} ref={hold('companyCode')}
                value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} />
            ))}
            {bad('companyCode') && <p className="auth__bad" role="alert">{bad('companyCode')}</p>}
            {codeCheck && (
              <p className={`auth__code${codeCheck.ok ? ' is-ok' : ''}`} role={codeCheck.ok ? undefined : 'alert'}>{codeCheck.text}</p>
            )}

            {/* The guided voice speaks TO the listener, and Italian and
                Portuguese make the listener's gender audible — "sei pronto"
                or "sei pronta". One recording cannot do both, so the app has
                to know before the first session. Asked as what it is: how the
                audio addresses you, not who you are. */}
            <div className="auth__addressed" role="group" aria-label={t('How the audio addresses you')} ref={hold('addressedAs')}>
              <span className="auth__addressed__q">{t('How should the audio address you?')}</span>
              {/* Two words, so two columns: `--pair` is what tells the door
                  to put them side by side rather than stacking them like
                  the three account cards. */}
              <div className="auth__kind auth__kind--pair">
                <button type="button" className={`auth__kindbtn${addressedAs === 'f' ? ' is-on' : ''}`}
                  aria-pressed={addressedAs === 'f'} onClick={() => setAddressedAs('f')}>
                  <b>{t('Feminine')}</b>
                  <small>{t('feminine form')}</small>
                </button>
                <button type="button" className={`auth__kindbtn${addressedAs === 'm' ? ' is-on' : ''}`}
                  aria-pressed={addressedAs === 'm'} onClick={() => setAddressedAs('m')}>
                  <b>{t('Masculine')}</b>
                  <small>{t('masculine form')}</small>
                </button>
              </div>
              {/* What the form is waiting for FIRST, then the footnote: the
                  same order the country question uses, and the order the two
                  are urgent in. */}
              {bad('addressedAs') && <p className="auth__bad" role="alert">{bad('addressedAs')}</p>}
              <small className="auth__fine">{t('You can change this any time in Profile.')}</small>
            </div>
            {offersPromo && <>
              {labelled(hero, t('Promo code (optional)'), (
                <input className="auth__input" type="text" placeholder={hero ? '' : t('Promo code (optional)')}
                  autoCapitalize="characters" spellCheck={false}
                  value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} />
              ))}
              {promoCheck && (
                <p className={`auth__code${promoCheck.ok ? ' is-ok' : ''}`}>{promoCheck.text}</p>
              )}
            </>}
          </>}
        </div>

        {error && <div className="auth__error">{error}</div>}
        {resetSent && (
          <div className="auth__sent">
            {t('If that address has an account, a reset link is on its way. Check your inbox.')}
          </div>
        )}

        {/* Live whether or not the form is complete. A button that refuses
            has to say what it is waiting for — greyed out, it only says
            "no". */}
        <button
          className={`auth__btn${blocked ? ' is-waiting' : ''}`}
          disabled={busy}
          aria-disabled={blocked}
          onClick={go}
        >
          {busy ? t('Please wait…') : signup ? t('Create account') : t('Sign in')}
        </button>
        {tried && blocked && !error && (
          <p className="auth__need" aria-live="polite">{t('Fill in the fields marked above to continue.')}</p>
        )}
        {/* The two ways out of this form, on one line under the button.
            They used to be stacked, each on its own full-width row, and the
            way to an ACCOUNT — the thing a first-time person is here for —
            was the lower of the two, written as a question ("New here?")
            that the person has to read past to find the verb. Two plain
            verbs, side by side. Forgetting a password is a sign-in problem
            only: on the sign-up form there is no password to have forgotten. */}
        {(!noSignup || (!signup && !demo)) && (
          <div className="auth__alt">
            {/* On the public door's sign-in state this link has already been
                printed, above the button. */}
            {!signup && !demo && !heroIn && (
              <button type="button" className="auth__forgot" disabled={busy} onClick={() => void forgot()}>
                {t('Forgot your password?')}
              </button>
            )}
            {!noSignup && !heroIn && (
              <button type="button" className="auth__toggle" onClick={() => { setSignup((s) => !s); setError(null); setTried(false); setResetSent(false) }}>
                {signup ? t('Sign in') : t('Create an account')}
              </button>
            )}
          </div>
        )}

        {/* The foot of the card on the public door: the way to an account,
            and nothing else. It read "Primeiro acesso? Use o código da sua
            empresa" — the company code named as the way in, because that is
            what a first-timer is holding — and the POs prefer the plain
            verb (2026-11-06). The question and the code go with it; the
            code is still a field on the form this opens. */}
        {heroIn && (
          <p className="auth__first">
            <button type="button" className="auth__firstlink" onClick={() => { setSignup(true); setError(null); setTried(false); setResetSent(false) }}>
              {t('Create an account')}
            </button>
          </p>
        )}

        {demo && <p className="auth__demo">{t('Demo mode — any email & password works. Tap {action}.', { action: signup ? t('Create account') : t('Sign in') })}</p>}
        {isB2b && !demo && <p className="auth__fine">{t('Clinician accounts start unverified — credentialing is reviewed before patient sessions.')}</p>}

        {/* The card's foot, one centred column below a hairline: Help now on
            its own line (on every screen, the door included — CRS-01), then
            the two secondary links side by side. They used to be three
            differently aligned rows — two links split across a ragged row
            with the pill, and a third centred under them. */}
        <div className="auth__foot">
          <HelpNowButton variant="inline" />
          {/* One link, so no separator: "All apps" went with the other
              doors (POs, 2026-11-06) and the middle dot was left pointing
              at nothing. */}
          <nav className="auth__links" aria-label={t('Links')}>
            <a className="auth__hub" href="#legal" target="_blank" rel="noreferrer">{t('Legal information')} ↗</a>
          </nav>
        </div>
      </div>
    </div>
  )
}

/* ---- which account may stand where -------------------------------------

   Four surfaces, four roles, one each. The gate used to ask only whether
   somebody was signed in, so a patient account that opened `#admin` got the
   admin console: every panel drawn, the catalogue and the company list on
   screen, and only the database's own row policies deciding what it could
   change. Being unable to WRITE is not the same as not being let in.

   An account is not offered a choice of surface, either. It has exactly one,
   and landing on another means the door was wrong, not that permission is
   missing — so the gate sends it where it belongs instead of stopping it. */

const ROLE_FOR_SURFACE: Record<GateMode, Role> = {
  b2c: 'b2c_user',
  b2b: 'therapist',
  hr: 'hr_admin',
  admin: 'admin',
  sales: 'sales',
}

/** Where each role's own surface lives. The patient app owns the empty hash,
    which is what the app opens on. */
const HOME_FOR_ROLE: Record<Role, string> = {
  b2c_user: '',
  therapist: '#therapist',
  hr_admin: '#hr',
  admin: '#admin',
  sales: '#sales',
}

const SURFACE_NAME: Record<Role, string> = {
  b2c_user: 'goodloop',
  therapist: 'goodloop clinic',
  hr_admin: 'goodloop for employers',
  admin: 'goodloop admin',
  sales: 'goodloop commerciale',
}

export type GateMode = 'b2c' | 'b2b' | 'admin' | 'hr' | 'sales'

/**
 * `allow` widens a surface beyond the one role its door implies, for the one
 * place that genuinely serves two: the Sound Studio is authoring, used by the
 * team and by the clinicians who compose a session in it. Everything else
 * takes the single role its door is for.
 */
/** The surfaces that no longer have a door of their own: signed out, they
    send you to the one public door and the account decides where you land
    from there (POs, 2026-11-06). The Studio keeps its own — it is an
    authoring tool reached from a console, like admin and commercial. */
const SHARES_THE_DOOR: GateMode[] = ['b2b', 'hr']

/** One frame on the way to the public door. A redirect and not a link: a
    person who typed #hr wanted to sign in, not to read about where. */
function ToTheDoor({ to = R_LOGIN }: { to?: string }) {
  const { t } = useI18n()
  useEffect(() => {
    /* The address they actually asked for, kept until they have signed in.
       Written BEFORE the reload below, which is what destroys it, and read
       once by the sign-in handler above (`auth/intended.ts`). */
    rememberIntended(window.location.hash)
    /* A reload, not a hash change: each surface mounts its own data layer
       and its own gate, and only a load puts the person on the right one.
       That is the opposite of what the public site needs — see `navigate()`
       in `components/ambient/stage.ts` — and it is right here, because this
       is a person crossing from one surface to another. */
    window.location.href = window.location.pathname + to
  }, [to])
  return (
    <div className="auth auth--loading auth--b2c su-studio">
      <div className="auth__spin" aria-label={t('Loading')} />
    </div>
  )
}

export function AuthGate({ mode, allow, children }: { mode: GateMode; allow?: Role[]; children: ReactNode }) {
  const { ready, user, role, deactivated, profileUnreachable, retryProfile, signOut, releaseHalfMadeAccount } = useAuth()
  const { t } = useI18n()
  /* Only for the "not set up yet" dead end below. */
  const [freeing, setFreeing] = useState(false)
  const [freeMsg, setFreeMsg] = useState<string | null>(null)
  async function releaseAddress() {
    if (!window.confirm(t('This deletes the unfinished account so the address is free again. Continue?'))) return
    setFreeing(true)
    setFreeMsg(null)
    try {
      await releaseHalfMadeAccount()
    } catch (e) {
      setFreeMsg((e as Error).message || t('We could not release this address. The goodloop team can finish it.'))
    } finally {
      setFreeing(false)
    }
  }
  /* The waiting and the dead ends wear the door's own ground, or the pause
     before the door is a flash of a different colour. `auth--b2c` travels
     with `su-studio` because that pair is what carries the daylight palette
     (index.css, "the person's door"). */
  const isB2c = mode === 'b2c'
  const ground = isB2c ? ' auth--b2c su-studio' : ''

  /* The account has a surface and it is not this one: go there. A person who
     followed an old link, or a bookmark from another role, should end up in
     their own app rather than reading about why they cannot be here. */
  /* One exception: somebody from the team walking a prospect through the
     product. Preview is per tab, only a console can turn it on, and the
     surface it opens runs on the demo fixtures rather than the live
     database — so this widens what those two roles may LOOK at, never what
     they may touch.

     The commercial role had to be added here. Without it "Fare una demo"
     opened, say, the patient app, the gate found a `sales` account standing
     on a `b2c_user` surface, called it misplaced and sent it home — so
     every demo button bounced straight back to the console it was pressed
     from, which is exactly what it looked like from the outside: nothing
     happening. */
  const allowed = allow ?? [ROLE_FOR_SURFACE[mode]]
  const inPreview = previewing() && (role === 'admin' || role === 'sales')
  const misplaced = ready && !!user && !!role && !allowed.includes(role) && !inPreview

  /* A flag left behind — an admin who signed out in this tab and somebody else
     signed in, or a flag set by hand — must not put anyone else on demo data
     without knowing it. Only an admin keeps it. */
  useEffect(() => {
    if (ready && role && role !== 'admin' && role !== 'sales' && previewing()) clearPreview()
  }, [ready, role])
  useEffect(() => {
    if (misplaced && role) window.location.hash = HOME_FOR_ROLE[role]
  }, [misplaced, role])

  if (!ready) {
    return (
      /* same ground as the door it precedes, or the wait is a white flash */
      <div className={`auth auth--loading${ground}`}>
        <div className="auth__spin" aria-label={t('Loading')} />
      </div>
    )
  }
  if (!user) {
    /* `allow` means this surface serves more than the one role its mode
       names — the Studio — and that one keeps its own door. */
    if (!allow && SHARES_THE_DOOR.includes(mode)) return <ToTheDoor />
    /* The person's door has an address of its own now (`#entrar`), because
       the empty hash became the landing page. A signed-out visitor who
       arrives on an app route — a bookmark, a deep link, a stale tab — is
       sent to it rather than shown a door at a URL that is not the door's:
       one address for signing in, which is also the one the landing's
       Entrar button and every invitation point at. Not in the phone build,
       where there is no landing and the hash means nothing. */
    if (mode === 'b2c' && !__GL_APP__ && publicStage(window.location.hash) === null) return <ToTheDoor to={R_LOGIN} />
    return <AuthScreen mode={mode} />
  }

  /* ---- turned off ---------------------------------------------------------

     An admin switching an account off in console → Utenti e ruoli wrote
     `profiles.active = false`, and nothing read it: the account signed in
     and opened its surface exactly as before, so the one control for cutting
     somebody loose did nothing. Reported as "I deactivated a User and I can
     still access the app and login without a problem and no error message
     to show me it's deactivated."

     BEFORE the misplaced check and before the no-role one: a switched-off
     account has no surface to be in the wrong one of. It is offered the
     door, because the person at the keyboard may simply have the wrong
     account open.

     Worth saying plainly: this is the APP refusing, not the database. A
     deactivated account's session is still a session, and the row policies
     still see it as itself. Closing that gap means `and active` on the
     person's own policies, which is a wider change than a gate and belongs
     to the hardening pass. */
  if (deactivated === true) {
    return (
      <div className={`auth${ground}`}>
        <div className="auth__card">
          <div className="auth__brand"><BrandLogo variant="green" /></div>
          <h1 className="auth__title">{t('This account is switched off')}</h1>
          <p className="auth__sub">
            {t('Someone at goodloop has deactivated it. If you think that is a mistake, write to support.')}
          </p>
          <button className="auth__toggle" onClick={() => void signOut()}>{t('Sign in with another account')}</button>
        </div>
      </div>
    )
  }

  if (misplaced && role) {
    // the redirect above is already on its way; this is what is on screen for
    // the frame it takes, and what stays if the hash change is blocked
    return (
      <div className={`auth${ground}`}>
        <div className="auth__card">
          <div className="auth__brand"><BrandLogo variant="green" /></div>
          <h1 className="auth__title">{t('Taking you to your app')}</h1>
          <p className="auth__sub">
            {t('This account belongs to {surface}.', { surface: SURFACE_NAME[role] })}
          </p>
          <button className="auth__btn" onClick={() => { window.location.hash = HOME_FOR_ROLE[role] }}>
            {t('Continue')}
          </button>
          <button className="auth__toggle" onClick={() => void signOut()}>{t('Sign in with another account')}</button>
        </div>
      </div>
    )
  }

  /* ---- signed in, and we could not ASK -----------------------------------

     Before the no-profile screen below, because it is the one that was being
     shown by mistake. Reported from a phone: "I was listening to a protocol
     and the hotspot died… when I pressed play again it played a few seconds
     and then it got me an error screen, something like Your account is not
     configured."

     Nothing was wrong with the account. The gate reads `profiles` to find
     out what an account IS, and a failed read used to come back looking
     exactly like an account with no row — so an offline tab was told it had
     no profile, and offered a button that deletes the login.

     A read that fails after a good one now keeps the answer it had, so a
     session survives a blip without this screen appearing at all
     (`auth/auth.tsx`). This is the other case: offline before the profile
     was ever read. It says what happened, it asks again by itself when the
     connection comes back, and it offers NOTHING destructive. */
  if (profileUnreachable) {
    return (
      <div className={`auth${ground}`}>
        <div className="auth__card">
          <div className="auth__brand"><BrandLogo variant="green" /></div>
          <h1 className="auth__title">{t('We cannot reach goodloop')}</h1>
          <p className="auth__sub">
            {t('You are signed in, but your connection dropped before we could open your app. It will open by itself as soon as you are back online.')}
          </p>
          <button className="auth__btn" onClick={() => retryProfile()}>{t('Try again')}</button>
          <button className="auth__toggle" onClick={() => void signOut()}>{t('Sign out')}</button>
        </div>
      </div>
    )
  }

  /* Signed in, no profile row: nothing can be inferred about this account, so
     nothing is opened. It is a real state — a sign-up whose profile insert
     failed — and it needs saying out loud rather than looping on a redirect. */
  if (!role) {
    return (
      <div className={`auth${ground}`}>
        <div className="auth__card">
          <div className="auth__brand"><BrandLogo variant="green" /></div>
          <h1 className="auth__title">{t('This account is not set up yet')}</h1>
          <p className="auth__sub">
            {t('It has no profile, so it has no app to open. Ask the goodloop team to finish setting it up.')}
          </p>
          {/* Not a dead end any more. The usual reason to land here is that
              the profile row arrived a moment after the gate looked for it —
              a reload asks again, and costs nothing when the answer is the
              same. Signing out stays, for the account that really has none. */}
          <button className="auth__btn" onClick={() => window.location.reload()}>{t('Try again')}</button>
          {/* The other way to arrive here is a sign-up that was INTERRUPTED —
              the tab closed, or the network dropped, while the profile was
              being written. The rollback inside `signUp` cannot run for one of
              those, so without this the address stays taken by an account
              that can never open anything, and signing out only hides it. The
              person is holding the address; they are the one who can say it
              should go. */}
          <button
            className="auth__toggle"
            disabled={freeing}
            onClick={() => void releaseAddress()}
          >
            {freeing ? t('Releasing…') : t('Release this address so I can register again')}
          </button>
          {freeMsg && <p className="auth__err" role="alert">{freeMsg}</p>}
          <button className="auth__toggle" onClick={() => void signOut()}>{t('Sign out')}</button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
