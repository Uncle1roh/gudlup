/* ============================================================================
   WHICH MARKET a person is in — and therefore which emergency numbers they
   are handed.

   This is the most consequential derived value in the product. It decides
   the crisis numbers on a sheet one tap from every screen, the withdrawal
   period (7 days BR / 14 EU), the governing annex of the Terms and the
   supervisory authority.

   It was reported wrong: "from an account registered in Italy, I still see
   188 and the other numbers as emergency just like they are in Brazil. Is
   this the correct number to put?"

   Two causes, both asserted below. The sign-up wrote the COUNTRY and left
   the market to a database trigger, so an install without that trigger
   created every account with a null market; and a null market fell through
   to a guess made from the INTERFACE LANGUAGE, which is not where anybody
   lives. An Italian reading the app in Portuguese was placed in Brazil.

   Run: npx esbuild tools/test-market.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/mk.cjs \
        && node <tmp>/mk.cjs                                               */

import { readFileSync } from 'node:fs'
import {
  DEFAULT_CRISIS, OTHER_COUNTRIES, SUPPORTED_COUNTRIES,
  marketForCountry, marketForLocale,
} from '../src/legal/market'
import {
  LEGAL_MESSAGES, crisisPlaceId, crisisSheetId, legalMsg,
  registrationLineId, webFooterId, withdrawalDays, withdrawalLineId,
  type Market,
} from '../src/legal/messages'
import { crisisNoticeId } from '../src/legal/types'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

/* ---------------------------------------------- the country is the answer -- */
console.log('\n--- a country places a person ---')

ok(marketForCountry('BR') === 'BR', 'Brazil is the BR market')
ok(marketForCountry('IT') === 'EU', 'Italy is the EU market')
ok(marketForCountry('PT') === null, 'a country the service is not offered in places nobody')
ok(marketForCountry(null) === null, 'and neither does no country at all')
ok(marketForCountry(undefined) === null, '…or an absent one')
ok(marketForCountry('') === null, '…or an empty one')
/* The direction matters: a null here is what lets the caller fall through to
   the language guess instead of asserting a market nobody chose. */
ok(
  OTHER_COUNTRIES.every((c) => marketForCountry(c.code) === null),
  'every country in the "not offered here" list places nobody',
)
ok(SUPPORTED_COUNTRIES.length === 2, 'two territories are served (D-12)')

/* ---- the language is the LAST resort, and only a resort ----------------- */
console.log('\n--- the language guess ---')

ok(marketForLocale('pt-BR') === 'BR', 'a Portuguese interface guesses Brazil')
ok(marketForLocale('it') === 'EU', 'an Italian one guesses Europe')
ok(marketForLocale('en') === 'EU', 'and so does English')

/* THE ORDER, read from the source. This is the whole bug: the middle term
   did not used to be there, so a profile with a country and no market went
   straight to the language. Asserted against the file because the hook needs
   React to run and the ORDER is the thing that was wrong. */
const ctx = readFileSync('src/legal/LegalContext.tsx', 'utf8')
ok(
  /profile\?\.market\s*\n?\s*\?\?\s*marketForCountry\(profile\?\.country\)\s*\n?\s*\?\?\s*marketForLocale\(locale\)/.test(ctx),
  'the market is the profile\'s, then their country, then — only then — the interface language',
)

/* AND THE SIGN-UP WRITES IT. It used to write the country alone and leave
   the market to `profiles_market_guard` (supabase/11); on a database where
   that script had not been run, every account was created with none. */
const auth = readFileSync('src/auth/auth.tsx', 'utf8')
ok(
  /market: marketForCountry\(extra\?\.country\)/.test(auth),
  'the sign-up writes the market itself rather than relying on the trigger',
)
ok(
  (auth.match(/market: marketForCountry\(extra\?\.country\)/g) ?? []).length === 2,
  '…on both paths, the real one and the demo one',
)

/* ---------------------------------------------------- what each market gets */
console.log('\n--- and what follows from it ---')

const markets: Market[] = ['BR', 'EU']
for (const market of markets) {
  for (const [name, id] of [
    ['crisis sheet', crisisSheetId(market)],
    ['web footer', webFooterId(market)],
    ['withdrawal line', withdrawalLineId(market)],
    ['registration line', registrationLineId(market)],
    ['place label', crisisPlaceId(market)],
  ] as const) {
    const msg = LEGAL_MESSAGES[id]
    ok(!!msg, `${market}: the ${name} resolves to a catalogue entry (${id})`)
    ok(
      !msg || msg.market === undefined || msg.market === market,
      `${market}: …and that entry is not another market's`,
    )
    for (const locale of ['en', 'it', 'pt-BR'] as const) {
      ok(legalMsg(id, locale).trim().length > 0, `${market}/${locale}: ${name} is written`)
    }
  }
}

ok(withdrawalDays('BR') === 7 && withdrawalDays('EU') === 14, 'the withdrawal period is 7 days in Brazil, 14 in the EU (PAY-05)')
ok(crisisNoticeId('BR') === 'D-03-BR' && crisisNoticeId('EU') === 'D-03-EU', 'and the full notice is the market\'s own')

/* ---- the numbers themselves -------------------------------------------- */
console.log('\n--- the seed numbers ---')

const br = DEFAULT_CRISIS.filter((r) => r.market === 'BR')
const eu = DEFAULT_CRISIS.filter((r) => r.market === 'EU')
ok(br.length > 0 && eu.length > 0, 'neither market falls back to an empty sheet')
ok(br.some((r) => r.number === '188'), 'Brazil has the CVV line')
ok(eu.every((r) => r.number !== '188'), 'and Europe does NOT — which is the reported bug, asserted')
ok(eu.some((r) => r.number === '112'), 'Europe has 112')
ok(
  DEFAULT_CRISIS.every((r) => /^[0-9]+$/.test(r.number)),
  'every number is digits only, so it can be a tel: link',
)

/* The place label is what makes a wrong market readable instead of silently
   dangerous, so it must never name the other one. */
ok(
  !legalMsg(crisisPlaceId('EU'), 'it').toLowerCase().includes('brasil'),
  'the European label does not say Brazil in Italian',
)
ok(
  legalMsg(crisisPlaceId('BR'), 'it').toLowerCase().includes('brasile'),
  '…and the Brazilian one does, so an Italian seeing it knows at once',
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
