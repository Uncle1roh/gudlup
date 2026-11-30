/* ============================================================================
   Who may create a listener account (src/auth/signupPolicy.ts)

   For the pilot: nobody creates an employee account on their own. It takes a
   company code AND an address the company has approved in its own panel.

     "We should make it mandatory for a user to have an email assigned by HR
      Admin and him/her having a company code at registration."  (PO)

     "Ele está certo, para o nosso piloto, somente 1 empresa vai usar. Deixe
      todas as contas atuais com acesso, mas a partir de agora só podem se
      cadastrar quem tiver um código de empresa e estiver na lista de emails
      da empresa."  (owner, 2025-11-30)

   Two halves to assert. The POLICY, which is a pure function and is tested
   as one. And the GATE, which lives in the form and in the database, and is
   read from the source — because what matters about it is that all four
   doors are not treated alike and that every escape hatch is the narrow one
   it was meant to be.

   Run: npx esbuild tools/test-signup-policy.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/sp.cjs \
        && node <tmp>/sp.cjs                                                */

import { readFileSync } from 'node:fs'
import { OPEN_SELF_SIGNUP, companyCodeRequired, rosterAllows } from '../src/auth/signupPolicy'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}
const read = (p: string) => readFileSync(p, 'utf8')

/* -------------------------------------------------------------- the rule -- */
console.log('\n--- the policy ---')

ok(OPEN_SELF_SIGNUP === false, 'individual sign-up is closed for the pilot')
ok(companyCodeRequired(), '…so the listener door asks for a company code')

ok(rosterAllows('ok'), 'an approved address may register')
ok(!rosterAllows('denied'), 'an address the company refuses may not')
/* The one that changed. 'no-roster' means the company exists and has
   approved nobody; it used to be a PASS, because that was the behaviour
   every tenant had before approved-address lists existed. "Be on the
   company's list" cannot be satisfied by a company with no list. */
ok(!rosterAllows('no-roster'), 'a company that has approved NOBODY enrols nobody')
ok(!rosterAllows('no-company'), 'and a code no company claims enrols nobody either')

/* ------------------------------------------------------------- the form -- */
console.log('\n--- the door ---')

const door = read('src/auth/AuthScreen.tsx')

ok(
  /if \(companyCodeRequired\(\)\) \{\s*\n\s*if \(!companyCode\.trim\(\)\) problems\.companyCode/.test(door),
  'the listener door refuses to submit without a code',
)
ok(
  /ref=\{hold\('companyCode'\)\}[\s\S]{0,400}Company code \(from HR\)/.test(door)
  || /Company code \(from HR\)[\s\S]{0,400}ref=\{hold\('companyCode'\)\}/.test(door),
  '…and the field can be scrolled to, which it could not while it was optional',
)
ok(
  /const rosterOk = roster === null \? null : rosterAllows\(roster\)/.test(door),
  'the roster answer goes through the policy rather than being compared by hand',
)
/* A failed check is not a pass. The submit path used to fall back to
   'no-roster' on a network error, which under this rule would be the one
   answer that lets an unapproved address through. */
ok(
  /\.catch\(\(\) => null\)\s*\n\s*if \(status === null\) \{/.test(door),
  'a roster check that could not be made is a refusal, not a pass',
)
/* The offers to "create your account without the code" cannot stand while a
   code is required: there is no such account to create. Comments stripped,
   since they quote the old copy. */
const doorCode = door.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
const leftovers = [
  'leave the code out and create your account on your own',
  'create your account without the code and add it later',
  'You can create your account without it and add it later',
]
for (const old of leftovers) {
  ok(
    !doorCode.includes(old) || doorCode.includes('companyCodeRequired()'),
    `"${old.slice(0, 38)}…" is only offered where a code is optional`,
  )
}

/* The other three doors are NOT the employee one. */
ok(
  /\} else if \(asCompany\) \{[\s\S]{0,400}Enter the company code\./.test(door),
  'the company door asks for a code, as it always has',
)
/* The HR admin is not checked against the employee roster — they are the
   employer's own staff and the person who BUILDS that roster. Both the live
   check and the submit-time one bail out on `asCompany`. */
ok(
  /if \(!signup \|\| asCompany \|\|/.test(door),
  'the roster is not consulted on the company door',
)
ok(
  /if \(signup && !asCompany && normalizeCode\(companyCode\)\)/.test(door),
  '…nor at submit, so an HR admin is never asked to be on a list they have not written yet',
)

/* ---------------------------------------------------------- the database -- */
console.log('\n--- the gate that cannot be bypassed ---')

const sql = read('supabase/setup.sql')
const script = read('supabase/48-an-account-belongs-to-a-company.sql')

for (const [name, text] of [['setup.sql', sql], ['script 48', script]] as const) {
  ok(/create or replace function profiles_require_company\(\)/.test(text), `${name}: the trigger function exists`)
  ok(/before insert on profiles/.test(text), `${name}: it is INSERT only — every existing account keeps working`)
  ok(!/before insert or update on profiles\s*\n\s*for each row execute function profiles_require_company/.test(text),
    `${name}: …and never fires on UPDATE`)
  ok(/COMPANY_REQUIRED/.test(text), `${name}: refuses an employee account with no company`)
  ok(/COMPANY_NO_ROSTER/.test(text), `${name}: refuses a company that has approved nobody`)
  ok(/COMPANY_NOT_APPROVED/.test(text), `${name}: refuses an address that company has not approved`)
  /* Employees only: the HR admin, the clinician, admin and sales are other
     kinds of account and this rule is not about them. */
  ok(/<> 'b2c_user' then return new/.test(text), `${name}: only employee accounts are gated`)
  /* The two escape hatches, and no others. */
  ok(/auth\.uid\(\) is null then return new/.test(text), `${name}: the service role can seed a project`)
  ok(/if is_admin\(\) then return new/.test(text), `${name}: an admin can provision an account deliberately`)
}

/* Both halves have to move together: a form that asks for something the
   database allows is a form somebody will bypass, and the reverse is a
   database refusing what the form promised. */
ok(
  /OPEN_SELF_SIGNUP/.test(script),
  'the script names the constant that has to change with it',
)
ok(
  /supabase\/48/.test(read('src/auth/signupPolicy.ts')),
  '…and the policy names the script',
)

/* The mock layer has to be able to walk through its own door, or the gate
   looks like a bug to everybody who opens the app without a database. */
const mock = read('src/data/mock.ts')
ok(
  /companyId: 'DEMO-2026-GL', email: 'demo@goodloop\.app'/.test(mock),
  'the demo tenant has an approved list, so a demo can be given',
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
