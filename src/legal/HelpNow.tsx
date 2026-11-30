/* ============================================================================
   Good Loop — Help now (CRS-01, CRS-02, D-03)

   The one persistent legal element of the product: a button in reach on
   every screen, opening an action-first sheet — tap-to-call numbers first,
   one line, then the full notice one tap away. It replaces the text banner
   of version 1: a person in crisis needs a number, not prose, and a notice
   repeated everywhere stops being read.

   It is never hidden and never more than one tap away (CRS-01). It is not
   triggered by anything about the person (MN-03): it is simply there.
   ============================================================================ */

import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { useLegal } from './LegalContext'
import { crisisNoticeId } from './types'
import { crisisPlaceId } from './messages'
import { legalDoc, blocksFor } from './corpus'

/** Where the Help now button sits: inline in a top bar on most surfaces;
    `bar` is the compact pill of the person's app, in the strip above the
    Self Use frame (or in its top bar on a desk). `floating` is kept for any
    surface that has nowhere in the flow to put it. */
export function HelpNowButton({ variant = 'floating', className = '' }: { variant?: 'floating' | 'inline' | 'bar'; className?: string }) {
  const { m } = useLegal()
  const [open, setOpen] = useState(false)

  /* Escape closes the sheet; the button keeps focus so a keyboard user is
     back where they were. */
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        className={`helpnow helpnow--${variant} ${className}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={m('NAV-1')}
      >
        {/* A heart, where a pulsing dot used to be. The dot read as an
            alarm light; this is a door to support, and it should look like
            one. Drawn here rather than imported: `selfuse/icons` belongs to
            the person's app, and this button also stands in the corporate,
            workspace and admin bars. */}
        <svg className="helpnow__heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 20.5s-7.5-4.7-7.5-10.3a4.3 4.3 0 0 1 7.5-2.8 4.3 4.3 0 0 1 7.5 2.8c0 5.6-7.5 10.3-7.5 10.3z" fill="currentColor" />
        </svg>
        <span className="helpnow__label">{m('NAV-1')}</span>
      </button>
      {open && <CrisisSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** The sheet: numbers first, one line, link to the full text. Nothing else
    (CRS-02). Each number is a tel: link with a spoken label (ACC-03). */
export function CrisisSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const { m, crisis, market } = useLegal()
  const [full, setFull] = useState(false)
  const noticeId = crisisNoticeId(market)

  return (
    <div className="sheet-scrim helpnow-scrim" role="dialog" aria-modal="true" aria-label={m('NAV-1')} onClick={onClose}>
      <div className="sheet helpnow-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__grip" aria-hidden="true" />
        {/* WHOSE numbers. Four words, because somebody handed a foreign
            country's emergency number cannot otherwise tell whether the app
            is wrong or their country really uses it (CRS-04). */}
        <p className="helpnow-sheet__place">{m(crisisPlaceId(market))}</p>
        <ul className="helpnow-sheet__numbers">
          {crisis.map((r) => (
            <li key={r.id}>
              <a className="helpnow-sheet__call" href={`tel:${r.number}`} aria-label={`${t(r.label)} ${r.number}`}>
                <span className="helpnow-sheet__num">{r.number}</span>
                <span className="helpnow-sheet__who">
                  {/* The seed rows' labels are translated; a configured row
                      has no key and reads as typed. */}
                  {t(r.label)}
                  {r.hours ? <span className="helpnow-sheet__hours"> · {t(r.hours)}</span> : null}
                </span>
              </a>
            </li>
          ))}
        </ul>
        {/* CRS-02 — the sentence under the numbers. It begins by telling
            whoever is reading it that asking was the right thing to do. */}
        <p className="helpnow-sheet__line">{m('CRS-02')}</p>
        {!full ? (
          <button type="button" className="btn btn--quiet helpnow-sheet__more" onClick={() => setFull(true)}>
            {t('Read the full notice')}
          </button>
        ) : (
          <CrisisNoticeText id={noticeId} />
        )}
        <button type="button" className="btn btn--ghost" onClick={onClose}>{t('Close')}</button>
      </div>
    </div>
  )
}

function CrisisNoticeText({ id }: { id: string }) {
  const { locale } = useI18n()
  const { market } = useLegal()
  const doc = legalDoc(id, locale)
  if (!doc) return null
  return (
    <div className="legal-text legal-text--sheet">
      <h3 className="legal-text__title">{doc.title}</h3>
      {blocksFor(doc, market).map((b, i) => (
        b.kind === 'h' ? <h4 key={i}>{b.text}</h4> : <p key={i}>{b.text}</p>
      ))}
    </div>
  )
}
