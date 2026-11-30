/* ============================================================================
   Screens that must not decide before they know

   A gate that asks "has this person accepted the Terms?" before the answer
   has arrived gets the same answer as "no": an empty acceptance list. So it
   shows the Terms, and then takes them away when the real answer lands.

   The therapist workspace did exactly that:

     "When I logged in as a therapist today, it still gave me for 2/3 seconds
      the screen with T&C that you have to accept the first time that you log
      in after you have been approved. Then, it went into the dashboard on
      its own."

   These assertions read the SOURCE, because what is being asserted is the
   order of two conditions in a render path — the thing that was wrong, and
   the thing a refactor would quietly undo. Rendering the components would
   need React, a data provider and a legal context; the order would not be
   any more visible for it.

   Run: npx esbuild tools/test-gates.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/gt.cjs \
        && node <tmp>/gt.cjs                                                */

import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

const read = (p: string) => readFileSync(p, 'utf8')
/* Several assertions below are "this sentence is gone". The explanatory
   comments QUOTE the sentences that were removed, which is the whole point
   of them, so the code has to be read without its comments. */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')

/* --------------------------------------------- the therapist workspace --- */
console.log('\n--- the therapist workspace ---')

const ws = read('src/workspace/WorkspaceApp.tsx')

ok(
  /const confirming = !cred \|\| \(!legal\.loaded && !state\.account\.termsSignedAt\)/.test(ws),
  'the workspace waits for the legal state before it decides anything',
)
ok(
  ws.indexOf('const confirming') < ws.indexOf('const onboarded'),
  '…and it waits BEFORE the onboarding question is asked, which is the whole bug',
)
ok(
  /if \(confirming\) \{/.test(ws),
  'the wait renders the "One moment" card',
)
/* The exception that keeps a returning therapist out of a spinner: a device
   that already holds the stamp has nothing to wait for. */
ok(
  /!state\.account\.termsSignedAt/.test(ws),
  'a device that already holds the local stamp does not wait at all',
)
/* …and the server still wins once it has answered, so a NEW version of the
   Professional Terms is still asked for. That is what `!legal.loaded` inside
   `onboarded` is for, and removing it would let a stale local stamp stand
   for ever. */
ok(
  /const onboarded = cred\.status === 'approved' && \(legal\.accepted\('professional'\) \|\| \(state\.account\.termsSignedAt && !legal\.loaded\)\)/.test(ws),
  'the server\'s answer still overrides the local stamp once it arrives',
)

/* ------------------------------------------------------ the person's app --- */
console.log('\n--- the person\'s app ---')

/* This one has always waited. Asserted so the two cannot drift apart. */
const app = read('src/selfuse/SelfUseApp.tsx')
ok(
  /if \(!legal\.loaded \|\| !settingsLoaded\) return/.test(app),
  'the person\'s app waits for the legal state and its settings before the first run',
)

/* ------------------------------------- one therapist list, and it is real --- */
console.log('\n--- the company panel\'s therapist list ---')

const mgmt = code('src/corporate/Management.tsx')
ok(
  !/TherapistsTab/.test(mgmt),
  'Management has no second therapist list — HR typed e-mail addresses into it and nothing was ever sent',
)
ok(!/'therapists'/.test(mgmt), '…and no tab for one')

const setup = code('src/corporate/Setup.tsx')
ok(
  /<CompanyTherapists/.test(setup),
  'the setup wizard offers the real mechanism: an activation code the clinician redeems',
)
ok(
  !/Send invite/.test(setup) && !/Invitation sent/.test(setup),
  '…and no longer says an invitation was sent, because none was',
)

ok(
  !/accepted your invitation/.test(code('src/corporate/data.ts')),
  'and no notification claims a therapist accepted an invitation that was never sent',
)

/* The dictionary went with them. A key nothing calls is a sentence waiting
   for somebody to put a screen back in front of it. */
const dict = read('src/i18n/corporate.ts')
for (const gone of ['Send invite', 'Invitation sent', 'Invite therapist', 'Therapists in your convention', 'Therapists invited']) {
  ok(!dict.includes(`'${gone}'`), `the dictionary no longer carries "${gone}"`)
}

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
