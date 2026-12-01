/* ============================================================================
   Two controls nobody could read

   Both from the same walkthrough, and both the same complaint: a control
   that works and does not say what it is.

     · THE THREE LENGTHS on a protocol screen. "It's really not intuitive
       that to proceed you should click on one of the 3 buttons. The buttons
       are small, they are pale and almost transparent, it seems as if it
       wanted to show that the option is not present, like when a button is
       very pale." They were wearing this app's costume for an UNSELECTED
       FILTER, because the surface never got the rule the Studio skin has had
       since they stopped being filters — `.chip--start` fell through to
       `.gl-root .chip`.

     · THE TWO ROUND BUTTONS beside play. "I'm just thinking whether the
       buttons − and + left and right of the play are clear about what they
       should achieve." A bare − and a bare + name no quantity: skip, speed
       and loudness are all plausible readings, and the only thing on the
       screen that said volume was an `aria-label`.

   Whether a slider is better, and whether a skip-forward should exist at
   all, is the POs' and Giampiero's decision — and a skip is the same hole in
   the Loops economy their own rule of 2026-11-06 closed. What is asserted
   here is only that the two controls say what they do.

   Run: npx esbuild tools/test-controls-read.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/cr.cjs \
        && node <tmp>/cr.cjs                                                */

import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

const shell = readFileSync('src/ui2/shell.css', 'utf8')
const session = readFileSync('src/selfuse/Session.tsx', 'utf8')
const icons = readFileSync('src/selfuse/icons.tsx', 'utf8')
const base = readFileSync('src/index.css', 'utf8')

/* --------------------------------------------- a length is the start ---- */
console.log('\n--- the three lengths ---')

const iChip = shell.indexOf('.gl-root .chip {')
const iStart = shell.indexOf('.gl-root .chip--start {')
ok(iChip > 0, 'the base chip is in this sheet')
ok(iStart > 0, 'and the starting chip now is too')
/* Same specificity (0,2,0): at equal weight the LATER rule wins, so an
   override written above the base rule would do nothing at all. */
ok(iStart > iChip, '…AFTER it, or at equal specificity it would be ignored')

const start = shell.slice(iStart, shell.indexOf('.gl-root .chip--start:active'))
ok(/background: #faf8df/.test(start), 'it is filled, not frosted')
ok(/border-color: transparent/.test(start), '…with no hairline, which is what an unchosen filter wears')
ok(/backdrop-filter: none/.test(start), '…and no blur behind an opaque fill')
ok(/min-height: 62px/.test(start), 'it is big enough to be the obvious next thing')
ok(/font-size: 17px/.test(start), '…and so is its label')
ok(/box-shadow: 0 10px 26px/.test(start), 'and it lifts off the photograph')

ok(
  /\.gl-root \.sess-full__label \{ font-size: 15px; font-weight: 600;/.test(shell),
  'the line that introduces them is no longer lighter than the body copy above it',
)

/* ------------------------------------------------------- the volume ----- */
console.log('\n--- the two buttons beside play ---')

ok(/volumeDown' \| 'volumeUp/.test(icons) || /'volumeDown' \| 'volumeUp'/.test(icons), 'there are speaker icons')
ok(/volumeDown: \(</.test(icons) && /volumeUp: \(</.test(icons), '…and both are drawn')

ok(/<Icon name="volumeDown" size=\{22\} \/>/.test(session), 'the quieter button is a speaker')
ok(/<Icon name="volumeUp" size=\{22\} \/>/.test(session), 'the louder one is a speaker with waves')
ok(!/\n              −\n/.test(session), 'the bare minus sign is gone')
ok(!/\n              \+\n/.test(session), 'and so is the bare plus')
ok(/title=\{t\('Volume down'\)\}/.test(session), 'and a pointer gets the words too')
ok(/title=\{t\('Volume up'\)\}/.test(session), '…on both')

ok(/hud__vol/.test(session), 'the level shows itself when it moves')
ok(/Math\.round\(volume \* 100\)/.test(session), '…as a number a person can act on')
ok(/setTimeout\(\(\) => setVolShown\(false\), 1600\)/.test(session), '…and then gets out of the way')
ok(/clearTimeout\(volTimer\.current\)/.test(session), 'and the timer is cleared on unmount')
ok(/\.hud__vol \{/.test(base) && /\.hud__vol\.is-on \{ opacity: 1; \}/.test(base), 'it has a style, and it fades')

/* The decision that is NOT reopened here: the position bar stays a readout.
   A skip-forward is the same hole by another name — 96 taps instead of one
   drag. */
console.log('\n--- and nothing became seekable ---')
ok(/hud__seek is-fixed/.test(session), 'the position bar is still fixed')
/* Comments quote what they explain — the note above `toggle()` names
   `onSeekRequest` to say it is NOT passed — so this one reads the code. */
const sessionCode = session.replace(/\/\*[\s\S]*?\*\//g, '')
ok(!/onSeekRequest/.test(sessionCode), '…and the lock screen is still offered no seek handler')

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
