/* ============================================================================
   Good Loop — companies (admin console)

   Creating a company creates the way INTO it. The row used to be minted with
   an id like `c-mf3x9k2`, and that id is the column an employee's profile
   points at — so the company code a person was asked for at registration was
   a timestamp in base 36 that nothing in the app could resolve or an HR admin
   could read down a phone line.

   The id is the CODE now, minted in the one canonical shape
   (`data/convention.ts`). One string does all three jobs: it identifies the
   company row, it is what HR registers with to open the company panel, and it
   is what an employee types to be linked to their employer.

   WHEN IT FAILS, IT SAYS SO. The two writes used to be awaited bare: a
   database that refused the row — row-level security on an account that is
   neither admin nor sales, a column a migration never added — threw into an
   unhandled rejection, `busy` stayed true, and the Crea button was dead for
   the rest of the session without a word on screen. The audit entry was
   awaited the same way, so a company that HAD been created could still end in
   silence. The company is the act; the audit line and the plan are records of
   it, and neither may take it down.
   ============================================================================ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { st } from '../sales/i18n'
import { ConsoleModal } from './ConsoleModal'
import { explainWriteError } from './writeError'
import { useAuth } from '../auth/auth'
import { useI18n } from '../i18n'
import { SUPPORTED_COUNTRIES } from '../legal/market'
import { useDataProvider } from '../data/provider'
import { useCompanies } from './hooks'
import { fmtDate } from '../b2b/data'
import { generateCompanyCode, looksLikeCompanyCode, normalizeCode } from '../data/convention'
import { inviteUrl } from '../auth/invite'
import { canonicalAppUrl, publicAppUrl } from '../app/environment'
import type { Company } from './types'
import type { AddonPlan } from '../gamification/company'

export function Companies({ actor }: { actor: string }) {
  const dp = useDataProvider()
  const { role } = useAuth()
  /* The country names are offered in the console's own language. */
  const { locale } = useI18n()

  /* ---- WHO MAY ISSUE A THERAPIST ACTIVATION CODE -----------------------

     Two roles, and the database is where that is written:
     `therapist_activation_codes` carries exactly two policies (setup.sql
     §1) — `codes_hr`, which is HR for THEIR OWN company, and
     `codes_admin`, which is a Good Loop admin for any. There is no
     `is_sales()` policy on that table and 16-sales-role.sql does not grant
     one: a commercial account may read and sell the company, and has no
     business putting a clinician on its care list.

     This button was written for the ADMIN console, "for the support call
     where they cannot". Then the console split and this whole screen moved
     to the commercial one (`src/sales/SalesApp.tsx`) — the screen moved
     correctly, the button travelled with it, and nothing noticed it had
     landed in the one console whose role the database refuses. So a
     salesperson pressed it and got a row-level-security error in English,
     which is the reported bug. In a demo it APPEARED to work, because the
     mock provider has no roles to refuse with.

     The gate is the role and not a prop, because the role is what the
     database checks: whoever renders this screen, the button is there when
     the account may use it and absent when it may not. */
  const mayIssueTherapistCode = role === 'admin'

  const [codeFor, setCodeFor] = useState<string | null>(null)
  const [issued, setIssued] = useState<string | null>(null)
  async function issueTherapistCode(companyId: string) {
    setCodeFor(companyId); setIssued(null)
    try {
      const made = await dp.createCompanyTherapistCode(companyId, actor)
      setIssued(made.code)
      await dp.logAudit({ actor, action: 'therapist_code.issued', target: companyId, detail: made.code }).catch(() => undefined)
    } catch (e) {
      /* Through the same explainer the rest of this screen uses: a refusal
         that names the missing permission beats a Postgres sentence. */
      window.alert(st('Impossibile generare il codice: {err}', { err: explainWriteError(e) }))
      setCodeFor(null)
    }
  }
  const { data, loading, refetch } = useCompanies()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [seats, setSeats] = useState('100')
  /* WHERE THE CONTRACT IS. Asked here, by the team that sells it, because
     the market decides the crisis numbers, the withdrawal period, the
     governing annex of the Terms and the supervisory authority — none of
     which can be inherited from the country one employee lives in. No
     default: a pre-filled jurisdiction is how the wrong one gets saved. */
  const [country, setCountry] = useState('')
  const [contact, setContact] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<Company | null>(null)
  const [copied, setCopied] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  /* ---- the plan, at the moment the company is created --------------------

     The multiplier is not a property of the company row: it comes from the
     add-on plan the company is subscribed to, and that lived on a second
     screen. So selling a Premium contract was "create the company here, then
     go to Piani e aziende and find it in the list" — two screens, and a
     company sitting on 1× in between because somebody was interrupted.

     The plan is chosen here, applied in the same action, and still editable
     on the plans screen afterwards. Nothing about the model changed; what
     changed is that the sale is one form. */
  const [plans, setPlans] = useState<AddonPlan[]>([])
  const [planId, setPlanId] = useState<string>('')
  const loadPlans = useCallback(() => {
    void dp.adminListPlans().then((rows) => setPlans(rows.filter((p) => p.active))).catch(() => setPlans([]))
  }, [dp])
  useEffect(loadPlans, [loadPlans])
  const chosenPlan = plans.find((p) => p.id === planId) ?? null

  /* Minted from the name as it is typed, and editable: the admin is the
     person who should decide what a customer's code reads like.

     ROTATED past what is taken. The mint is deterministic on the first word of
     the name, so two customers called "Teste ..." are handed the same code and
     the second one met a disabled button under a line of small print.
     `rotation` exists for exactly this; the suggestion now walks it until the
     code is free, and only falls back to the plain mint if everything is. */
  const suggested = useMemo(() => {
    const n = name.trim()
    if (!n) return ''
    const taken = new Set((data ?? []).map((c) => c.id))
    const year = new Date().getFullYear()
    for (let rotation = 0; rotation < 40; rotation++) {
      const minted = generateCompanyCode(n, year, rotation)
      if (!taken.has(minted)) return minted
    }
    return generateCompanyCode(n, year)
  }, [name, data])
  const finalCode = normalizeCode(code || suggested)
  const codeTaken = (data ?? []).some((c) => c.id === finalCode)
  const codeBad = !!finalCode && !looksLikeCompanyCode(finalCode)

  async function create() {
    const n = name.trim()
    if (!n || !finalCode || codeTaken || codeBad || !country) return
    const company: Company = {
      // the id IS the code: one string identifies the company, opens the
      // company panel for its HR admin, and links an employee's account
      id: finalCode,
      name: n,
      contactEmail: contact.trim() || null,
      country,
      seats: Math.max(1, parseInt(seats, 10) || 0),
      activeUsers: 0,
      status: 'active',
      createdAt: Date.now(),
    }
    setBusy(true)
    setSaveError(null)
    try {
      await dp.saveCompany(company)
    } catch (e) {
      /* The row is the whole act. It did not happen: say why, keep the form
         as it was typed, and let the button work again. */
      setSaveError(explainWriteError(e))
      setBusy(false)
      return
    }
    /* A record OF the creation, never a condition for it. */
    await dp.logAudit({ actor, action: 'company.created', target: company.name, detail: `${company.id} · ${company.seats} postazioni` })
      .catch(() => undefined)
    /* The plan second, and never fatally: the company exists either way, and
       a subscription that did not take is fixable on the plans screen. A
       company that was not created because its plan failed is not. */
    if (planId) {
      try {
        await dp.adminSetCompanyPlan(company.id, planId)
        await dp.logAudit({ actor, action: 'addon.plan_set', target: company.id, detail: planId })
      } catch (e) {
        window.alert(st('Azienda creata, ma il piano non è stato applicato: {err}', { err: (e as Error).message })
          + String.fromCharCode(10) + st('Assegnalo da “Piani e moltiplicatori”.'))
      }
    }
    setBusy(false)
    setName(''); setSeats('100'); setCode(''); setPlanId(''); setContact(''); setCountry(''); setAdding(false); setSaveError(null)
    setMade(company)
    refetch()
  }

  function copy(value: string) {
    navigator.clipboard?.writeText(value).then(
      () => { setCopied(true); window.setTimeout(() => setCopied(false), 1600) },
      () => { /* clipboard blocked — the code is selectable on screen */ },
    )
  }

  async function toggleStatus(c: Company) {
    const next: Company = { ...c, status: c.status === 'active' ? 'paused' : 'active' }
    try {
      await dp.saveCompany(next)
    } catch (e) {
      window.alert(explainWriteError(e))
      return
    }
    await dp.logAudit({ actor, action: next.status === 'paused' ? 'company.paused' : 'company.resumed', target: c.name })
      .catch(() => undefined)
    refetch()
  }

  const companies = data ?? []

  return (
    <div className="adm-page">
      <header className="adm-page__head adm-page__head--row">
        <div>
          <h1 className="b2b-h1">{st('Aziende')}</h1>
          <p className="b2b-sub">{st('Le aziende su cui la piattaforma è attivata. {n} in totale.', { n: companies.length })}</p>
        </div>
        <button className="b2b-btn b2b-btn--primary" onClick={() => setAdding(true)}>{st('+ Nuova azienda')}</button>
      </header>

      {adding && (
        <ConsoleModal
          title={st('+ Nuova azienda')}
          note={st('Il codice è l’accesso. Creare l’azienda non crea nessun login: l’HR si registra da sé, dalla pagina di accesso, scegliendo «Per la mia azienda» e inserendo questo codice; i dipendenti lo inseriscono alla registrazione.')}
          onClose={() => { setAdding(false); setSaveError(null) }}
        >
          <div className="adm-form">
            <label className="adm-form__field">
              <span className="b2b-label">{st('Nome azienda')} *</span>
              <input className="b2b-input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </label>
            <label className="adm-form__field">
              <span className="b2b-label">{st('Codice azienda')} *</span>
              <input
                className="b2b-input adm-mono"
                placeholder={suggested || 'NOME-2026-XX'}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <span className="adm-form__hint">
                {st('Suggerito dal nome, e modificabile. È quello che l’HR e i dipendenti digitano.')}
                {finalCode && !codeTaken && !codeBad && <> {st('Sarà {code}.', { code: finalCode })}</>}
                {codeTaken && <span className="pe-err"> {st('{code} è già di un’altra azienda.', { code: finalCode })}</span>}
                {codeBad && <span className="pe-err"> {st('Forma non valida: serve NOME-ANNO-XX.')}</span>}
              </span>
            </label>
            <label className="adm-form__field">
              <span className="b2b-label">{st('E-mail del referente')}</span>
              <input
                className="b2b-input"
                type="email"
                inputMode="email"
                placeholder="rh@azienda.com.br"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
              <span className="adm-form__hint">{st('A chi mandare il codice. Non crea un login: lo apre la persona stessa, dalla pagina di accesso.')}</span>
            </label>
            <label className="adm-form__field">
              <span className="b2b-label">{st('Paese del contratto')} *</span>
              <select className="b2b-input" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">{st('Scegli il paese')}</option>
                {SUPPORTED_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label[locale]}</option>)}
              </select>
              <span className="adm-form__hint">
                {st('Decide i numeri di emergenza, il recesso, l’allegato dei Termini e l’autorità di controllo. L’azienda lo vede nel suo pannello e non può cambiarlo.')}
              </span>
            </label>
            <label className="adm-form__field">
              <span className="b2b-label">{st('Quante persone può registrare')} *</span>
              <input className="b2b-input" type="number" min={1} value={seats} onChange={(e) => setSeats(e.target.value)} />
              <span className="adm-form__hint">{st('Il numero di dipendenti coperti dal contratto.')}</span>
            </label>
            <label className="adm-form__field">
              <span className="b2b-label">{st('Piano add-on')}</span>
              <select className="b2b-input" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                <option value="">{st('Nessun piano · 1×')}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {p.multiplier}×</option>
                ))}
              </select>
              <span className="adm-form__hint">
                {chosenPlan
                  ? st('Con {plan} i LOOPS dell’ascolto valgono {mult}× per chi è di questa azienda, finché l’abbonamento è attivo. Vale per le sessioni che finiscono da adesso: niente viene ricalcolato all’indietro.', { plan: chosenPlan.name, mult: chosenPlan.multiplier })
                  : st('Senza piano i LOOPS valgono 1×. Si può assegnare anche dopo, in «Piani e moltiplicatori».')}
              </span>
            </label>
          </div>
          {saveError && <p className="adm-form__error">{saveError}</p>}
          <div className="adm-form__acts">
            <button className="b2b-btn b2b-btn--ghost" onClick={() => { setAdding(false); setSaveError(null) }}>{st('Annulla')}</button>
            <button
              className="b2b-btn b2b-btn--primary"
              disabled={busy || !name.trim() || !finalCode || codeTaken || codeBad || !country}
              onClick={create}
            >
              {st('Crea')}
            </button>
          </div>
        </ConsoleModal>
      )}

      {made && (
        <div className="adm-made">
          <div>
            {st('{name} creata. Codice azienda:', { name: made.name })}{' '}
            <span className="adm-code">{made.id}</span>
            {made.contactEmail && (
              <div className="adm-muted">{st('Mandalo a {email} — con questo codice apre il pannello aziendale dalla pagina di accesso.', { email: made.contactEmail })}</div>
            )}
            {/* The invitation is about to leave the platform, so say which
                address it carries when nobody has declared one. */}
            {!canonicalAppUrl() && (
              <div className="adm-muted">{st('Attenzione: il link dell’invito porterà a {url}, l’indirizzo su cui è aperta questa console. Non è un indirizzo pubblico: impostate VITE_PUBLIC_APP_URL sul deployment.', { url: publicAppUrl() })}</div>
            )}
          </div>
          <div className="adm-made__acts">
            {/* What the commercial person does next is send this to somebody,
                so the thing to copy is the message and not just the code. */}
            <button
              className="b2b-btn b2b-btn--primary"
              /* THE LINK OPENS THE FORM, not the home page. It used to be
                 the bare site address followed by three instructions —
                 find the sign-up, choose the right kind of account, type a
                 code you read in this e-mail. The link now carries the
                 code and the contact's address and the form opens with
                 both in place (`auth/invite.ts`); it still grants nothing,
                 so the three instructions are kept as the fallback for
                 anybody whose mail client strips the link. */
              onClick={() => copy(st('Il codice della vostra azienda su goodloop è {code}.\n\n{url}\n\nAprite il link — il modulo si apre già compilato — e scegliete una password.\n\nSe il link non si apre, andate all’indirizzo qui sotto, scegliete «Crea un account» → «Per la mia azienda» e inserite il codice a mano; i dipendenti lo inseriscono alla registrazione.\n\n{plain}', { code: made.id, url: inviteUrl({ code: made.id, email: made.contactEmail, kind: 'company' }), plain: publicAppUrl() }))}
            >
              {copied ? st('Copiato') : st('Copia l’invito')}
            </button>
            <button className="b2b-btn b2b-btn--ghost" onClick={() => copy(made.id)}>{copied ? st('Copiato') : st('Copia il codice')}</button>
            <button className="b2b-btn b2b-btn--ghost" onClick={() => setMade(null)}>{st('Chiudi')}</button>
          </div>
        </div>
      )}

      {loading && <p className="b2b-sub">{st('Caricamento…')}</p>}

      {!loading && (
        <div className="adm-table adm-table--companies">
          <div className="adm-tr adm-tr--head">
            <div>{st('Azienda')}</div><div>{st('Codice / accesso')}</div><div>{st('Postazioni usate')}</div><div>{st('Creata')}</div><div>{st('Stato')}</div><div className="adm-tr__right">{st('Azione')}</div>
          </div>
          {companies.map((c) => {
            const pct = c.seats ? Math.min(100, Math.round((c.activeUsers / c.seats) * 100)) : 0
            return (
              <div className="adm-tr" key={c.id}>
                <div><b>{c.name}</b></div>
                <div>
                  <button className="adm-code adm-code--btn" title={st('Copia il codice')} onClick={() => copy(c.id)}>{c.id}</button>
                </div>
                <div>
                  <div className="adm-seats">{c.activeUsers} / {c.seats}</div>
                  <div className="adm-bar"><span style={{ width: `${pct}%` }} /></div>
                </div>
                <div>{fmtDate(c.createdAt)}</div>
                <div>{c.status === 'active' ? <span className="adm-pill adm-pill--ok">{st('Attiva')}</span> : <span className="adm-pill adm-pill--warn">{st('In pausa')}</span>}</div>
                <div className="adm-tr__right">
                  {/* An admin only — see `mayIssueTherapistCode`. The company
                      issues its own in its dashboard, which is the journey
                      this is the support-call shortcut for. */}
                  {mayIssueTherapistCode && (
                    <button className="b2b-btn b2b-btn--ghost" onClick={() => void issueTherapistCode(c.id)}>
                      {codeFor === c.id && issued ? issued : st('Codice terapeuta')}
                    </button>
                  )}
                  <button className="b2b-btn b2b-btn--ghost" onClick={() => toggleStatus(c)}>{c.status === 'active' ? st('Sospendi') : st('Riattiva')}</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
