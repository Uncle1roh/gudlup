/* ============================================================================
   A dropped connection is not an account with no profile

   WHAT HAPPENED, reported from a phone on a hotspot that died mid-session:

     "I was listening to a protocol and while doing so, the hotspot of the
      phone died since I received a call. I had paused the audio. When I
      pressed play again (I was disconnected from the internet) it played a
      few seconds and then it got me an error screen, something like 'Your
      account is not configured' or a Portoguese equivalent."

   Nothing was wrong with the account. The gate reads `profiles` to find out
   what an account IS, and `loadRole` returned the same answer for "there is
   no such row" and "the query failed" — so an offline tab was told it had no
   profile, had the whole app taken away from it, and was offered a button
   that DELETES the login to free the address again.

   Two things are asserted here, and the first matters more:

     1. a read that fails AFTER a good one changes nothing — the session
        survives a blip, and this screen never appears mid-session;
     2. a read that fails with nothing known says so, asks again by itself
        when the browser comes back online, and offers nothing destructive.

   Source-read, like the other gate suites: this is a React provider and a
   React gate, and what is being asserted is the shape of the decision.

   Run: npx esbuild tools/test-offline-gate.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/og.cjs \
        && node <tmp>/og.cjs                                                */

import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

const auth = readFileSync('src/auth/auth.tsx', 'utf8')
const gate = readFileSync('src/auth/AuthScreen.tsx', 'utf8')

/** The file with its comments stripped: several of the sentences below are
    QUOTED in the comments that explain them, so a plain search would pass on
    the explanation of a behaviour that is not there. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}
const authCode = code(auth)
const gateCode = code(gate)

/* ------------------------------------------- the two answers apart ------ */
console.log('\n--- "no row" and "no answer" are different answers ---')

ok(
  /reachable: boolean/.test(authCode),
  'loadRole says whether the database answered at all',
)
ok(
  /if \(error\) return \{ role: null, active: null, reachable: false \}/.test(authCode),
  'a failed query is reachable: false — not an account with no profile',
)
ok(
  /reachable: true,/.test(authCode),
  '…and a query that came back is reachable, whether or not it found a row',
)

/* ------------------------------------------ the session survives -------- */
console.log('\n--- a blip keeps what it already knew ---')

const failedBranch = authCode.slice(authCode.indexOf('if (!got.reachable)'))
ok(authCode.includes('if (!got.reachable)'), 'the failed read has a branch of its own')
ok(
  /if \(!got\.reachable\) \{[\s\S]{0,400}?return\s*\}/.test(failedBranch),
  'and it RETURNS — nothing is overwritten with null',
)
const beforeReturn = failedBranch.slice(0, failedBranch.indexOf('return'))
ok(!/setRole\(/.test(beforeReturn), 'the role it had is kept')
ok(!/setDeactivated\(/.test(beforeReturn), 'and so is whether the account is switched off')
ok(
  /setUnreachable\(role === null && createdRole\.current === null\)/.test(beforeReturn),
  'only an account that was NEVER read is called unreachable',
)

/* ------------------------------------------------ it asks again --------- */
console.log('\n--- and it asks again by itself ---')

ok(/addEventListener\('online'/.test(authCode), "the browser's own 'online' event re-reads the profile")
ok(/removeEventListener\('online'/.test(authCode), '…and the listener is removed with the effect')
ok(/retryProfile: \(\) => setRetry/.test(authCode), 'there is a Try again for the person as well')
ok(/\}, \[supa, retry\]\)/.test(authCode), 'and turning it re-runs the read')

/* ------------------------------------------------- what is on screen ---- */
console.log('\n--- what the person sees ---')

const iUnreachable = gateCode.indexOf('if (profileUnreachable)')
const iNoRole = gateCode.indexOf('if (!role)')
ok(iUnreachable > 0, 'the gate has a screen for a profile it could not read')
ok(iNoRole > 0 && iUnreachable < iNoRole, '…and it comes BEFORE the no-profile screen, which was being shown instead')

const card = gateCode.slice(iUnreachable, iNoRole)
ok(/We cannot reach goodloop/.test(card), 'it says what actually happened')
ok(/retryProfile\(\)/.test(card), 'it offers Try again')
ok(/signOut\(\)/.test(card), 'and signing out, for somebody who wants another account')
/* THE POINT. This is the screen a network error used to land on. */
ok(!/releaseAddress/.test(card), 'and NOT the button that deletes the login')
ok(!/Release this address/.test(card), '…nor any offer to free the address')

/* The real dead end keeps its own repair: an account whose profile insert
   failed is still a thing that happens, and still needs that button. */
const orphan = gateCode.slice(iNoRole)
ok(/releaseAddress/.test(orphan), 'an account that really has no profile keeps the way to release its address')

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
