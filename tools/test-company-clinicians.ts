/* ============================================================================
   A company and its clinicians, and a code long enough to hold our own naming

   Four things reported on 2026-12-03, all of them real:

     · "no aplicativo da empresa, nao aparece a lista de therapeutas, somente
        a lista dos codigos usados."

       The panel asked PostgREST for `company_therapists -> therapists!inner
       -> profiles!inner`, because it prints a name and a registration number
       and those live in the other two tables. HR may read NEITHER, and an
       INNER join to a table you cannot read returns nothing — so the list
       was empty while the codes beside it were not: that join to the
       redeemer's name is OUTER. Reproduced on a fresh database and then
       fixed in supabase/50; the SQL half is proved in
       supabase/tests/company_therapists.sql.

     · "Um therapeuta tambem consegue se cadastrar duas vezes na mesma
        empresa." — the key is (company, therapist), so a second code never
        made a second row. It marked the code used and said "done", which on
        the company's own screen reads as the same person registering twice,
        and cost them a code they could have given to somebody else.

     · "ideal era ter como a empresa de certa forma admnistrar seus
        psicologos atraves do painel." — the list is readable, removable, and
        says which names its people can actually book today.

     · "o campo de criar o codigo de empresa precisa de 10 caracteres a mais
        do que tem, ele esta limitando e uma nomeclatura nossa não esta
        cabendo."

   Run: npx esbuild tools/test-company-clinicians.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/cc.cjs \
        && node <tmp>/cc.cjs                                                */

import { readFileSync } from 'node:fs'
import { generateCompanyCode, looksLikeCompanyCode, normalizeCode } from '../src/data/convention'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

/** Comments quote the copy they explain, so a plain search would pass on the
    explanation of something that is gone. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '')
}

const sb = code(readFileSync('src/data/supabase.ts', 'utf8'))
const panel = code(readFileSync('src/corporate/CompanyTherapists.tsx', 'utf8'))
const mock = code(readFileSync('src/data/mock.ts', 'utf8'))
const tools = code(readFileSync('src/workspace/Tools.tsx', 'utf8'))
const s50 = readFileSync('supabase/50-a-company-administers-its-own-clinicians.sql', 'utf8')
const setup = readFileSync('supabase/setup.sql', 'utf8')

/* ------------------------------------------- the company code's length -- */
console.log('\n--- a code long enough for our own naming ---')

/* Eight was the stem; eighteen is, which is the ten more that were asked
   for. The year is what anchors the shape, so a hyphen inside the stem is a
   code and not a typo. */
ok(looksLikeCompanyCode('ACME-2026-K7'), 'the ordinary code is still a code')
ok(looksLikeCompanyCode('ACME-2026'), '…and so is the shape the first conventions were issued in')
ok(looksLikeCompanyCode('GOODLOOPBRASIL-2026-K7'), 'fourteen characters fit, where eight used to be the limit')
ok(looksLikeCompanyCode('ABCDEFGHIJKLMNOPQR-2026-K7'), '…and so do eighteen, which is eight plus the ten asked for')
ok(!looksLikeCompanyCode('ABCDEFGHIJKLMNOPQRS-2026-K7'), 'nineteen does not, so the rule is still a rule')
ok(looksLikeCompanyCode('GOOD-LOOP-2026-K7'), 'a naming with a hyphen in it is a code, not a typo')
ok(looksLikeCompanyCode('GOOD-LOOP-BR-2026'), '…with or without the pair at the end')
ok(!looksLikeCompanyCode('A-2026'), 'one character is still too short to be a stem')
ok(!looksLikeCompanyCode('ACME-26-K7'), 'two digits are not a year')
ok(!looksLikeCompanyCode('ACME 2026 K7'), 'and spaces are not hyphens')
ok(!looksLikeCompanyCode('ACME-2026-TOOLONG'), 'the pair at the end is still at most four')

/* The mint follows the same rule, or the console would suggest a code its
   own field refuses. */
const minted = generateCompanyCode('Goodloopbrasilpiloto Ltda', 2026, 0)
ok(looksLikeCompanyCode(minted), `the minted code is well formed (${minted})`)
ok(normalizeCode(minted).split('-')[0].length > 8, '…and the stem is no longer cut at eight')
ok(looksLikeCompanyCode(generateCompanyCode('AB', 2026, 0)), 'a two-letter name still mints a code')

/* ------------------------------------ the list a company can finally see - */
console.log('\n--- the empty panel ---')

ok(
  !/therapists!inner\(id, crp, status, profiles!inner/.test(sb),
  'the three-table inner join is gone — it is what returned nothing',
)
ok(/sb\.rpc\('hr_company_therapists'/.test(sb), 'the list is read through one function instead')
ok(/sb\.rpc\('hr_therapist_activation_codes'/.test(sb), '…and so are the codes, for the redeemer’s name')
ok(/used_by_name/.test(sb), 'which is the name a used code could never print')
ok(
  /hr_company_therapists\(\) does not exist in this database/.test(readFileSync('src/data/supabase.ts', 'utf8')),
  'a database without the function says so, once, instead of drawing an empty screen again',
)
ok(
  /supabase\/50-a-company-administers-its-own-clinicians\.sql/.test(readFileSync('src/data/supabase.ts', 'utf8')),
  '…and names the script to run',
)
/* The policies are NOT widened. That is the whole point of the function. */
ok(
  /company_therapists_read on company_therapists/.test(setup),
  'the table policy is still the narrow one',
)
ok(
  !/create policy profiles_hr/.test(setup) && !/profiles_select_hr/.test(setup),
  'and `profiles` was not opened to HR to draw a screen',
)

/* ---- what the function returns, and what it cannot ---------------------- */
for (const f of ['hr_company_therapists', 'hr_therapist_activation_codes']) {
  const body = s50.slice(s50.indexOf(`create or replace function ${f}`), s50.indexOf('end $$;', s50.indexOf(`create or replace function ${f}`)))
  ok(body.length > 0, `${f} is defined in script 50`)
  ok(/security definer/.test(body), `…as SECURITY DEFINER, which is why it can answer at all`)
  ok(/is_admin\(\) or \(is_hr\(\) and v_co is not null and v_co = my_company_id\(\)\)/.test(body),
    `…for its own company only, or an admin`)
  ok(/HR_ONLY/.test(body), '…and says so by hint when it is somebody else')
}
const list = s50.slice(s50.indexOf('create or replace function hr_company_therapists'))
ok(/t\.status::text/.test(list), 'the list says whether we have approved each clinician')
ok(!/appointments/.test(list) && !/sessions/.test(list), 'and nothing about who booked whom is in it')

/* ---- the panel itself --------------------------------------------------- */
ok(/t\('Status'\)/.test(panel), 'the panel has a column for it')
ok(/therapistStatus\(p\.status, t\)/.test(panel), '…read per row')
ok(/t\('Bookable'\)/.test(panel), 'approved reads as what it means to an employer')
ok(/t\('In review by goodloop'\)/.test(panel), '…and pending says who is holding it')
ok(/removeCompanyTherapist/.test(panel), 'a company can take somebody off its own list')
ok(/revokeCompanyTherapistCode/.test(panel), '…and stop a code it has not given out yet')

/* ------------------------------------------- the second activation code -- */
console.log('\n--- registering twice with the same company ---')

for (const [where, src] of [['script 50', s50], ['setup.sql', setup]] as const) {
  const fn = src.slice(src.indexOf('create or replace function redeem_therapist_activation'))
  const body = fn.slice(0, fn.indexOf('end $$;'))
  ok(/ALREADY_ON_LIST/.test(body), `${where}: a second code is refused`)
  ok(
    /v_row\.used_by is distinct from v_therapist/.test(body),
    `${where}: …and the clinician’s own code stays idempotent`,
  )
  /* The refusal comes BEFORE the code is marked used, or it would be burned
     by the very branch that refuses it. */
  ok(
    body.indexOf('ALREADY_ON_LIST') < body.indexOf('update therapist_activation_codes'),
    `${where}: the refused code is left unused`,
  )
}
ok(/'already-on-list'/.test(sb), 'the client has a name for that answer')
ok(/ALREADY_ON_LIST/.test(sb), '…mapped from the one the function returns')
ok(/already-on-list/.test(mock), 'and the mock layer refuses it too, so a demo behaves like the product')
ok(
  /You are already on this company’s list\. The code was not used/.test(readFileSync('src/workspace/Tools.tsx', 'utf8')),
  'the clinician is told they are already there, and that the code was not spent',
)
ok(/already-on-list/.test(tools), '…on that branch and not on the already-used one')

/* ------------------------------------------------------ the GLCP number -- */
console.log('\n--- the number that never reached us ---')

ok(/glcp_number/.test(s50), 'script 50 adds the column')
ok(/glcp_number/.test(setup), '…and setup.sql has it, so a fresh database is not behind')
ok(/row\.glcp_number = patch\.glcpNumber/.test(sb), 'the client writes it')
ok(/glcpNumber: r\.glcp_number/.test(sb), '…and reads it back')

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
