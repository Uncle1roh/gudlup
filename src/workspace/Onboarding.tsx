/* ============================================================================
   Therapist Workspace — first-time flow (TH-ON-1 … TH-ON-4)

   TH-ON-1 IS A WAY BACK, NOT A STEP (owner, 2026-12-03). The door asks a
   clinician for the register, the number, the region, the GLCP number and
   the certificate, because it is already asking for their name and their
   address and this screen was asking for both again:

     "na parte do registro do terapeuta temos uma tela extra com várias
      informações duplicadas, como nome, email etc."

   So an ordinary registration never sees this screen: the credential row
   arrives with its document and the person goes straight to the review. It
   is still here, and still has to be, for the account that arrives with no
   document — an upload that failed, or an account made before the door
   asked — and it asks only for what is actually missing. Nothing on it is
   a field the product already has.

   Four screens, once. The therapist has ALREADY completed the 68-hour GLCP
   training on the external eLearning platform, so this flow does not teach
   anything: it verifies credentials and takes a legal signature.

   TH-ON-2 has four states, and they are genuinely different outcomes rather
   than cosmetic variants — approved auto-advances, rejected shows a reason and
   a resubmit path, and "documents needed" opens an upload for the specific
   thing the reviewer asked for. Treating them as one screen with a status line
   would lose the action each one needs.

   That state is the SERVER's. It used to be a field in this browser's own
   workspace store, next to a button that set it to "approved" — so the screen
   that exists to check whether somebody is a clinician was answered by the
   person being checked, and the certificate they chose was never uploaded
   anywhere: the form kept the file NAME. A reviewer in the admin console was
   approving a string somebody had typed about themselves.

   Now: the file goes to the private `credentials` bucket, the row is written
   by `submit_credentials()` which can only ever set status back to 'pending',
   and this screen reads `therapists.status` back. Nothing here can approve
   anybody, which is the only property this screen really needs.

   TH-ON-3 will not enable its checkbox until the terms have actually been
   scrolled to the bottom, because a signature block records a full name, a
   licence number and a timestamp — an audit trail is only worth having if the
   act it records was real.
   ============================================================================ */

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cropResize } from '../components/cropResize'
import { useBackgrounds } from '../app/backgrounds'
import { useLegal } from '../legal/LegalContext'
import { HelpNowButton } from '../legal/HelpNow'
import { legalDoc, blocksFor } from '../legal/corpus'
import { LEGAL_VERSION } from '../legal/types'
import { useI18n } from '../i18n'
import { useDataProvider } from '../data/provider'
import { useAuth } from '../auth/auth'
import { uploadCredentialDoc, type CredentialDoc } from '../b2b/credentials'
import type { Therapist } from '../b2b/data'
import type { TherapistAccount } from './data'
import { isBareRegistrationNumber } from '../b2b/registration'
import { CRP_REGIONS, ORDINE_REGIONS, practiceCountryFor } from '../b2b/registers'

interface OnboardingProps {
  account: TherapistAccount
  /** The credential record as the SERVER has it. The only thing that decides
      whether this flow is over. */
  cred: Therapist
  onSubmit: (patch: Partial<TherapistAccount>) => void
  /** Re-read the credential record after a submission. */
  onCredChanged: () => void
  onSign: () => void
  onFinish: (enterSandbox: boolean) => void
}

/* The two registers, read from `b2b/registers.ts` — the door asks for them
   too now, and a region one accepts and the other does not is a form that
   cannot be finished. */

export function TherapistOnboarding({ account, cred, onSubmit, onCredChanged, onSign, onFinish }: OnboardingProps) {
  // above every return: a hook after one would change the hook count
  const legal = useLegal()
  /* Registration is asked for once; after that the SERVER decides whether this
     flow continues. A therapist who has submitted sits on TH-ON-2 until a
     reviewer moves them, and no amount of clicking in here changes that.

     APPROVED IS APPROVED. This used to ask for a registration whenever the
     credential row carried no uploaded documents — and a therapist approved by
     a reviewer who filed the paperwork elsewhere has none. They were sent to
     fill in a form about credentials that had already been accepted, on every
     browser they opened, and the workspace behind it stayed shut. The local
     `submittedAt` is a UI breadcrumb; the row's status is the fact. */
  if (cred.status !== 'approved' && !account.submittedAt && !cred.documents.length) {
    return <WithHelp><Registration account={account} cred={cred} onSubmit={onSubmit} onCredChanged={onCredChanged} /></WithHelp>
  }
  if (cred.status !== 'approved') return <WithHelp><VerificationPending account={account} cred={cred} onCredChanged={onCredChanged} /></WithHelp>
  /* The Terms screen is owed until the SERVER has this version accepted —
     the same test the gate in WorkspaceApp applies. Keying it on the local
     `termsSignedAt` alone was a loop: every therapist who signed before the
     acceptance was recorded server-side (all of them, the day versioned terms
     shipped, and anyone after a new version) skipped the Terms, landed on the
     sandbox intro, and was sent back to it by the gate on every click. */
  if (!account.termsSignedAt || (legal.loaded && !legal.accepted('professional'))) {
    return <WithHelp><Terms account={account} onSign={onSign} /></WithHelp>
  }
  return <WithHelp><SandboxIntro onFinish={onFinish} /></WithHelp>
}

/**
 * Help now on the first-time screens too (CRS-01): every screen, not only
 * the ones behind the gate.
 *
 * …AND THE DOOR'S OWN SURFACE. These four screens are the only thing a
 * clinician sees between registering and being let in, and they were the
 * pale card the console was built on before it went cream — a different
 * product from the photograph they had just signed up on. Reported as "the
 * second screen for therapists, I would put the same dark tint and the same
 * woman with fire background. Now it seems to still be the 'old' version of
 * the app."
 *
 * So they stand on the same picture the door does — the one the commercial
 * console sets (console → Sfondi), not a file named in a stylesheet — and
 * the dark token set comes with it (`ui2/workspace2.css`). The console
 * BEHIND them is untouched: it is cream by decision, and a clinician at
 * work is not at a door.
 */
export function WithHelp({ children }: { children: React.ReactNode }) {
  const photo = useBackgrounds().landing
  return (
    <div
      className="w-authwrap w-authwrap--door"
      style={{ '--w-door-photo': `url("${photo}")` } as CSSProperties}
    >
      <div className="w-auth__help"><HelpNowButton variant="inline" /></div>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------ TH-ON-1 --- */

function Registration({ account, cred, onSubmit, onCredChanged }: {
  account: TherapistAccount
  cred: Therapist
  onSubmit: OnboardingProps['onSubmit']
  onCredChanged: () => void
}) {
  const { t } = useI18n()
  const dp = useDataProvider()
  /* The FILE, not its name. The old form kept `f.name` and dropped the file on
     the floor, so "Professional certificate" was a field that recorded that a
     file had once been chosen. */
  const [certificate, setCertificate] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [sendErr, setSendErr] = useState<string | null>(null)
  /* ---- THE PROFILE PHOTO, WHICH WAS NEVER SAVED ------------------------

     This field was required, and what it kept was a base64 data URL in the
     local workspace store — this browser's own localStorage. Nothing
     uploaded it: a reviewer never saw it, and a person booking a session
     saw the clinician's initials. Spotted in a walkthrough as "no need for
     photo yet, since it's not even saved yet".

     Worse than not saving: the data URL was the WHOLE original file, so a
     photograph off a phone was a 16 MB string going into a 5 MB store —
     which throws, and takes the rest of the local account with it.

     Now it is the same upload every other surface uses: centre-cropped to a
     512px JPEG and written to the `avatars` bucket with the profile row
     pointing at it (`setMyAvatar`), which is what the booking screens read.
     The data URL is gone; the preview below is an object URL that lives as
     long as this screen. */
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null)
  const [photoWarn, setPhotoWarn] = useState<string | null>(null)
  /* A photograph may already be there — this screen is reachable again after
     a rejected submission, and the workspace header can set one too. */
  const [savedPhoto, setSavedPhoto] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void dp.getMyAvatarUrl().then((u) => { if (alive) setSavedPhoto(u) }).catch(() => undefined)
    return () => { alive = false }
  }, [dp])
  /* M2R-01/03/04: which body, where they practise from, and their cover. The
     attestation is a statement the professional makes, recorded with a date;
     booking is blocked where it is missing. */
  const [registry, setRegistry] = useState<'CRP' | 'Ordine'>('CRP')
  const [practiceCountry, setPracticeCountry] = useState<'BR' | 'IT'>('BR')
  const [attested, setAttested] = useState(false)
  const [insuranceExpires, setInsuranceExpires] = useState('')
  const [insuranceRef, setInsuranceRef] = useState('')

  /** Upload first, then write the row. A row pointing at an object that failed
      to upload would put an empty review in front of a reviewer. */
  async function send(form: Partial<TherapistAccount>) {
    setSendErr(null)
    setSending(true)
    try {
      const docs: CredentialDoc[] = [...cred.documents]
      if (certificate) docs.push(await uploadCredentialDoc(certificate))
      /* The photograph goes with the documents, and a failure here does NOT
         stop the registration: the credentials are what a reviewer needs,
         and the picture can be set from the workspace header afterwards.
         What it must not do is fail silently, which is how it behaved for
         as long as it was not uploaded at all. */
      if (photo) {
        try {
          await dp.setMyAvatar(await cropResize(photo.file))
          setPhotoWarn(null)
        } catch {
          setPhotoWarn(t('Your registration was sent, but the photo could not be saved. You can add it later from your profile.'))
        }
      }
      /* The registration number the reviewer checks. The local account calls it
         a licence; the therapists row calls it `crp`. Same number. */
      await dp.submitCredentials(String(form.licenceNumber ?? account.licenceNumber ?? ''), docs)
      await dp.updateMyProfessionalRecord({
        registry, registryRegion: String(form.licenceRegion ?? ''), practiceCountry, attestedAt: Date.now(),
        insuranceExpiresAt: insuranceExpires || null, insuranceDoc: insuranceRef.trim() || null,
        /* To the server, where the reviewer who cross-validates it can see
           it. It used to stay in this browser (supabase/50). */
        glcpNumber: String(form.glcpNumber ?? '').trim() || null,
      }).catch(() => undefined)
      onSubmit({ ...form, submittedAt: Date.now() })
      onCredChanged()
    } catch (e) {
      setSendErr((e as Error).message)
    } finally {
      setSending(false)
    }
  }
  /* NO NAME AND NO ADDRESS. They are the account's — typed at the door,
     stored on the profile, printed in the header above this card — and
     asking for them here let somebody write a third version of their own
     name into a form about their licence. */
  const [form, setForm] = useState({
    licenceNumber: account.licenceNumber,
    licenceRegion: account.licenceRegion || '',
    glcpNumber: account.glcpNumber,
    certificateName: account.certificateName ?? '',
  })
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const photoRef = useRef<HTMLInputElement>(null)

  const errors: Record<string, string> = {}
  if (!form.licenceNumber.trim()) errors.licenceNumber = t('Required')
  /* A FORMAT check, and only that: whether the number exists and belongs to
     this person is the document upload and a human reviewer. An unchecked
     field sent a reviewer a name or a typo to vouch for, and the region is
     asked for separately, so letters and slashes do not belong in it
     (`b2b/registration.ts`). */
  else if (!isBareRegistrationNumber(form.licenceNumber)) {
    errors.licenceNumber = t('Four to six digits, with no region and no letters — for example 158342.')
  }
  /* THE DOCUMENT IS THE ONLY THING THIS SCREEN EXISTS FOR. A reviewer
     approving a number somebody typed about themselves is not a review.

     The GLCP number and the photograph are no longer gates. The number is
     asked at the door and lives on the credential row; a photograph was
     REQUIRED here while nothing uploaded it at all, and it is set from the
     workspace header, so a clinician was held at a form by a field that
     could not be satisfied in a way anybody would ever see. */
  if (!form.certificateName) errors.certificateName = t('Upload your professional certificate')

  const valid = Object.keys(errors).length === 0
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  const blur = (k: string) => setTouched((s) => ({ ...s, [k]: true }))
  const err = (k: string) => (touched[k] ? errors[k] : undefined)

  function readPhoto(file: File | undefined) {
    if (!file) return
    setPhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.preview)
      return { file, preview: URL.createObjectURL(file) }
    })
  }

  return (
    <div className="w-auth">
      <div className="w-auth__card">
        <div className="w-brand">goodloop</div>
        <h1 className="w-h1">{t('Welcome to goodloop')}</h1>
        <p className="w-lead">{t('Complete your professional registration to get started.')}</p>

        <div className="w-form">
          {/* The name and the address used to open this form. They are on the
              account already — see the note on `form`. */}
          <Field label={t('Professional body')}>
            <select className="w-input" value={registry} onChange={(e) => { const r = e.target.value as 'CRP' | 'Ordine'; setRegistry(r); setPracticeCountry(practiceCountryFor(r)); set({ licenceRegion: '' }) }}>
              <option value="CRP">{t('CRP — Conselho Regional de Psicologia (Brazil)')}</option>
              <option value="Ordine">{t('Ordine degli Psicologi (Italy)')}</option>
            </select>
          </Field>
          {/* THE NUMBER WITHOUT ITS REGION. The placeholder used to read
              "06/158342" — which is a CRP written in full, region and all —
              beside a field that asks for the region on its own. So the
              region was typed twice and the two could disagree, and it read
              as the same thing being asked over again ("I see the CRP
              number and its component asked more than once"). The region
              is the select below; this is the digits. */}
          <Field
            label={registry === 'CRP' ? t('CRP registration number') : t('Albo registration number')}
            hint={registry === 'CRP' ? t('the digits only — the region is the field below') : undefined}
            error={err('licenceNumber')}
          >
            <input className="w-input" value={form.licenceNumber} onChange={(e) => set({ licenceNumber: e.target.value })} onBlur={() => blur('licenceNumber')} placeholder={registry === 'CRP' ? '158342' : '12345'} />
          </Field>
          <Field label={registry === 'CRP' ? t('CRP region') : t('Ordine region')}>
            <select className="w-input" value={form.licenceRegion} onChange={(e) => set({ licenceRegion: e.target.value })}>
              <option value="">{t('Choose…')}</option>
              {(registry === 'CRP' ? CRP_REGIONS : ORDINE_REGIONS).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label={t('Where you practise from')} hint={t('the territory your registration authorises (D-12)')}>
            <select className="w-input" value={practiceCountry} onChange={(e) => setPracticeCountry(e.target.value as 'BR' | 'IT')}>
              <option value="BR">{t('Brazil')}</option>
              <option value="IT">{t('Italy')}</option>
            </select>
          </Field>
          {/* TWO FIELDS, EACH WITH ITS OWN LABEL. They were one — a date
              input and a text input under the single heading "Professional
              indemnity insurance" — so the date carried no label of its own
              and the only other date on this registration is the one the
              door asks for. Read in a walkthrough as the birthday being
              asked twice. A date field says which date it wants. */}
          <Field label={t('Insurance expiry date')} hint={t('your professional indemnity cover')}>
            <input className="w-input" type="date" value={insuranceExpires} onChange={(e) => setInsuranceExpires(e.target.value)} />
          </Field>
          <Field label={t('Insurer and policy number')}>
            <input className="w-input" value={insuranceRef} onChange={(e) => setInsuranceRef(e.target.value)} placeholder={t('insurer · policy number')} />
          </Field>
          {/* Optional here, and asked at the door. It is kept on this screen
              for the account that reaches it without one. */}
          <Field label={t('GLCP certification number (optional)')} hint={t('cross-validated with the training platform')} error={err('glcpNumber')}>
            <input className="w-input" value={form.glcpNumber} onChange={(e) => set({ glcpNumber: e.target.value })} onBlur={() => blur('glcpNumber')} />
          </Field>
          {/* Optional. It was required while nothing uploaded it — see the
              note on `errors`. It is saved now, and settable from the
              workspace header too. */}
          <Field label={t('Profile photo (optional)')} hint={t('shown to patients during booking · 400×400 min')} error={err('photo')}>
            <div className="w-upload">
              {(photo?.preview ?? savedPhoto) && <img className="w-upload__thumb" src={photo?.preview ?? savedPhoto ?? ''} alt="" />}
              <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => readPhoto(e.target.files?.[0])} />
              <button className="w-btn w-btn--ghost" onClick={() => photoRef.current?.click()}>
                {photo || savedPhoto ? t('Change photo') : t('Upload')}
              </button>
            </div>
          </Field>
          <Field label={t('Professional certificate')} hint={t('PDF/JPG/PNG · 10MB max')} error={err('certificateName')}>
            <label className="w-btn w-btn--ghost w-filebtn">
              {form.certificateName || t('Choose file')}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (f.size > 10 * 1024 * 1024) { blur('certificateName'); return }
                  setCertificate(f)
                  set({ certificateName: f.name })
                }}
              />
            </label>
          </Field>

          {/* THE DECLARATION GOES LAST. It sat between the insurance dates
              and the GLCP number, so somebody confirmed under their own
              registration that nothing was outstanding against them and
              then carried on filling in four more fields — reported as "the
              acceptance of terms is in the middle of the input fields
              instead of being the last to accept". A declaration is about
              what is written above it, so it belongs below all of it, next
              to the button that sends it. */}
          <label className="w-check w-check--last">
            <input type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} />
            {t('I confirm that I am registered and authorised to practise in the territory above, that I practise from it, and that no disciplinary proceedings are outstanding against me (P2.1, P2.3).')}
          </label>
        </div>

        {sendErr && <p className="w-small w-err">{sendErr}</p>}
        {photoWarn && <p className="w-small w-err">{photoWarn}</p>}
        <button
          className="w-btn w-btn--primary w-btn--block"
          disabled={!valid || sending || !attested || !form.licenceRegion}
          onClick={() => void send({ ...form, verificationRef: `GLCP-VR-${Math.floor(10000 + Math.random() * 89999)}` })}
        >
          {sending ? t('Sending…') : t('Submit for verification')}
        </button>
        <p className="w-small w-center">
          {t('Already have an account?')} <a href="#login">{t('Log in')}</a>
        </p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ TH-ON-2 --- */

function VerificationPending({ account, cred, onCredChanged }: {
  account: TherapistAccount
  cred: Therapist
  onCredChanged: () => void
}) {
  const { t } = useI18n()
  const dp = useDataProvider()
  const { signOut } = useAuth()
  const [extra, setExtra] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  /* SOMETHING HAPPENED. Reported as "when I upload, nothing changes": the
     document did arrive and did appear in the list below, but the screen
     said the same words before and after, so there was no way to tell the
     upload from a no-op. */
  const [sent, setSent] = useState(false)

  async function resubmit() {
    if (!extra) return
    setErr(null)
    setSending(true)
    try {
      const doc = await uploadCredentialDoc(extra)
      await dp.submitCredentials(cred.crp, [...cred.documents, doc])
      setExtra(null)
      setSent(true)
      onCredChanged()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSending(false)
    }
  }

  const copy: Record<Therapist['status'], { title: string; body: string }> = {
    pending: {
      title: t('Verification in progress'),
      body: t("Our team is reviewing your credentials. You'll receive an email within 48 hours."),
    },
    approved: { title: t('Approved'), body: t('Continuing to the next step…') },
    rejected: {
      title: t('We could not verify your credentials'),
      body: cred.reason ?? t('Please review your submission and try again.'),
    },
    more_info: {
      title: t('Additional documents needed'),
      body: cred.reason ?? t('Our team needs one more document to complete the review.'),
    },
  }
  const c = copy[cred.status]

  return (
    <div className="w-auth">
      <div className="w-auth__card w-auth__card--center">
        <div className="w-hourglass" aria-hidden="true">⏳</div>
        <h1 className="w-h1">{c.title}</h1>
        <p className="w-lead">{c.body}</p>
        <p className="w-small">{t('Reference:')} <span className="w-mono">{account.verificationRef}</span></p>

        {/* What the reviewer is actually looking at. Seeing the list is what
            tells a clinician whether the thing they were asked for arrived. */}
        {cred.documents.length > 0 && (
          <ul className="w-docs">
            {cred.documents.map((d) => (
              <li key={d.path}>
                <span className="w-docs__name">📄 {d.name}</span>
                <span className="w-small">{(d.sizeBytes / 1024).toFixed(0)} KB</span>
              </li>
            ))}
          </ul>
        )}

        {/* IT ARRIVED. Said once, after an upload, and it says the thing a
            person on this screen wants to know: whether anything else is
            owed of them. */}
        {sent && (
          <p className="w-small w-ok" role="status">
            {t('Document received. There is nothing else for you to do — we will write to you.')}
          </p>
        )}

        {/* Adding a document is possible in every un-approved state: waiting,
            sent back for more, or refused. There is nothing else to do here,
            and making someone wait to be allowed to answer helps no one.

            WHAT CHANGED: while the status is only "pending" this is no
            longer presented as something being asked for. Reported as "I
            find it strange that I have the confirmation already in the same
            page where I'm still asked for the documents" — and that was a
            fair reading of a page whose primary button said Submit under a
            heading that said the review was under way. The upload is
            secondary while nothing is owed, and primary the moment a
            reviewer has asked for something. */}
        <p className="w-small">
          {cred.status === 'pending'
            ? t('Nothing is needed from you right now. If somebody at goodloop has asked you for another document, you can add it here.')
            : t('Add the document the reviewer asked for.')}
        </p>
        <label className="w-btn w-btn--ghost w-filebtn">
          {/* "Enviar documento" over a button that says "Enviar o
              documento" is one sentence twice. This one only CHOOSES the
              file; the one below sends it. */}
          {extra?.name ?? t('Choose file')}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            hidden
            onChange={(e) => setExtra(e.target.files?.[0] ?? null)}
          />
        </label>
        {err && <p className="w-small w-err">{err}</p>}
        <button
          className={`w-btn w-btn--block${cred.status === 'pending' ? ' w-btn--ghost' : ' w-btn--primary'}`}
          disabled={!extra || sending}
          onClick={() => void resubmit()}
        >
          {sending ? t('Sending…') : t('Send the document')}
        </button>

        <p className="w-small">
          {t('A reviewer at goodloop decides this. You will not see patients until they do.')}
        </p>

        {/* THE WAY OUT. Reported as "I am stuck at Verificação em andamento,
            and if I do refresh, back, or input a different URL, I'm always
            brought back there… I find it strange that there is no button to
            close this chapter and be sure that you did everything."

            Being brought back here is correct — an unverified account has no
            workspace to open, and that is the one property this screen
            exists to hold. Having no way to LEAVE was not: the only exits
            were the browser's. So the chapter closes here, with the two
            sentences above saying that nothing is outstanding, and this. */}
        <button className="w-btn w-btn--ghost w-btn--block" onClick={() => void signOut()}>
          {t('Sign out')}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ TH-ON-3 --- */

/**
 * The Professional Terms (Part V.D of the legal deliverable), from the legal
 * corpus in the interface language, accepted by version and recorded on the
 * server (M2R-05). The old text — "audio protocols", "the pre-launch
 * checklist will refuse to start treatment", "end-to-end encrypted" — was a
 * description of Path B and of controls the product does not have.
 */
function Terms({ account, onSign }: { account: TherapistAccount; onSign: () => void }) {
  const { t, locale } = useI18n()
  const dp = useDataProvider()
  const legal = useLegal()
  const [atBottom, setAtBottom] = useState(false)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const doc = legalDoc('professional', locale)

  const [signError, setSignError] = useState<string | null>(null)
  async function sign() {
    setBusy(true)
    setSignError(null)
    try {
      await legal.accept('professional')
      await dp.updateMyProfessionalRecord({ termsVersion: LEGAL_VERSION, termsAcceptedAt: Date.now() }).catch(() => undefined)
      onSign()
    } catch {
      // said out loud: a silent failure here left the button doing nothing
      setSignError(t('We could not record your signature just now. Check your connection and try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-auth">
      <div className="w-auth__card">
        <h1 className="w-h1">{doc?.title ?? t('Professional Terms')}</h1>
        <p className="w-small">{t('Version {v}', { v: LEGAL_VERSION })} · <a href="#legal/professional" target="_blank" rel="noreferrer">{t('Open on the legal information page')} ↗</a></p>
        <div
          className="w-terms legal-text"
          /* The signature unlocks at the bottom of the document — and used to
             unlock ONLY from a scroll event. A panel whose content already
             fits (a short document, a tall window, a language whose draft is
             briefer) never fires one, so the box stayed disabled and the
             clinician could not finish registering at all. Measured on mount
             too: if there is nothing to scroll, they have read it. */
          ref={(el) => { if (el && el.scrollHeight <= el.clientHeight + 24) setAtBottom(true) }}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setAtBottom(true)
          }}
        >
          {doc && blocksFor(doc, legal.market).map((b, i) => (
            b.kind === 'h' ? <h2 key={i} className="legal-text__h">{b.text}</h2> : <p key={i}>{b.text}</p>
          ))}
        </div>
        {!atBottom && <p className="w-small">↓ {t('Scroll to the bottom to enable signature')}</p>}

        <div className="w-signature">
          {t('I,')} <strong>{account.fullName}</strong>, <strong>{account.licenceNumber}</strong>,{' '}
          {t('accept the Professional Terms.')}
        </div>

        <label className={`w-check${atBottom ? '' : ' is-disabled'}`}>
          <input type="checkbox" disabled={!atBottom} checked={checked} onChange={() => setChecked((v) => !v)} />
          {t('I have read and accept the Professional Terms')}
        </label>

        {signError && <p className="w-error" role="alert">{signError}</p>}
        <button className="w-btn w-btn--primary w-btn--block" disabled={!checked || busy} onClick={() => void sign()}>
          {busy ? t('Please wait…') : t('Sign and continue')}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ TH-ON-4 --- */

function SandboxIntro({ onFinish }: { onFinish: OnboardingProps['onFinish'] }) {
  const { t } = useI18n()
  return (
    <div className="w-auth">
      <div className="w-auth__card w-auth__card--center">
        <div className="w-hourglass" aria-hidden="true">🎛️</div>
        <h1 className="w-h1">{t('Your practice environment is ready')}</h1>
        <p className="w-lead">
          {t('The Sandbox lets you explore every feature of the workspace with a virtual patient. No real data, no consequences — just practice.')}
        </p>
        <ul className="w-bullets">
          <li>{t('Try the video call interface and three-tab layout')}</li>
          <li>{t('Try choosing content and playing it, with a virtual patient')}</li>
          <li>{t('Practice note-taking and report signing')}</li>
          <li>{t('Always available from your sidebar')}</li>
        </ul>
        <button className="w-btn w-btn--primary w-btn--block" onClick={() => onFinish(true)}>{t('Enter Sandbox')}</button>
        <button className="w-btn w-btn--ghost w-btn--block" onClick={() => onFinish(false)}>{t('Go to my workspace')}</button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------------- */

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <label className="w-field">
      <span className="w-field__label">
        {label}
        {hint && <em> · {hint}</em>}
      </span>
      {children}
      {error && <span className="w-error">{error}</span>}
    </label>
  )
}
