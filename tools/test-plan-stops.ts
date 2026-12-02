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

/* ----------------------------- whose therapists they are ---------------- */
console.log('\n--- a therapist belongs to the company that registered them ---')

/* The rule, stated by the owner on 2026-12-02:

     "A empresa fecha um contrato com a gente com acesso a terapeutas, ela
      tem um ou mais terapeutas os quais fazem um treinamento com a gente, o
      cadastro desses terapeutas pode ser feito a qualquer momento que o
      contrato com a empresa foi fechado. Esses terapeutas ficam somente
      disponíveis para a empresa que os registrou e só."

   The platform already had the contract, the credential review and the
   activation code. What it did not have is the last clause: `public_
   therapists()` showed EVERY approved therapist to a company that had
   enrolled nobody, as a transitional rule, and an older copy of the same
   function in supabase/5 had no company filter at all. */
const setup = readFileSync('supabase/setup.sql', 'utf8')
const s49 = readFileSync('supabase/49-a-therapist-belongs-to-the-company-that-registered-them.sql', 'utf8')

const iPT = setup.indexOf('create or replace function public_therapists()')
const pt = setup.slice(iPT, setup.indexOf('$$;', iPT))
ok(iPT > 0, 'setup.sql defines public_therapists()')
ok(/from company_therapists ct/.test(pt), 'and it starts FROM the company list, not from every therapist')
ok(/ct\.company_id = my_company_id\(\)/.test(pt), "…the caller's OWN company, which no screen can pass for them")
ok(
  !/not exists \(select 1 from company_therapists/.test(pt),
  'the "enrolled nobody, so show everybody" fallback is gone — that is the leak the rule forbids',
)
ok(/c\.convention_type = 'self-use-plus'/.test(pt), 'the contract has to include the therapist side')
ok(/c\.status = 'active'/.test(pt), '…and be live')
ok(/t\.status = 'approved'/.test(pt) && /p\.active/.test(pt), 'and only a professional we verified, with a live account, is bookable')

/* The migration says the same thing, because a live database is not built
   from setup.sql. */
ok(/create or replace function public_therapists\(\)/.test(s49), 'script 49 redefines it on a live database')
ok(/from company_therapists ct/.test(s49), '…to the same rule')

/* The other two doors. A list is not a rule if the connection code and the
   booking walk around it. */
ok(
  /NOT_YOUR_COMPANY_THERAPIST/.test(s49),
  "a clinician's own connection code reaches their company's people and no others",
)
ok(
  /create trigger appointments_only_our_therapists/.test(s49),
  'and the database refuses the booking itself, so the rule holds when the app is bypassed',
)
/* AND NOBODY IN CARE IS CUT OFF. Both rules step aside for a pair that is
   already working together: a contract that changes, or a therapist taken
   off a list, never ends a treatment in progress. */
ok(
  (s49.match(/from patients pt/g) || []).length >= 2,
  'both step aside for a pair already in care — a treatment in progress is never ended by this',
)

/* And the app says which refusal it was. "That time was just taken" is the
   wrong sentence for a therapist who is no longer offered: it sends
   somebody round a grid where no slot will work. */
ok(/THERAPIST_NOT_OFFERED/.test(sb), 'the data layer names the refusal rather than passing a database sentence through')
const therapyTab = code(readFileSync('src/selfuse/TherapistTab.tsx', 'utf8'))
const therapyUi = code(readFileSync('src/ui2/Therapy.tsx', 'utf8'))
ok(
  /This professional is no longer available through your company/.test(therapyTab)
  && /This professional is no longer available through your company/.test(therapyUi),
  '…and both booking screens say it',
)
ok(
  /This professional does not attend your company/.test(therapyTab),
  'a connection code from another company’s clinician is refused in words a person can act on',
)

/* ---- and the clinician can see whose lists they are on ---------------- */
console.log('\n--- a therapist may attend several companies ---')

/* "Se o terapeuta trabalhar em diversas empresas, não tem problema"
   (owner, 2026-12-02). One activation code per company, one account: the
   platform never asked a clinician to hold two. What it did not do was
   SHOW them — a code was redeemed, a sentence said "done", and a week
   later there was nowhere to look. */
const tools = code(readFileSync('src/workspace/Tools.tsx', 'utf8'))
ok(/listMyTherapistCompanies\(\)/.test(tools), "the clinician's console reads the lists they are on")
ok(/Companies you attend/.test(tools), '…and names them')
ok(
  /You are not on any company list yet/.test(tools),
  'and says plainly when there are none, because then nobody can book them',
)
ok(
  /\.eq\('therapist_id', pid\)/.test(sb),
  'the read is their own rows and nobody else’s',
)
ok(
  /company_id = my_company_id\(\)\s+or therapist_id = current_profile\(\)/.test(setup),
  "and the policy says the same: a company's roster is read by that company, by the clinician on it, and by us",
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
