/* ============================================================================
   The stops a plan actually opens

   Two reports, one mechanism:

     · "a company that has an employee registered, and that employee used the
        code to register into the app, can't see the therapist content under
        the therapist page";
     · "there may be a company that buys the software without the therapist
        module completely, meaning their employees will have only the
        self-guided part to use."

   The first is about WHO DECIDES. The contract lives on the company row
   (supabase/47) and the app asked for it only when the built-in registry had
   nothing to say — and the registry won when it did. So the console could
   set Self Use + Professional Support and the app would go on reading a
   build variable, and a database where script 47 has not been run had no
   function to call at all and told nobody. `conventionFor` is the resolver
   now, and `test-company-convention.ts` is where its rules are asserted.

   The second is about what a plan without that module looks like. It used
   to look like the plan WITH it, minus the content: Terapia was a stop whose
   whole page said "your plan does not include professional support", and
   Percurso was a list of what a clinician prescribed, which nobody can ever
   prescribe for them. An empty room is not a feature of the plan they
   bought. Both stops are drawn only for somebody who can use them, what the
   product has to say about professional support is said once in Perfil, and
   HR of a company without the module no longer has a Terapeutas panel for
   professionals nobody there can book.

   WHAT MUST NOT HAPPEN, and is asserted here: a person who HAS a therapist
   is never cut off from them. A company that lapses or is corrected to Self
   Use must not take somebody's professional, their next session and their
   prescriptions off the rail from under them mid-treatment.

   The link in question is the one this app already holds. A clinician who
   connects a brand-new patient from their own console still reaches only
   somebody whose plan has professional support, because that is the only
   case in which the app asks for a link at all
   (`getMyTherapistLink`, selfuse/SelfUseApp.tsx) — unchanged here, and a
   product decision rather than a defect: private patients of a clinician
   are not a thing the product sells yet.

   Read from the source, because this is wiring: there is no DOM here.

   Run: npx esbuild tools/test-plan-stops.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/ps.cjs \
        && node <tmp>/ps.cjs                                                */

import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

/* The comments below quote the copy and the reasoning they are about, so a
   match inside a comment would assert nothing. Stripped. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
}

const app = code(readFileSync('src/selfuse/SelfUseApp.tsx', 'utf8'))
const profile = code(readFileSync('src/selfuse/ProfileTab.tsx', 'utf8'))
const corp = code(readFileSync('src/corporate/CorporateApp.tsx', 'utf8'))
const sb = code(readFileSync('src/data/supabase.ts', 'utf8'))

/* ------------------------------------------- the contract is read at all -- */
console.log('\n--- which contract this person is on ---')

ok(
  /conventionFor\(state\.companyCode, registered, contract\)/.test(app),
  'the app resolves the convention through conventionFor — the row and the registry, in that order of authority',
)
/* THE FIX ITSELF. The read used to be skipped whenever the registry had an
   answer, which is exactly when the row it was skipping was the contract. */
ok(
  /if \(!state\.companyCode\) \{ setContract\(null\); return \}/.test(app),
  'the row is asked whenever this person has a company code',
)
ok(
  !/if \(registered \|\| !code\)/.test(app),
  '…and NOT only when the registry drew a blank, which is what hid the contract',
)
ok(
  /\.catch\(\(\) => \{ if \(alive\) setContract\(null\) \}\)/.test(app),
  'a read that failed is null, which conventionFor treats as no answer rather than as no plan',
)
/* A database with no my_convention() cannot be seen from the app and is
   silent in the network tab: every employee of every company loses the
   therapist side and nothing says why. */
ok(
  /supabase\/47/.test(sb) && /warnedNoConvention/.test(sb),
  'a database without my_convention() says so in the console, once, with the script to run',
)

/* ------------------------------------------------------- the two stops --- */
console.log('\n--- the stops a plan opens ---')

ok(
  /const professional = hasProfessionalSupport\(convention\)/.test(app),
  'professional support is computed once, from the convention',
)
ok(
  /const hasTherapy = professional \|\| Boolean\(therapy\.link\)/.test(app),
  'the therapist side is open to somebody with the plan OR with a clinician who connected them',
)
ok(
  /DESTS\.filter\(\(d\) => \(d === 'therapy' \|\| d === 'path' \? hasTherapy : true\)\)/.test(app),
  'and both therapist stops are drawn only for them',
)
/* Percurso was drawn for anybody with a company code at all, which is every
   self-guided employee: a path is a list of protocols a PROFESSIONAL
   parameterised. */
ok(
  !/const hasPath = hasCompany/.test(app),
  'Percurso no longer appears merely because a person has a company code',
)
ok(
  /if \(!hasTherapy\) setTab\(\(cur\) => \(cur === 'path' \|\| cur === 'therapist' \? 'home' : cur\)\)/.test(app),
  'losing the plan while standing on one of them lands on Home, not on a screen the rail cannot reach',
)
/* The Loops stop is NOT in this rule. Challenges, the company multiplier and
   the benefits belong to the self-guided plan as much as to the other one. */
ok(/hasCompany={hasCompany}/.test(app), 'the Loops stop still asks only whether there is a company')

/* ------------------------------------------- and it is said once, in Perfil */
console.log('\n--- where the offer is explained ---')

ok(
  /const therapyOpen = hasProfessionalSupport\(props\.convention\) \|\| props\.hasTherapist/.test(profile),
  'Perfil asks the same question the rail does',
)
ok(
  /therapyOpen \? \(/.test(profile),
  '…and only offers the walk to somebody who has somewhere to walk to',
)
ok(
  /Exclusive access with corporate contracts/.test(profile),
  'the card still says who can get this, which is why it is the place to say it',
)
ok(
  /Your company's plan is the audio library on its own/.test(profile),
  'an employee whose company did not buy the module reads that, instead of walking into an empty room',
)
ok(
  /ask your HR team for the company code/.test(profile),
  '…and somebody with no company at all reads something they can act on',
)
/* The one case the field could not say: a code IS on the account and nothing
   resolved it. "Nessuna azienda" was indistinguishable from never having
   typed one. */
ok(
  /value=\{convention\?\.companyName \?\? \(state\.companyCode \|\| t\('Not linked'\)\)\}/.test(profile),
  'the linked-company field prints the code itself when the contract could not be read',
)
ok(
  /t\(conventionLabel\(convention\.type\)\)/.test(profile),
  '…and names the plan when it could, which is the line that answers "my company bought the therapist side"',
)

/* ----------------------------------------------- the employer's own panel - */
console.log('\n--- the company panel ---')

ok(
  /const plus = state\.conventionType === 'self-use-plus'/.test(corp),
  'the panel knows which contract the company is on',
)
ok(
  /NAV\.filter\(\(n\) => n\.id !== 'therapists'\)/.test(corp),
  'and a company without the module has no Terapeutas stop — nobody it could put on a list can be booked there',
)
ok(
  /if \(!plus && nav === 'therapists'\) setNav\('overview'\)/.test(corp),
  'a contract corrected while the panel is open does not leave HR on that screen',
)
/* The same precedence as the app: the row is the sale, and suspending a
   company in the console has to reach the panel it suspends. */
ok(
  /conventionType: conventionOf\(known\), paused: known\.status === 'paused'/.test(corp),
  'the company row decides the contract here too, and whether it is paused',
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
