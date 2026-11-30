/* ============================================================================
   Free and reduced-cost offers

   The commercial flag on a self-service entry: free, or a token price, with
   an optional window. The window is the part worth testing — a promotion
   nobody remembers to switch off is a price change, and the dates are the
   only thing that stops that.

       npx esbuild tools/test-offers.ts --bundle --platform=node \
         --format=cjs --define:import.meta.env={} --outfile=<tmp>/of.cjs \
         && node <tmp>/of.cjs
   ============================================================================ */

import {
  ACCESS_CHOICES, accessChoice, formatOffer, offerActive,
  OFFER_DEFAULT_CURRENCY, OFFER_DEFAULT_MINOR, type ProtocolOffer,
} from '../src/data/catalog'
import { applyCardDraft, cardDraftFrom } from '../src/admin/ProtocolCard'
import type { CatalogProtocol } from '../src/data/catalog'

let pass = 0
const fails: string[] = []
function assert(cond: boolean, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) }
  else { fails.push(what); console.log('FAIL:', what) }
}

const DAY = 86_400_000
const NOW = Date.UTC(2026, 9, 13, 12, 0, 0)
const of = (o: ProtocolOffer) => ({ offer: o })

/* ------------------------------------------------------------- the window */
console.log('\n--- when an offer is in force ---')

assert(!offerActive(undefined, NOW), 'no protocol, no offer')
assert(!offerActive({}, NOW), 'a protocol with no offer has none')

assert(!!offerActive(of({ kind: 'free' }), NOW), 'an open-ended offer is always on')
assert(
  !!offerActive(of({ kind: 'free', from: NOW - DAY, until: NOW + DAY }), NOW),
  'inside both ends it is on',
)
assert(
  !offerActive(of({ kind: 'free', from: NOW + DAY }), NOW),
  'before it starts it is off',
)
assert(
  !offerActive(of({ kind: 'free', until: NOW - DAY }), NOW),
  'after it ends it is off — the point of having an end',
)
assert(
  !!offerActive(of({ kind: 'reduced', priceMinor: 10, from: NOW - DAY }), NOW),
  'a start with no end runs on',
)
assert(
  !!offerActive(of({ kind: 'reduced', priceMinor: 10, until: NOW + DAY }), NOW),
  'an end with no start is already running',
)
/* Boundaries are inclusive: an offer that runs "from the 13th" is on at the
   first instant of the 13th, not from the 14th. */
assert(!!offerActive(of({ kind: 'free', from: NOW }), NOW), 'the first instant counts')
assert(!!offerActive(of({ kind: 'free', until: NOW }), NOW), 'so does the last')

/* -------------------------------------------------------------- the badge */
console.log('\n--- what the badge says ---')

assert(formatOffer({ kind: 'free' }, 'it', 'Gratis') === 'Gratis', 'free says free, in the reader’s word')

const it = formatOffer({ kind: 'reduced', priceMinor: 10, currency: 'EUR' }, 'it', 'Gratis')
assert(/0[.,]10/.test(it) && /€/.test(it), `ten cents in Italian reads as a currency (${it})`)

const br = formatOffer({ kind: 'reduced', priceMinor: 50, currency: 'BRL' }, 'pt-BR', 'Grátis')
assert(/0[.,]50/.test(br) && /R\$/.test(br), `and in Brazil it is reais (${br})`)

assert(
  formatOffer({ kind: 'reduced' }, 'it', 'Gratis') === formatOffer({ kind: 'reduced', priceMinor: OFFER_DEFAULT_MINOR, currency: OFFER_DEFAULT_CURRENCY }, 'it', 'Gratis'),
  'an offer saved with no amount falls back to the ten-cent reference',
)

/* A bad currency code must not take the card down with it. */
const junk = formatOffer({ kind: 'reduced', priceMinor: 10, currency: 'XX' }, 'it', 'Gratis')
assert(junk.includes('0.10') || junk.includes('0,10'), `an unknown currency still prints the number (${junk})`)

/* ------------------------------------------------------- free / premium ---

   The label the Details board writes (`access`). Separate from the offer
   above: a premium protocol with a free launch window is the normal shape of
   a launch, so both must be expressible at once.

   The default is the part with consequences. Every protocol in the
   catalogue today plays for everybody, so a row that has never been asked
   the question is FREE — anything else would be a price change performed by
   a migration. */
console.log('\n--- free or premium ---')

assert(accessChoice(undefined) === 'free', 'a row written before the column is free')
assert(accessChoice(null) === 'free', 'null is free')
assert(accessChoice('') === 'free', 'empty is free')
assert(accessChoice('Premium') === 'free', 'only the exact word counts — no casing surprises')
assert(accessChoice('whatever') === 'free', 'an unknown value is free, never premium')
assert(accessChoice('free') === 'free', 'free is free')
assert(accessChoice('premium') === 'premium', 'premium is premium')
assert(ACCESS_CHOICES.length === 2, 'the board offers exactly two answers')
assert(
  ACCESS_CHOICES.map((a) => a.id).join(',') === 'free,premium',
  'free first, because it is the default',
)

/* It survives a trip through the editor, and it is independent of the
   offer and of the clinical tier. */
const row = {
  code: 'GL-TST 1.1', family: 'ANX', title: 'Prova', blurb: '', phases: [], versions: [],
  enabled: true, source: 'seed', tenants: 'all', audioReady: false, updatedAt: 0,
  access: 'premium', offer: { kind: 'free' }, tier: 'amber',
} as unknown as CatalogProtocol

const draft = cardDraftFrom(row)
assert(draft.access === 'premium', 'the editor opens on the stored answer')

const saved = applyCardDraft(draft, row)
assert(saved.access === 'premium', 'and writes it back unchanged')
assert(!!offerActive(saved, NOW), 'a premium protocol can still have a free offer running')
assert(saved.tier === 'amber', 'and the clinical tier is untouched by either')

/* A hand-built draft — what "Crea nuovo" and the older suites pass — must
   not come out premium because a field was added after they were written. */
const bare = applyCardDraft({ ...draft, access: undefined as unknown as 'free' }, row)
assert(bare.access === 'free', 'a draft that never mentioned it saves as free')

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
