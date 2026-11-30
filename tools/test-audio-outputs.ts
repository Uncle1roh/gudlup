/* ============================================================================
   When the headphone check has to run again (src/lib/audioOutputs.ts)

   The check ran before EVERY session, with a good reason written on
   2026-11-03: "the headphones are not the same headphones." The PO who
   walked the app through reported what that costs in practice — three taps
   in front of every single session — and the owner's answer keeps both
   halves: once per device, and again when the output really changes.

   So this is not a revert. What is asserted here is the second half, which
   is the whole reason the first half is safe:

     · a pass is remembered WITH the outputs it passed on;
     · an output appearing or disappearing brings the check back;
     · and "the browser would not tell us" NEVER counts as a change, because
       a check demanded on every session by a browser that cannot answer is
       exactly the behaviour being ended.

   Run: npx esbuild tools/test-audio-outputs.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/ao.cjs \
        && node <tmp>/ao.cjs                                                */

import {
  UNKNOWN_OUTPUTS, needsStereoCheck, outputsChanged, type StereoPass,
} from '../src/lib/audioOutputs'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

const T0 = Date.UTC(2026, 10, 1, 9, 0, 0)
const LATER = T0 + 3_600_000
const WIRED = '2:default,speaker-1'
const BT = '3:bt-9a,default,speaker-1'

/* ----------------------------------------------- did the output change? -- */
console.log('\n--- comparing outputs ---')

ok(!outputsChanged(WIRED, WIRED), 'the same outputs are not a change')
ok(outputsChanged(WIRED, BT), 'a different set is a change')
ok(!outputsChanged(null, WIRED), 'nothing to compare against is not a change')
ok(!outputsChanged(undefined, WIRED), '…nor is an absent record')
/* The two that matter most. A browser that will not answer must not put the
   check back in front of every session. */
ok(!outputsChanged(UNKNOWN_OUTPUTS, WIRED), 'a pass with no fingerprint is not a change')
ok(!outputsChanged(WIRED, UNKNOWN_OUTPUTS), 'and a reading we could not take is not a change')
ok(!outputsChanged(UNKNOWN_OUTPUTS, UNKNOWN_OUTPUTS), 'unknown against unknown is not a change')

/* --------------------------------------------------- is the check due? --- */
console.log('\n--- when the check runs ---')

const never: StereoPass = { checkedAt: null }
ok(needsStereoCheck(never, WIRED), 'never checked on this device: it runs')
ok(needsStereoCheck(never, UNKNOWN_OUTPUTS), '…even where the outputs cannot be read')

const passed: StereoPass = { checkedAt: T0, outputs: WIRED, outputsMovedAt: null }
ok(!needsStereoCheck(passed, WIRED), 'passed, same headphones: it does NOT run — which is the point')
ok(needsStereoCheck(passed, BT), 'passed, different headphones: it runs again')
ok(
  !needsStereoCheck(passed, UNKNOWN_OUTPUTS),
  'passed, and the browser has stopped answering: it does not run',
)

/* The event. It is the only half that catches a swap WHILE the app is open,
   and the only half iOS Safari may give at all. */
ok(
  needsStereoCheck({ checkedAt: T0, outputs: WIRED, outputsMovedAt: LATER }, WIRED),
  'an output appeared or disappeared after the pass: it runs, even with the same fingerprint',
)
ok(
  !needsStereoCheck({ checkedAt: LATER, outputs: WIRED, outputsMovedAt: T0 }, WIRED),
  '…but a move from BEFORE the pass is already accounted for',
)

/* Asked for by hand, from the pre-session card. Detection cannot be perfect,
   so a person who knows they changed headphones can always say so. */
ok(needsStereoCheck(passed, WIRED, true), 'the person asked: it runs, whatever the device says')

/* ---- a pass with no fingerprint at all ---------------------------------
   A device that passed the check before this file existed, or one whose
   browser never answered. It must settle into "do not ask again" rather
   than asking for ever. */
ok(
  !needsStereoCheck({ checkedAt: T0, outputs: null }, WIRED),
  'a pass recorded before fingerprints existed is still a pass',
)
ok(
  !needsStereoCheck({ checkedAt: T0, outputs: UNKNOWN_OUTPUTS }, BT),
  'and a pass on a browser that would not say is not re-asked on every reading',
)

/* ---- the wiring, read from the source --------------------------------- */
console.log('\n--- the wiring ---')

const { readFileSync } = await import('node:fs')
const app = readFileSync('src/selfuse/SelfUseApp.tsx', 'utf8')
ok(/stereoNeeded=\{stereoNeeded\}/.test(app), 'the app decides and the session obeys')
ok(
  /stereoOutputs: outputs/.test(app),
  'a pass records WHAT it passed with, or the next session has nothing to compare',
)
ok(
  /stereoOutputsMovedAt: null/.test(app),
  '…and clears the move, or one unplugged cable would re-ask for ever',
)
ok(
  /stereoOutputsMovedAt: Date\.now\(\)/.test(app),
  'the devicechange event is stamped rather than acted on mid-session',
)

const session = readFileSync('src/selfuse/Session.tsx', 'utf8')
ok(
  /setStage\(props\.stereoNeeded \|\| checkAgain \? 'stereo' : 'play'\)/.test(session),
  'a session with no check due goes straight to the audio',
)
ok(
  /Check my headphones/.test(session),
  'and the pre-session card can always ask for the check by hand',
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
