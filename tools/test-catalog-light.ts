/* ============================================================================
   The catalogue the app reads, and the row it must never save back

   WHY. Reported after a walkthrough: "it seems to me that the loading up of
   the protocols catalogue is slow. Some times it took me more than 20/30
   seconds to load up." The cause was not the number of protocols but what
   came back with each one — `select('*')` on `protocols` returns every Excel
   timeline, every Studio session, every asset map and the parsed text of
   every datasheet and spec document, per duration, per protocol, and none of
   it is on a screen a person opens.

   The fix has a sharp edge, and this suite is about the edge. Every catalog
   write is a FULL-ROW upsert, so a row read WITHOUT that material would
   blank it on save — which CLAUDE.md forbids in so many words: publishing or
   editing one time signature must never disturb the others. So the light
   rows are marked, `saveProtocol` refuses one, and the console reads its own
   list.

   Run: npx esbuild tools/test-catalog-light.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/cl.cjs \
        && node <tmp>/cl.cjs                                                */

import { readFileSync } from 'node:fs'
import { assertFullRow, type CatalogProtocol } from '../src/data/catalog'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

/* ---------------------------------------------- the refusal ------------- */
console.log('\n--- a light row cannot be saved ---')

const light = { code: 'GL-ANX 1.1', light: true } as Pick<CatalogProtocol, 'code' | 'light'>
const full = { code: 'GL-ANX 1.1' } as Pick<CatalogProtocol, 'code' | 'light'>

let threw: Error | null = null
try { assertFullRow(light) } catch (e) { threw = e as Error }
ok(threw !== null, 'a row read without its authoring material is refused')
ok(threw !== null && threw.message.includes('GL-ANX 1.1'), '…and the refusal names the protocol')
ok(
  threw !== null && /findProtocol/.test(threw.message),
  '…and says what to do instead: read the protocol back and save that',
)

let threw2: Error | null = null
try { assertFullRow(full) } catch (e) { threw2 = e as Error }
ok(threw2 === null, 'an ordinary row saves as it always did')

/* A draft built from a light row is STILL light: the flag travels through a
   spread, which is how every save path in the console builds its row. */
const draft = { ...light, title: 'edited' }
let threw3: Error | null = null
try { assertFullRow(draft) } catch (e) { threw3 = e as Error }
ok(threw3 !== null, 'and so is a draft spread from one — the flag travels')

/* ------------------------------------------------ the column list ------- */
console.log('\n--- what the app asks the database for ---')

const sb = readFileSync('src/data/supabase.ts', 'utf8')
const block = sb.slice(sb.indexOf('const LIGHT_COLUMNS'), sb.indexOf('let lightRefused'))
ok(block.length > 0, 'the column list is where this suite looks for it')

/* Everything a person's screens print. A name missing here is a blank label
   on a shelf, which is the other way this change could go wrong. */
for (const col of [
  'code', 'family', 'title', 'blurb', 'versions', 'enabled', 'audio_ready',
  'public_title', 'public_subtitle', 'public_blurb', 'i18n', 'tags',
  'audience', 'library', 'offer', 'access', 'cover_url', 'tier', 'claims_gate',
]) {
  ok(new RegExp(`'${col}'`).test(block), `the app still reads ${col}`)
}

/* And none of the authoring material, which is the whole point. */
for (const col of [
  'plain', 'plain_by_duration', 'studio', 'studio_by_duration',
  'asset_map', 'spec', 'datasheet', 'plain_imported_at',
]) {
  ok(!new RegExp(`'${col}'`).test(block), `${col} is NOT sent to the app`)
}

/* ------------------------------------------------- the two lists -------- */
console.log('\n--- who reads which list ---')

ok(
  /async listProtocolsFull\(\): Promise<CatalogProtocol\[\]> \{\s*const \{ data, error \} = await sb\.from\('protocols'\)\.select\('\*'\)/.test(sb),
  'the console list is the whole row',
)
ok(
  /assertFullRow\(p\)/.test(sb),
  'saveProtocol refuses a light row in the live provider',
)
ok(
  /lightRefused = true/.test(sb),
  'a database missing one of those columns falls back to the whole row rather than to an empty catalogue',
)

const admin = readFileSync('src/admin/CatalogAdmin.tsx', 'utf8')
ok(/useProtocolsFull\(\)/.test(admin), 'the protocol console reads the full list — it opens the workscreen from it')
ok(!/useProtocols\(\)/.test(admin), '…and not the light one')

const assets = readFileSync('src/admin/AssetLibrary.tsx', 'utf8')
ok(/listProtocolsFull\(\)/.test(assets), 'the Asset Library reads the full list — it edits the asset map')

const mock = readFileSync('src/data/mock.ts', 'utf8')
ok(
  /listProtocolsFull: \(\) => delay\(catalog\.map/.test(mock),
  'the fixtures answer both, so no surface is empty without a backend',
)
ok(!/light: true/.test(mock), 'and a fixture row is never light — a demo must be able to save one')

/* ------------------------------------------------- the one reader -------
   `playableDurations` reads the timelines, and a light row has none. It is
   reached only with no backend at all, by the line above it. */
const live = readFileSync('src/data/liveCatalog.tsx', 'utf8')
ok(
  /if \(hasSupabaseEnv\(\) \|\| p\.source !== 'seed'\) return \[\][\s\S]{0,900}plainDurations\(p\)/.test(live),
  'the one reader of a timeline in the app is behind the no-backend test',
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
