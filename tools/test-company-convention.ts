/* ============================================================================
   WHICH CONTRACT a company is on, and who can read it

   The convention type decides one visible thing: whether an employee's app
   has a Therapy tab at all — booking, the therapist's plan, the video call.
   It used to live in two places, neither of them the company:

     · `BUILT_IN_CONVENTIONS` in src/data/convention.ts, four demo tenants;
     · `VITE_COMPANY_CONVENTIONS`, a build variable.

   So every company sold through the commercial console resolved to plain
   Self Use, for ever, and the only way to give a real customer professional
   support was to edit an environment variable and redeploy. Reported as
   "How can I create a company and activate also the Therapists side for
   their workers? I cannot see an option to do that."

   It is a column on the company row now (supabase/47). What this suite
   asserts is the chain from that column to the tab: the row is read as the
   right contract, a row written before the column reads as Self Use rather
   than as a free upgrade, and nothing about the window or the crisis contact
   is invented on the way.

   Run: npx esbuild tools/test-company-convention.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/cc.cjs \
        && node <tmp>/cc.cjs                                               */

import {
  conventionFor, conventionFromRow, conventionStatus, hasProfessionalSupport,
  safetyContact, GENERIC_CRISIS, resolveCompanyCode,
} from '../src/data/convention'
import { conventionOf } from '../src/admin/types'
import { tenantFromCode } from '../src/corporate/data'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

/* ------------------------------------------------- the row is the answer -- */
console.log('\n--- a company row becomes a convention ---')

const plus = conventionFromRow('looney-2026-br', { name: 'Looney Tunes', conventionType: 'self-use-plus', seats: 88 })
ok(plus.code === 'LOONEY-2026-BR', `the code is normalised (${plus.code})`)
ok(plus.companyId === 'LOONEY-2026-BR', 'and is the company id too — one string identifies the company')
ok(plus.companyName === 'Looney Tunes', 'the name comes from the row')
ok(plus.licences === 88, 'the seats are the licences')
ok(hasProfessionalSupport(plus), 'self-use-plus opens professional support — the whole point')

const plain = conventionFromRow('NOVA-9000-AA', { name: 'Nova', conventionType: 'self-use', seats: 10 })
ok(!hasProfessionalSupport(plain), 'self-use does not')

/* A row with no name must not produce a blank company. */
const nameless = conventionFromRow('EMPTY-2026-ZZ', { name: '', conventionType: 'self-use', seats: 1 })
ok(nameless.companyName === 'EMPTY-2026-ZZ', 'a row with no name is named by its code, never blank')

/* ---- the two things the row does not carry ----------------------------- */
console.log('\n--- what is NOT invented ---')

ok(
  conventionStatus(plus, Date.UTC(2030, 0, 1)) === 'active',
  'the window is left open: a company row has no term, and guessing one would expire a live customer on a date nobody agreed',
)
ok(plus.eap === null, 'no crisis contact is fabricated from a row that has none')
ok(
  safetyContact(plus) === GENERIC_CRISIS,
  '…so the Safety Gateway falls back to the generic line, which is the one thing that must never be invented',
)

/* ---- the default is the status quo ------------------------------------- */
console.log('\n--- a row written before the column ---')

ok(conventionOf(undefined) === 'self-use', 'no company at all reads as Self Use')
ok(conventionOf({ conventionType: undefined }) === 'self-use', 'a row with no column reads as Self Use')
ok(conventionOf({ conventionType: 'self-use' }) === 'self-use', 'Self Use is Self Use')
ok(conventionOf({ conventionType: 'self-use-plus' }) === 'self-use-plus', 'and the upgrade is read')
/* The direction of the default has consequences: every company sold so far
   resolves to Self Use today, and defaulting them the other way would be a
   contract change performed by a migration. */
ok(
  conventionOf({ conventionType: 'SELF-USE-PLUS' as never }) === 'self-use',
  'only the exact value counts — no casing surprises can upgrade a contract',
)
ok(conventionOf({ conventionType: 'premium' as never }) === 'self-use', 'an unknown value is never the upgrade')

/* ---- and the company dashboard reads the same column ------------------- */
console.log('\n--- the company panel ---')

const sold = tenantFromCode('LOONEY-2026-BR', {
  name: 'Looney Tunes', seats: 88, country: 'BR', status: 'active', conventionType: 'self-use-plus',
})
ok(sold.conventionType === 'self-use-plus', 'the panel is on the contract the row says')
ok(sold.licences === 88 && sold.country === 'BR', '…with the seats and the market from the same row')

const soldPlain = tenantFromCode('LOONEY-2026-BR', { name: 'Looney Tunes', seats: 88 })
ok(soldPlain.conventionType === 'self-use', 'a row that does not say reads as Self Use here too')
ok(
  tenantFromCode('WHO-2026-XX', null).conventionType === 'self-use',
  'and a row that could not be read at all does not hand out professional support',
)

/* ---- the registry still wins where it answers -------------------------- */
console.log('\n--- the built-in registry is untouched ---')

/* NOVA-2026 is how the WITHOUT-professional-support state stays reachable in
   a demo, and DEMO-2026-GL is how the with state does. Neither may change
   because the company row learned to answer. */
const nova = resolveCompanyCode('NOVA-2026')
ok(!!nova && !hasProfessionalSupport(nova), 'NOVA-2026 is still Self Use')
const demo = resolveCompanyCode('DEMO-2026-GL')
ok(!!demo && hasProfessionalSupport(demo), 'DEMO-2026-GL is still Self Use + Professional Support')
ok(resolveCompanyCode('LOONEY-2026-BR') === null,
  'a company sold through the console is still unknown to the registry — which is why the row has to answer')

/* ---- WHO DECIDES, when both can answer --------------------------------

   `conventionFor` is the whole of "an employee registered with the company
   code and the therapist side never appeared". Two sources can answer, and
   the one the commercial team writes has to win. */
console.log('\n--- the row decides the contract ---')

const ROW_PLUS = { name: 'Looney Tunes', conventionType: 'self-use-plus' as const, seats: 88, active: true }
const ROW_PLAIN = { name: 'Looney Tunes', conventionType: 'self-use' as const, seats: 88, active: true }

ok(conventionFor(null, null, ROW_PLUS) === null, 'no company code: no convention, whatever any row says')
ok(conventionFor('', null, ROW_PLUS) === null, '…and an empty code is no code')

const onlyRow = conventionFor('LOONEY-2026-BR', null, ROW_PLUS)
ok(!!onlyRow && hasProfessionalSupport(onlyRow), 'a company the registry never heard of gets its contract from its row')
ok(!!onlyRow && onlyRow.companyName === 'Looney Tunes', '…with the name the row carries')

/* THE BUG. NOVA-2026 is in the built-in registry as Self Use. A console that
   set that company to Self Use + Professional Support was ignored for ever,
   because the registry answered first and won. */
const upgraded = conventionFor('NOVA-2026', resolveCompanyCode('NOVA-2026'), ROW_PLUS)
ok(!!upgraded && hasProfessionalSupport(upgraded), 'a registry code whose ROW says plus: the row wins')
ok(!!upgraded && upgraded.eap === null && upgraded.companyName === 'Nova Industries',
  '…and the registry keeps supplying what a company row does not carry')
const downgraded = conventionFor('DEMO-2026-GL', resolveCompanyCode('DEMO-2026-GL'), ROW_PLAIN)
ok(!!downgraded && !hasProfessionalSupport(downgraded), 'and a contract corrected DOWN is obeyed as well')
ok(!!downgraded && downgraded.eap !== null, '…without losing the EAP the Safety Gateway prints')

/* A READ THAT FAILED IS NOT AN ANSWER. `null` is what a database with no
   `my_convention` (script 47 not run) and a dropped network both come back
   as, and neither may take a plan away from anybody. */
const noRow = conventionFor('DEMO-2026-GL', resolveCompanyCode('DEMO-2026-GL'), null)
ok(!!noRow && hasProfessionalSupport(noRow), 'no row at all: the registry stands, exactly as before this existed')
ok(conventionFor('LOONEY-2026-BR', null, null) === null, 'no row and no registry entry: no convention, and nothing invented')

/* A PAUSED CONTRACT IS NOT A PLAN. */
const paused = conventionFor('DEMO-2026-GL', resolveCompanyCode('DEMO-2026-GL'), { ...ROW_PLUS, active: false })
ok(!!paused && !hasProfessionalSupport(paused), 'a paused contract opens no professional support')
ok(conventionFor('LOONEY-2026-BR', null, { ...ROW_PLUS, active: false }) === null,
  '…and with nothing else to stand on, no convention at all')

/* Only the exact value is the upgrade here too: this function is the last
   place that string is read before a tab appears. */
const odd = conventionFor('LOONEY-2026-BR', null, { ...ROW_PLUS, conventionType: 'premium' as never })
ok(!!odd && !hasProfessionalSupport(odd), 'an unknown contract value is never the upgrade')

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
