/* ============================================================================
   Good Loop — the legal context

   One hook every surface reads: which market the person is in, the catalogue
   string for a Message ID in their language, the crisis numbers for their
   market, and what they have accepted and consented to. It sits inside the
   data layer and tolerates a signed-out session — the door and the legal
   page show the crisis sheet too, and a person with no account is placed by
   the interface language until they say where they live.
   ============================================================================ */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { useDataProvider } from '../data/provider'
import { useAuth } from '../auth/auth'
import { legalMsg, type LegalMessageId, type Market } from './messages'
import { DEFAULT_CRISIS, marketForCountry, marketForLocale, type CrisisResource } from './market'
import type { Acceptance, ConsentEvent, ConsentPurpose, LegalProfile } from './records'
import { consentState } from './records'
import { LEGAL_VERSION } from './types'
import { setLegalOverrides } from './overrides'

export interface LegalApi {
  /** The signed-in person's legal profile, or null when signed out / loading. */
  profile: LegalProfile | null
  loaded: boolean
  market: Market
  /** A catalogue string in the interface language (ADM-09). */
  m: (id: LegalMessageId, vars?: Record<string, string | number>) => string
  /** Active crisis numbers for the market, in sheet order. Never empty. */
  crisis: CrisisResource[]
  acceptances: Acceptance[]
  consents: ConsentEvent[]
  /** Whether the CURRENT version of a document has been accepted. */
  accepted: (docId: string) => boolean
  consented: (purpose: ConsentPurpose) => boolean
  accept: (docId: string, channel?: string) => Promise<void>
  setConsent: (purpose: ConsentPurpose, granted: boolean, wording: string) => Promise<void>
  refresh: () => Promise<void>
}

const Ctx = createContext<LegalApi | null>(null)

export function LegalProvider({ children }: { children: ReactNode }) {
  const dp = useDataProvider()
  const { locale } = useI18n()
  /* The provider sits ABOVE the sign-in gate, so it mounts before anybody is
     signed in. It used to load once, at mount — signed out, so with nothing —
     and never again: after signing in, every account looked as if it had
     accepted nothing and had no profile. It reloads whenever the signed-in
     account changes, and says "not loaded" until it has. */
  const { user } = useAuth()
  const uid = user?.id ?? null
  const [profile, setProfile] = useState<LegalProfile | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [acceptances, setAcceptances] = useState<Acceptance[]>([])
  const [consents, setConsents] = useState<ConsentEvent[]>([])
  const [crisisAll, setCrisisAll] = useState<CrisisResource[]>(DEFAULT_CRISIS)

  const refresh = useCallback(async () => {
    setLoaded(false)
    try {
      const p = await dp.getMyLegalProfile()
      setProfile(p)
      const [a, c] = await Promise.all([dp.listMyAcceptances(), dp.listMyConsents()])
      setAcceptances(a)
      setConsents(c)
    } catch {
      /* signed out, or no profile row yet — the placeholders stand */
      setProfile(null)
      setAcceptances([])
      setConsents([])
    } finally {
      setLoaded(true)
    }
  }, [dp])

  useEffect(() => { void refresh() }, [refresh, uid])

  /* The numbers come from configuration (CRS-03). An unreachable table
     leaves the seed list in place: a crisis sheet is never empty. */
  useEffect(() => {
    let alive = true
    dp.listCrisisResources()
      .then((rows) => { if (alive && rows.length) setCrisisAll(rows) })
      .catch(() => undefined)
    return () => { alive = false }
  }, [dp])

  /* ---- the disclaimers the console has rewritten --------------------------
     Fetched once, into the module map `legalMsg` reads (`legal/overrides.ts`).
     `textRev` exists only to make the arrival visible to React: the map is
     not state, so without it every screen would keep showing the sentence it
     rendered before the fetch landed. A failure is deliberately silent — the
     text compiled into the build is a complete, reviewed corpus, and a
     network hiccup must not blank a disclaimer. */
  const [textRev, setTextRev] = useState(0)
  useEffect(() => {
    let alive = true
    dp.listLegalTexts()
      .then((rows) => {
        if (!alive) return
        setLegalOverrides(rows)
        if (rows.length) setTextRev((n) => n + 1)
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [dp])

  /* ---- WHICH MARKET, and why the order ---------------------------------

     This decides the crisis numbers a person in difficulty is handed, the
     withdrawal period, the governing annex of the Terms and the supervisory
     authority. Three answers, in descending order of how much they are
     actually about where the person lives:

       1. the MARKET on their profile. Said once, derived from the country
          they gave at the door, and the field every market-dependent screen
          is supposed to read.

       2. their COUNTRY, when the market column is empty. It used not to be
          consulted at all, and that was the bug: the market is written by a
          trigger (`profiles_market_guard`, supabase/11) and was not written
          by the sign-up itself, so on a database where that script had not
          been run every account had a country and no market — and fell
          straight through to the guess below.

       3. the INTERFACE LANGUAGE, and only for somebody who has not said
          where they live: the door, the public legal page, a session with no
          account yet. A language is not a residence — an Italian reading
          the app in Portuguese is not in Brazil — so this is the last
          resort and never overrides either answer above it.

     Reported as "from an account registered in Italy, I still see 188 and
     the other numbers as emergency just like they are in Brazil". */
  const market: Market = profile?.market
    ?? marketForCountry(profile?.country)
    ?? marketForLocale(locale)

  const value = useMemo<LegalApi>(() => {
    const state = consentState(consents)
    const crisis = crisisAll
      .filter((r) => r.market === market && r.active)
      .sort((a, b) => a.position - b.position)
    return {
      profile, loaded, market,
      m: (id, vars) => legalMsg(id, locale, vars),
      crisis: crisis.length ? crisis : DEFAULT_CRISIS.filter((r) => r.market === market),
      acceptances, consents,
      accepted: (docId) => acceptances.some((a) => a.docId === docId && a.version === LEGAL_VERSION),
      consented: (purpose) => state[purpose]?.granted === true,
      accept: async (docId, channel) => {
        await dp.recordAcceptance({ docId, version: LEGAL_VERSION, locale, channel })
        setAcceptances(await dp.listMyAcceptances().catch(() => acceptances))
      },
      setConsent: async (purpose, granted, wording) => {
        await dp.recordConsent({ purpose, granted, wording, locale })
        setConsents(await dp.listMyConsents().catch(() => consents))
      },
      refresh,
    }
    /* `textRev` is in the deps on purpose: `m()` reads a module map, so the
       only thing that tells this memo the words changed is the counter. */
  }, [profile, loaded, market, locale, crisisAll, acceptances, consents, dp, refresh, textRev])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Outside a provider (a unit-rendered component, the hub) the hook still
    answers, from the interface language and the seed numbers. */
export function useLegal(): LegalApi {
  const ctx = useContext(Ctx)
  const { locale } = useI18n()
  const fallback = useMemo<LegalApi>(() => {
    const market = marketForLocale(locale)
    return {
      profile: null, loaded: true, market,
      m: (id, vars) => legalMsg(id, locale, vars),
      crisis: DEFAULT_CRISIS.filter((r) => r.market === market),
      acceptances: [], consents: [],
      accepted: () => false, consented: () => false,
      accept: async () => undefined, setConsent: async () => undefined,
      refresh: async () => undefined,
    }
  }, [locale])
  return ctx ?? fallback
}
