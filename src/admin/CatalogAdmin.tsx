import { useI18n } from '../i18n'
import { useEffect, useMemo, useState } from 'react'
import { useDataProvider } from '../data/provider'
import { useProtocolsFull } from './hooks'
import { FAMILY_LABEL } from '../compose/types'
import { useRef } from 'react'
import { PlainImport } from './PlainImport'
import { DatasheetImport } from './DatasheetImport'
import { SpecImport } from './SpecImport'
import { parsePlainTimeline, probePlainTimeline, type PlainTimeline } from './plainTimeline'
import { accessChoice, audienceOf, audioLangSummary, audioLangs, durationState, hasAnyAudio, mergedPlain, plainDurations, studioFor, type CatalogProtocol } from '../data/catalog'
import { emptyGate, tierChoice, tierLabel } from '../legal/claims'
import { applyDraft, draftFrom, EMPTY_DRAFT, LibraryEditor, type LibraryDraft } from './LibraryEditor'
import { ProtocolCardEditor, applyCardDraft, cardDraftError, cleanI18n, type ProtocolCardDraft } from './ProtocolCard'
import { defaultImportMode, describeImportPlan, entryForPublish, familyFromCode, planPlainImport } from './publishPlain'
import { LANG_SHORT } from '../tts/voiceLang'
import { deleteProtocolVerified, saveProtocolVerified } from './publish'
import { takeReturnToProtocol } from './workscreenReturn'
import { LIBRARY_CATEGORIES } from '../data/library'
import { DURATION_TAG_IDS, durationTagLabel, filterByTags, tagLabel, tagsInUse, tagsOf } from '../data/tags'
import { CATALOG_DURATIONS } from '../data/catalog'
import type { Duration } from '../types/domain'

function tenantsLabel(p: CatalogProtocol): string {
  return p.tenants === 'all' ? 'Tutte le aziende' : `${p.tenants.length} aziend${p.tenants.length === 1 ? 'a' : 'e'}`
}

/**
 * A protocol that exists only because a Studio session was saved onto it, or
 * because "Crea nuovo" gave it a name.
 *
 * Nothing about it is publishable yet: no timeline, no rendered audio, nothing
 * a person could be given. It sits in the catalog as a DRAFT so it can be
 * found and worked on again, and it stays inactive until a duration is
 * published from its workscreen.
 */
function isDraft(p: CatalogProtocol): boolean {
  if (p.enabled) return false
  // a file in ANY language is material — Italian audio is not a draft
  return !hasAnyAudio(p) && !mergedPlain(p) && !p.datasheet && !p.spec
}

/** What material the catalog holds for a protocol, in one short phrase. */
function materialLabel(p: CatalogProtocol): string {
  const bits: string[] = []
  const durs = plainDurations(p)
  if (durs.length) bits.push(`PLAIN ${durs.map((d) => `${d}m`).join('+')}`)
  else if (p.plain) bits.push('PLAIN (legacy)')
  if (p.datasheet) bits.push('Scheda dati')
  if (p.spec) bits.push('Documento')
  const studio = CATALOG_DURATIONS.filter((d) => studioFor(p, d))
  if (studio.length) bits.push(`Studio ${studio.map((d) => `${d}m`).join('+')}`)
  return bits.length ? bits.join(' · ') : 'nessun workbook'
}

const EMPTY_CARD: ProtocolCardDraft = { code: '', title: '', publicTitle: '', publicSubtitle: '', publicBlurb: '', i18n: {}, tags: [], coverUrl: '', tier: 'green', access: 'free', claimsGate: emptyGate() }

/** A GL code, the way the workbooks write it: "GL-ANX 1.1". */
const CODE_SHAPE = /^GL-[A-Z]{2,8}\s+\d+\.\d+$/

export function newProtocolError(draft: ProtocolCardDraft, taken: string[]): string | null {
  const code = draft.code.trim().toUpperCase()
  if (!code) return 'Serve un codice, per esempio "GL-ANX 1.1".'
  if (!CODE_SHAPE.test(code)) return `"${draft.code}" non è un codice valido — la forma è "GL-ANX 1.1".`
  if (taken.includes(code)) return `${code} esiste già nel catalogo.`
  return cardDraftError(draft)
}

/**
 * The catalog entry "Crea nuovo" writes.
 *
 * Empty on purpose: no versions, no workbook, no audio. It exists so the
 * protocol has a name and a home before any material arrives, and it is a
 * draft for the same reason a Studio save is — nothing has been published, so
 * there is nothing to give anyone yet.
 */
export function newProtocolEntry(draft: ProtocolCardDraft, now = Date.now()): CatalogProtocol {
  const code = draft.code.trim().toUpperCase()
  return {
    code,
    family: familyFromCode(code),
    /* One name: what the person reads is also the catalogue row's title.
       See admin/ProtocolCard.tsx. */
    title: draft.publicTitle.trim() || draft.title.trim(),
    blurb: '',
    phases: [],
    versions: [],
    enabled: false,
    source: 'imported',
    tenants: 'all',
    audioReady: false,
    audience: 'clinical',
    publicTitle: draft.publicTitle.trim() || undefined,
    /* `?.` like the cover below it: "Crea nuovo" is also called with a
       hand-built draft (the suites do), and a field added after those
       callers were written must not make the call throw. */
    publicSubtitle: draft.publicSubtitle?.trim() || undefined,
    publicBlurb: draft.publicBlurb.trim() || undefined,
    /* The names written in the other languages and the cover chosen in the
       same dialog. They used to be dropped here, so a protocol created with a
       Portuguese name came into the catalog without one. */
    i18n: cleanI18n(draft.i18n ?? {}),
    coverUrl: draft.coverUrl?.trim() || undefined,
    tags: draft.tags,

    tier: tierChoice(draft.tier),
    access: accessChoice(draft.access),
    claimsGate: draft.claimsGate,
    updatedAt: now,
  }
}

/** GL codes are compared as the README writes them, modulo spacing and case
    ("gl-anx  1.1" is GL-ANX 1.1). */
function normalizeCode(code: string | null | undefined): string {
  return (code ?? '').trim().toUpperCase().replace(/\s+/g, ' ')
}

/** An import waiting for confirmation: what it changes, and what it writes. */
interface ImportReview {
  fileName: string
  selected: Duration | null
  lines: string[]
  /** Identical to what is stored — confirming would write nothing new. */
  nothing: boolean
  /** "Solo i testi" is leaving changes in the file. The panel offers the
      other mode instead of the word "identico". */
  dropped: boolean
  /** …and the quiet version: the file differs only in a comment. Not a
      reason to offer another mode, and not a file to call identical. */
  annotated: boolean
  /** The workbook, stamped with the protocol's code — merged at confirm time
      onto the row as it is THEN. */
  timeline: PlainTimeline
  /** Which import the summary describes. The admin can switch and the
      summary is recomputed — the two answers are genuinely different, and
      reading one while confirming the other is how work gets lost. */
  mode: 'import' | 'text'
}

function emptyTimeline(p: CatalogProtocol): PlainTimeline {
  return { code: p.code, title: p.title, versions: [], affirmations: [], issues: [] }
}

export function CatalogAdmin({ actor }: { actor: string }) {
  const dp = useDataProvider()
  /* the console is pinned to Italian: family names are shown in Italian */
  const { t: tr } = useI18n()
  /* THE CONSOLE'S LIST, with the timelines in it: this screen opens the
     workscreen, shows what each protocol has been authored for, and saves
     rows back. The app's own list is lighter and cannot be saved
     (data/provider.tsx). */
  const { data, loading, refetch } = useProtocolsFull()
  const [opened, setOpened] = useState<CatalogProtocol | null>(null)
  /* which TIME SIGNATURE the workscreen should land on (a duration pill was
     clicked); null = its first version */
  const [openAt, setOpenAt] = useState<Duration | null>(null)
  /* Coming back from the Studio lands on the PROTOCOL, not on the list. The
     Studio leaves a note saying which one and which time signature; this reads
     it once, as soon as the catalog has the rows to find it in. */
  const [returning, setReturning] = useState(() => takeReturnToProtocol())
  useEffect(() => {
    if (!returning || !data) return
    const found = data.find((p) => p.code === returning.code)
    setReturning(null)
    if (!found) return
    setOpenAt(returning.duration ?? null)
    setOpened(found)
  }, [returning, data])

  /** The "Crea nuovo" dialog: the Scheda, filled in before anything exists. */
  const [creating, setCreating] = useState<ProtocolCardDraft | null>(null)
  const [savingNew, setSavingNew] = useState(false)
  /** The time signature the open file dialog is importing for. */
  const [importFor, setImportFor] = useState<Duration | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  /** An Excel read and compared, waiting for the admin's yes (see onImportFile). */
  const [review, setReview] = useState<ImportReview | null>(null)
  const [reviewBusy, setReviewBusy] = useState(false)
  /* A review belongs to the protocol it was read for: leaving that protocol
     drops it, so it can never be confirmed onto another one. */
  const openedCode = opened?.code
  useEffect(() => { setReview(null) }, [openedCode])
  const [busyCode, setBusyCode] = useState<string | null>(null)
  /* Clinical material and library audio are two different products with two
     different naming rules — the console keeps them on separate tabs so they
     can never be edited as if they were the same thing. */
  const [shelf, setShelf] = useState<'clinical' | 'library'>('clinical')
  const [draft, setDraft] = useState<LibraryDraft | null>(null)
  const [savingDraft, setSavingDraft] = useState(false)
  /* the public card (non-therapeutic name + tags) of a clinical protocol */
  const [card, setCard] = useState<ProtocolCardDraft | null>(null)
  const [savingCard, setSavingCard] = useState(false)
  /* tag filter — real tags and the three time signatures in one row of chips */
  const [picked, setPicked] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  const all = data ?? []
  /* The workscreen opens ONE timeline carrying every published time signature,
     so its chips are 6 · 12 · 24 and each one is that duration's own material.
     Memoized: PlainImport takes the timeline as a prop. */
  const openedPlain = useMemo(() => (opened ? mergedPlain(opened) : undefined), [opened])
  const filterChips = useMemo(() => tagsInUse(all.filter((p) => audienceOf(p) === shelf)), [data, shelf]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Import Excel straight from the list: file dialog → parse → workscreen.
     (The old multi-format import page is gone — PO decision.) */
  async function onImportFile(file: File | undefined) {
    if (!file) return
    setImportError(null)
    try {
      const bytes = await file.arrayBuffer()
      if (!(await probePlainTimeline(bytes))) {
        throw new Error(`"${file.name}" non è un file PLAIN Timeline (intestazioni clip_id / traccia / tipo / start_s / end_s non trovate).`)
      }
      const res = await parsePlainTimeline(bytes)
      if (res.error || !res.timeline) throw new Error(res.error ?? 'Impossibile leggere il file Excel.')

      /*
       * Importing from INSIDE a protocol files the workbook under that
       * protocol, for the time signature that was selected.
       *
       * It used to replace the whole screen with the imported workbook — which
       * carries its own code and title — so importing the 12-minute file while
       * looking at GL-ANX 1.1 showed a different protocol's identity, lost the
       * 6-minute version from view, and reported a conflict. The screen knows
       * which protocol and which duration; the spreadsheet does not need to.
       */
      if (opened) {
        /*
         * The file has to belong to the protocol it is being dropped into.
         *
         * It used to be merged in regardless — the screen kept its own code
         * and title, so a GL-ANX 2.1 workbook imported into GL-ANX 1.1 became
         * "GL-ANX 1.1" carrying someone else's timeline, and the protocol it
         * really described appeared nowhere. Whatever the sheet is for, the
         * answer is not to file it here silently.
         */
        const fileCode = normalizeCode(res.timeline.code)
        if (fileCode && fileCode !== normalizeCode(opened.code)) {
          throw new Error(
            `Questo Excel è di ${res.timeline.code} — stai lavorando su ${opened.code}. ` +
            `Importa il file Excel corretto (quello con il codice ${opened.code} nel foglio README).`,
          )
        }
        /* The timeline is stamped with the protocol it was imported INTO. A
           README with no readable code was accepted (nothing to contradict),
           and the stored timeline then carried no code: the workscreen could
           not find its own protocol, printed its internal label "catalog ·
           GL-…" as the name, and hid everything that needs the protocol —
           the Scheda, the publish state and the way to remove the Excel. */
        /* Compare first, write on confirm. An import used to be written the
           moment the file was read, and what it replaced was only discovered
           afterwards — the Portuguese text an old Italian-only file wiped, the
           6-minute version a file imported under the 12m chip overwrote. Now
           the admin reads what changes (added languages, changed lines, clips
           added or removed, timing) and says yes; nothing is saved before. */
        const selected = importFor ?? openAt ?? null
        const timeline = { ...res.timeline, code: opened.code }
        /* Compared against the row as the CATALOG holds it now, not as this
           screen loaded it: a Publish or a Studio save since then is part of
           what must survive. */
        const fresh = await freshRow(opened)
        /* Text-only when the duration being imported already has something
           to put words ON; the whole file when it does not. Asked about the
           DURATION, never the protocol — see defaultImportMode. */
        const mode = defaultImportMode(timeline, fresh, selected)
        const plan = planPlainImport({ timeline, existing: fresh, selected, mode })
        setReview({
          fileName: file.name,
          selected,
          lines: describeImportPlan(plan, selected),
          nothing: plan.nothing,
          dropped: plan.dropped.length > 0,
          annotated: plan.annotated.length > 0,
          timeline,
          mode,
        })
        return
      }

      /* Unreachable by design: the only Importa Excel button lives on the
         workscreen, so an import always has a protocol to belong to. If one
         ever arrives without one, it is refused — opening a workbook in a
         screen of its own is how a second, detached protocol used to appear
         beside the one being worked on. */
      throw new Error('Apri prima il protocollo a cui appartiene questo Excel, poi usa Importa Excel dalla sua schermata.')
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      setImportFor(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  /**
   * The protocol as the catalog holds it right now.
   *
   * One row by code, not the whole catalogue: the whole-table read is what
   * crossed the statement timeout. And it THROWS rather than falling back to
   * the copy in the list — the caller is about to merge an import onto this
   * and save it, so a stale row would write months of Studio work back to
   * whatever it was when the page loaded.
   */
  async function freshRow(p: CatalogProtocol): Promise<CatalogProtocol> {
    const row = await dp.findProtocol(p.code)
    if (!row) throw new Error(`${p.code} non è più nel catalogo: ricarica la pagina prima di importare.`)
    return row
  }

  /** The admin switched between "everything" and "only the words": the
      summary is recomputed so what they read is what they will get. */
  async function setImportMode(mode: 'import' | 'text') {
    if (!review || !opened) return
    setReviewBusy(true)
    try {
      const fresh = await freshRow(opened)
      const plan = planPlainImport({ timeline: review.timeline, existing: fresh, selected: review.selected, mode })
      setReview({ ...review, mode, lines: describeImportPlan(plan, review.selected), nothing: plan.nothing, dropped: plan.dropped.length > 0, annotated: plan.annotated.length > 0 })
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      setReviewBusy(false)
    }
  }

  /** The admin said yes to the compare summary: write what was shown. */
  async function confirmImport() {
    if (!review) return
    setReviewBusy(true)
    setImportError(null)
    try {
      if (!opened) throw new Error('Nessun protocollo aperto.')
      /* Re-read the row once more and merge onto THAT: whatever was attached
         while the summary was on screen (an audio, a session) is carried. */
      const fresh = await freshRow(opened)
      const entry = entryForPublish({ timeline: review.timeline, existing: fresh, selected: review.selected, keepDraft: true, intoExisting: true, mode: review.mode })
      const stored = await saveProtocolVerified(dp, entry)
      await dp.logAudit({
        actor, action: 'protocol.plain.imported', target: stored.code,
        detail: `${review.fileName} · ${review.selected ?? '?'}m`,
      }).catch(() => undefined)
      setReview(null)
      setOpenAt(review.selected)
      setOpened(stored)
      refetch()
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      setReviewBusy(false)
    }
  }

  /** Create the protocol and go straight to its workscreen — that is where
      the Excel is imported and everything else happens. */
  async function createProtocol() {
    if (!creating) return
    const err = newProtocolError(creating, all.map((p) => p.code))
    if (err) { setImportError(err); return }
    setSavingNew(true)
    setImportError(null)
    try {
      const entry = newProtocolEntry(creating)
      const stored = await saveProtocolVerified(dp, entry)
      await dp.logAudit({ actor, action: 'protocol.created', target: entry.code, detail: entry.title }).catch(() => undefined)
      setCreating(null)
      refetch()
      setOpenAt(null)
      setOpened(stored)
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      setSavingNew(false)
    }
  }

  async function toggle(p: CatalogProtocol) {
    /* Enabling is publishing, and nothing stands between the console and it.
       The lexicon pass, the four-question sign-off and the tier rule used to
       (M1-14, ADM-01..03); they refused ordinary words and there was no way
       past them. See legal/claims.ts. */
    setImportError(null)
    setBusyCode(p.code)
    await dp.setProtocolEnabled(p.code, !p.enabled)
    await dp.logAudit({ actor, action: p.enabled ? 'protocol.disabled' : 'protocol.enabled', target: p.code })
    setBusyCode(null)
    refetch()
  }

  async function remove(p: CatalogProtocol) {
    const ok = window.confirm(`Eliminare ${p.code} — "${p.title}" dal catalogo?\n\nIl contenuto viene rimosso per tutte le aziende, con tutti i suoi Excel e le sessioni dello Studio. I file audio già renderizzati restano nello storage.`)
    if (!ok) return
    setBusyCode(p.code)
    setImportError(null)
    try {
      await deleteProtocolVerified(dp, p.code)
      await dp.logAudit({ actor, action: 'protocol.deleted', target: p.code }).catch(() => { /* non-blocking */ })
    } catch (e) {
      /* It used to be `finally` only: a refused delete left the row in place
         and said nothing, which reads as "there is no way to delete it". */
      setImportError(`Eliminazione di ${p.code} non riuscita: ${(e as Error).message}`)
    } finally {
      setBusyCode(null)
      refetch()
    }
  }

  /* A protocol reopens the workscreen for the material it ACTUALLY carries.
     The catalog only ever knew how to reopen a PLAIN timeline, so a protocol
     imported from a datasheet (Scheda Dati) or a spec document had no way back
     in at all: it rendered, its audio attached, it played correctly in the app
     — and the row said no Excel had been uploaded, because no PLAIN workbook
     ever had been. Nothing was wrong with the protocol; the catalog was asking
     the wrong question about it. */
  if (opened?.datasheet && !openedPlain) {
    return (
      <DatasheetImport
        datasheet={opened.datasheet}
        fileName={`catalog · ${opened.code}`}
        actor={actor}
        onCancel={() => { setOpened(null); setOpenAt(null); refetch() }}
        onDone={() => { setOpened(null); setOpenAt(null); refetch() }}
      />
    )
  }

  if (opened?.spec && !openedPlain) {
    return (
      <SpecImport
        spec={opened.spec}
        fileName={`catalog · ${opened.code}`}
        actor={actor}
        onCancel={() => { setOpened(null); setOpenAt(null); refetch() }}
        onDone={() => { setOpened(null); setOpenAt(null); refetch() }}
      />
    )
  }

  /* Nothing stored at all: the PLAIN workscreen opens empty rather than the row
     doing nothing. That screen is where Importa Excel lives, so diverting
     someone elsewhere left the import button unreachable for exactly the
     protocols that needed it. */
  if (opened) {
    return (
      <PlainImport
        /* A new import remounts this screen. Everything it holds locally — the
           status line, the last error, the notes from the previous seed, which
           duration was picked — described the workbook that was there before,
           and a screen still showing the refusal of a file you have just
           replaced is how a fixed protocol keeps looking broken. */
        key={`${opened.code}:${opened.updatedAt}`}
        protocolCode={opened.code}
        timeline={openedPlain ?? emptyTimeline(opened)}
        initialDuration={openAt ?? undefined}
        notice={importError}
        onDismissNotice={() => setImportError(null)}
        importReview={review ? {
          fileName: review.fileName,
          lines: review.lines,
          nothing: review.nothing,
          dropped: review.dropped,
          annotated: review.annotated,
          busy: reviewBusy,
          mode: review.mode,
          onMode: (m) => void setImportMode(m),
          onConfirm: () => void confirmImport(),
          onCancel: () => setReview(null),
        } : null}
        fileName={`catalog · ${opened.code}`}
        actor={actor}
        onCancel={() => { setOpened(null); setOpenAt(null); refetch() }}
        onDone={() => { setOpened(null); setOpenAt(null); refetch() }}
        onChanged={(next) => { setOpened(next); refetch() }}
        onDeleted={() => { setOpened(null); setOpenAt(null); refetch() }}
        onImportExcel={(d) => { setImportFor(d); fileRef.current?.click() }}
        fileInput={<input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => void onImportFile(e.target.files?.[0])} />}
      />
    )
  }

  const protocols = filterByTags(all.filter((p) => audienceOf(p) === shelf), picked)

  async function saveCard() {
    if (!card) return
    const known = all.find((p) => p.code === card.code)
    if (!known) return
    setSavingCard(true)
    setImportError(null)
    try {
      /* Onto the row as it is NOW, not as the list read it when the page
         loaded. The card holds names, cover and tags; the row also holds the
         Studio sessions, and someone may have saved one in the Studio while
         this dialog was open. Writing the stale copy back would undo it. */
      const existing = (await dp.findProtocol(card.code)) ?? known
      const entry = applyCardDraft(card, existing)
      await saveProtocolVerified(dp, entry)
      await dp.logAudit({ actor, action: 'protocol.card.updated', target: entry.code, detail: entry.publicTitle ?? '(nessun nome pubblico)' }).catch(() => undefined)
      setCard(null)
      refetch()
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      setSavingCard(false)
    }
  }

  async function saveDraft() {
    if (!draft) return
    setSavingDraft(true)
    setImportError(null)
    try {
      /* Same rule as the card: re-read before merging a dialog onto a row. */
      const existing = draft.code
        ? (await dp.findProtocol(draft.code)) ?? all.find((p) => p.code === draft.code)
        : undefined
      const entry = applyDraft(draft, existing)
      await saveProtocolVerified(dp, entry)
      await dp.logAudit({ actor, action: existing ? 'library.updated' : 'library.created', target: entry.code }).catch(() => undefined)
      setDraft(null)
      refetch()
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      setSavingDraft(false)
    }
  }

  return (
    <div className="adm-page">
      <header className="adm-page__head adm-page__head--row">
        <div>
          <h1 className="b2b-h1">Catalogo</h1>
          <p className="b2b-sub">
            {shelf === 'clinical'
              ? `Materiale per professionisti: lo sceglie solo il professionista, la piattaforma non propone nulla. ${protocols.length} contenut${protocols.length === 1 ? 'o' : 'i'}.`
              : `Libreria a uso autonomo: audio che le persone sfogliano e scelgono da sole, nominati per il momento che servono. ${protocols.length} audio.`}
          </p>
          <div className="mt-seg" style={{ marginTop: 8 }}>
            <button className={shelf === 'clinical' ? 'is-on' : ''} onClick={() => { setShelf('clinical'); setDraft(null); setCard(null); setPicked([]) }}>Contenuti clinici</button>
            <button className={shelf === 'library' ? 'is-on' : ''} onClick={() => { setShelf('library'); setDraft(null); setCard(null); setPicked([]) }}>Libreria</button>
          </div>
        </div>
        {shelf === 'clinical' ? (
          /* Creating a protocol starts with naming it, not with a spreadsheet.
             Importa Excel moved onto the workscreen, where the time signature
             being imported is already chosen — importing from here meant the
             file had to tell us which protocol it belonged to, and a file that
             names the wrong one is a bad way to find that out. */
          <button className="b2b-btn b2b-btn--primary" onClick={() => setCreating(EMPTY_CARD)}>
            ＋ Crea nuovo
          </button>
        ) : (
          <button className="b2b-btn b2b-btn--primary" onClick={() => setDraft(EMPTY_DRAFT)}>
            ＋ Nuovo audio
          </button>
        )}
        <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => void onImportFile(e.target.files?.[0])} />
        {creating && (
          <div className="adm-scrim" onClick={() => setCreating(null)} role="dialog" aria-modal="true">
            <div className="adm-dialog" onClick={(e) => e.stopPropagation()}>
              <h2 className="b2b-h2">Nuovo protocollo</h2>
              <ProtocolCardEditor
                draft={creating}
                inline
                codeEditable
                busy={savingNew}
                onChange={setCreating}
                onSave={() => void createProtocol()}
              />
              {newProtocolError(creating, all.map((x) => x.code)) && (
                <p className="pe-err">{newProtocolError(creating, all.map((x) => x.code))}</p>
              )}
              <div className="adm-dialog__actions">
                <button className="b2b-btn" disabled={savingNew} onClick={() => setCreating(null)}>Annulla</button>
                <button
                  className="b2b-btn b2b-btn--primary"
                  disabled={savingNew || !!newProtocolError(creating, all.map((x) => x.code))}
                  onClick={() => void createProtocol()}
                >
                  {savingNew ? 'Creazione…' : 'Crea'}
                </button>
              </div>
            </div>
          </div>
        )}
        {importError && <span className="adm-plain__status adm-plain__status--err" style={{ marginLeft: 10 }}>{importError}</span>}
      </header>

      {/* Tag filter — the curated words actually in use, plus the three time
          signatures. Selecting several narrows (AND). */}
      {!loading && (filterChips.length > 0 || picked.length > 0) && (
        <div className="mt-seg mt-seg--wrap" style={{ marginBottom: 12 }}>
          {CATALOG_DURATIONS.map((d) => {
            const id = DURATION_TAG_IDS[d]
            const on = picked.includes(id)
            return (
              <button key={id} className={on ? 'is-on' : ''}
                onClick={() => setPicked(on ? picked.filter((x) => x !== id) : [...picked, id])}>
                {durationTagLabel(d)}
              </button>
            )
          })}
          {filterChips.map(({ id, count }) => {
            const on = picked.includes(id)
            return (
              <button key={id} className={on ? 'is-on' : ''}
                onClick={() => setPicked(on ? picked.filter((x) => x !== id) : [...picked, id])}>
                {tagLabel(id)} <span className="adm-tag">{count}</span>
              </button>
            )
          })}
          {picked.length > 0 && <button onClick={() => setPicked([])}>✕ Azzera</button>}
        </div>
      )}

      {draft && (
        <LibraryEditor
          draft={draft}
          busy={savingDraft}
          onChange={setDraft}
          onSave={() => void saveDraft()}
          onCancel={() => setDraft(null)}
        />
      )}

      {card && (
        <ProtocolCardEditor
          draft={card}
          busy={savingCard}
          onChange={setCard}
          onSave={() => void saveCard()}
          onCancel={() => setCard(null)}
        />
      )}

      {loading && <p className="b2b-sub">Caricamento del catalogo…</p>}

      {!loading && shelf === 'library' && protocols.length === 0 && !draft && (
        <p className="b2b-sub">Ancora nessun audio in libreria. «＋ Nuovo audio» crea la scheda; l’audio si produce nello Studio e si collega come per i protocolli.</p>
      )}

      {!loading && (
        <div className="adm-table adm-table--catalog">
          <div className="adm-tr adm-tr--head">
            <div>Codice</div><div>Titolo</div><div>{shelf === 'library' ? 'Scaffale' : 'Famiglia'}</div><div>Durate</div><div>Disponibilità</div><div>Tipo</div><div className="adm-tr__right">Stato</div>
          </div>
          {protocols.map((p) => {
            const openable = !!mergedPlain(p)
            /* A datasheet or a spec is material the workscreen can reopen just
               as well as a PLAIN timeline — it is a different workbook, not an
               absent one. */
            const reopenable = openable || !!p.datasheet || !!p.spec
            const tags = tagsOf(p)
            return (
            <div className="adm-tr adm-tr--click" key={p.code}
              onClick={() => {
                /* The library shelf keeps its own editor — those entries are
                   editorial, not clinical timelines. Everything else opens the
                   workscreen, with or without a timeline. */
                if (shelf === 'library') { setDraft(draftFrom(p)); return }
                setOpenAt(null)
                setOpened(p)
              }}
              title={reopenable
                ? 'Apri — revisione, Studio, render e collegamento (senza reimportare)'
                : 'Apri — nessun materiale ancora importato: da qui puoi caricare il file Excel o modificare la scheda.'}
            >
              <div className="adm-mono">{p.code}</div>
              <div>
                {p.title}
                {p.publicTitle && <div className="adm-muted">«{p.publicTitle}»</div>}
                {tags.length > 0 && (
                  <div className="adm-tag">{tags.map((id) => tagLabel(id)).join(' · ')}</div>
                )}
              </div>
              <div>
                {shelf === 'library'
                  ? (LIBRARY_CATEGORIES.find((c) => c.id === p.library?.category)?.label ?? '—')
                  : tr(FAMILY_LABEL[p.family])}
              </div>
              {/* One pill per TIME SIGNATURE, and ALWAYS all three. Grey = no
                  Excel imported for it, red = saved but not on the air, green =
                  a person can play it. Showing only the durations a protocol
                  happened to declare meant a new protocol showed none at all. */}
              <div className="adm-durs" onClick={(e) => e.stopPropagation()}>
                {CATALOG_DURATIONS.map((d) => {
                  const st = durationState(p, d)
                  /* WHICH languages are live, on the pill itself: a duration
                     published in Italian only is green, and still has a
                     Portuguese take missing. */
                  const langs = audioLangs(p, d)
                  return (
                    <button
                      key={d}
                      className={`adm-pill adm-pill--btn ${st === 'published' ? 'adm-pill--live' : st === 'saved' ? 'adm-pill--saved' : 'adm-pill--idle'}`}
                      title={
                        (st === 'published'
                          ? `${d} min — pubblicato, in ascolto`
                          : st === 'saved'
                            ? `${d} min — salvato, non ancora pubblicato · apri questa versione`
                            : `${d} min — nessun Excel importato · apri per caricarlo`)
                        + ` · audio: ${audioLangSummary(p, d)}`
                      }
                      onClick={() => { setOpenAt(d); setOpened(p) }}
                    >
                      {d}m{langs.length > 0 && <small className="adm-pill__langs"> {langs.map((l) => LANG_SHORT[l]).join('+')}</small>}
                    </button>
                  )
                })}
              </div>
              <div>{tenantsLabel(p)}</div>
              <div>
                {/* Clinico / Non clinico. A label on the row, nothing more:
                    it does not decide whether Stato will accept "Attivo". */}
                <span className={`adm-pill ${tierChoice(p.tier) === 'amber' ? 'adm-pill--warn' : 'adm-pill--ok'}`}>
                  {tierLabel(p.tier)}
                </span>{' '}
                {/* Free / Premium, so the division is visible down the list
                    while the catalogue is being filled. Free is the quiet
                    state and says nothing — a badge on every row is a badge
                    nobody reads. */}
                {accessChoice(p.access) === 'premium' && (
                  <><span className="adm-pill adm-pill--info">Premium</span>{' '}</>
                )}
                {isDraft(p)
                  ? <span className="adm-pill adm-pill--warn">Bozza</span>
                  : p.source === 'imported'
                    ? <span className="adm-pill adm-pill--info">Importato</span>
                    : <span className="adm-tag">Di serie</span>}
                {/* WHICH workbook is behind the row. A protocol can play
                    perfectly from an attached mixdown while carrying no PLAIN
                    timeline at all, and until this line existed the only way to
                    find that out was to open it and read an error. */}
                <div className="adm-tag">{materialLabel(p)}</div>
              </div>
              <div className="adm-tr__right" onClick={(e) => e.stopPropagation()}>
                {/* Scheda and Modifica used to live here. Both are on the
                    protocol's own workscreen now, which is one click away and
                    is where everything else about the protocol already is.
                    Two ways in meant deciding, on the list, which of them a
                    row wanted — and the list is not where that is known. A
                    library entry keeps its editor: it has no workscreen. */}
                {shelf === 'library' && (
                  <button className="adm-editbtn" disabled={busyCode === p.code} onClick={() => setDraft(draftFrom(p))} title="Titolo, descrizione, scaffale, copertina">
                    ✎ Scheda
                  </button>
                )}
                {/* A draft cannot be switched on: there is nothing behind it to
                    give anyone. Publishing a duration is what activates it, and
                    the toggle says so instead of failing silently. */}
                <button
                  className={`adm-toggle ${p.enabled ? 'is-on' : ''}`}
                  disabled={busyCode === p.code || isDraft(p)}
                  onClick={() => toggle(p)}
                  title={isDraft(p)
                    ? 'Bozza — pubblica una durata dalla schermata del protocollo per attivarlo'
                    : p.enabled ? 'Attivo — clicca per disattivare' : 'Disattivato — clicca per attivare'}
                >
                  <span className="adm-toggle__knob" />
                  <span className="adm-toggle__txt">{isDraft(p) ? 'Bozza' : p.enabled ? 'Attivo' : 'Disattivato'}</span>
                </button>
                <button
                  className="adm-del"
                  disabled={busyCode === p.code}
                  onClick={() => void remove(p)}
                  title="Elimina dal catalogo"
                >
                  ✕
                </button>
              </div>
            </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
