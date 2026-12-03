/* ============================================================================
   The clinician's first four screens

   Four things reported from one walkthrough, and they are all on the way in:

     · "The CRP number is asked already during the 2nd screen of
        registration. So i would not ask it also during the first Sign Up
        screen 'Sou terapeuta'." — and the two asked for different shapes of
        the same number, so what was typed at the door could not be checked
        by a reviewer at all.

        THE ANSWER WAS THE WRONG WAY ROUND, and the owner said so on
        2026-12-03: "na parte do registro do terapeuta temos uma tela extra
        com várias informações duplicadas, como nome, email etc. idealmente
        poderíamos eliminar essas telas seguintes e somente colocar os campos
        únicos como import de documento e crp na mesma tela do registro."

        The complaint was being asked TWICE, and the screen that survived was
        the one that also asked for the name and the address over again. So
        the number is asked ONCE, at the door, with its shape checked —
        which is what was wrong with asking it there the first time — and
        the screen behind the door is a way back for an account that arrives
        with no document, not a step on the way in.
     · "The second screen for therapists, I would put the same dark tint and
        the same woman with fire background. Now it seems to still be the
        'old' version of the app."
     · "Same for birthday, we are asking it twice." — the only other date on
        that screen was an insurance expiry with no label of its own, under a
        heading about insurance. A date field says which date it wants.
     · "no need for photo yet, since it's not even saved yet" — exactly
        right, and worse than it sounds: the photograph was a base64 data URL
        in this browser's local store. A reviewer never saw it and a person
        booking a session saw initials.

   Run: npx esbuild tools/test-therapist-door.ts --bundle --platform=node \
          --format=cjs --define:import.meta.env='{}' --outfile=<tmp>/td.cjs \
        && node <tmp>/td.cjs                                                */

import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
function ok(cond: unknown, what: string): void {
  if (cond) { pass += 1; console.log('ok  :', what) } else { fails.push(what); console.log('FAIL:', what) }
}

/** Comments quote the copy they explain, so a plain search would pass on the
    explanation of a field that is gone. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '')
}

const door = code(readFileSync('src/auth/AuthScreen.tsx', 'utf8'))
const onb = readFileSync('src/workspace/Onboarding.tsx', 'utf8')
const onbCode = code(onb)
const css = readFileSync('src/ui2/workspace2.css', 'utf8')

/* ------------------------------------------- asked once, not twice ------ */
console.log('\n--- the registration number ---')

/* ---- asked ONCE, and at the door ---------------------------------------
   The whole of a clinician's registration is on one screen: the register
   decides what the number means, the number is checked, the region is a
   field of its own, and the certificate is attached. */
ok(/CRP registration number/.test(door), 'the door asks for the registration number')
ok(/isBareRegistrationNumber\(licence\)/.test(door), '…and checks its shape, which it never used to')
ok(/CRP region/.test(door), '…beside the region, which is why the digits are asked alone')
ok(/t\('Professional body'\)/.test(door), 'the register is asked, because the number means nothing without it')
ok(/CRP_REGIONS : ORDINE_REGIONS/.test(door), '…and it chooses which list of regions applies')
ok(/setRegion\(''\)/.test(door), 'changing the register clears the region, which is a different list entirely')
ok(/t\('Professional certificate'\)/.test(door), 'the certificate is attached here')
ok(/accept="\.pdf,\.jpg,\.jpeg,\.png"/.test(door), '…as a file, and only the kinds a reviewer can read')
ok(/crp: asTherapist \? licence\.trim\(\)/.test(door), 'the number goes with the sign-up, into the credential row')
ok(/uploadCredentialDoc\(certificate\)/.test(door), 'the file is uploaded the moment there is a session to upload it under')
ok(/dp\.submitCredentials\(licence\.trim\(\), \[doc\]\)/.test(door), '…and the row is completed with the document behind the number')
/* A failed upload is a file to choose again, never an account to lose. */
ok(
  /The account was created; its credentials were not completed/.test(readFileSync('src/auth/AuthScreen.tsx', 'utf8')),
  'and a credential step that fails does not undo the account',
)
ok(
  /problems\.certificate = t\('Attach your professional certificate\.'\)/.test(door),
  'no account is created with no document behind the number',
)
/* The declaration moved with the fields it is about. `attested_at` is the
   moment somebody made a statement about themselves, so the door must not
   record one it never showed them. */
ok(/I confirm that I am registered and authorised to practise/.test(door), 'the declaration is on the door')
ok(/problems\.attested = /.test(door), '…and the button does not fire until it is ticked')
ok(/attestedAt: Date\.now\(\)/.test(door), 'and the date recorded is the moment they ticked it')
ok(
  door.indexOf('auth__declare') > door.indexOf('auth__filefield'),
  'it comes last, because a declaration is about what is written above it',
)

/* ---- and the screen behind it asks for NOTHING it already has ---------- */
ok(!/label=\{t\('Full name'\)\}/.test(onbCode), 'the professional screen no longer asks for the name')
ok(!/label=\{t\('Email'\)\}/.test(onbCode), '…nor for the address')
ok(!/form\.fullName/.test(onbCode), '…and keeps no second copy of either')
ok(!/form\.email/.test(onbCode), '…really neither')
ok(/CRP registration number/.test(onbCode), 'it still asks for the document and the number it belongs to')
ok(/isBareRegistrationNumber\(form\.licenceNumber\)/.test(onbCode), '…and still checks the shape')
ok(
  /from '\.\.\/b2b\/registers'/.test(door) && /from '\.\.\/b2b\/registers'/.test(onbCode),
  'both read the same two registers, or one would accept a region the other refuses',
)

/* ------------------------------------------------- the photograph ------- */
console.log('\n--- the profile photo is actually saved ---')

ok(/cropResize/.test(onbCode), 'the picked file is cropped and encoded like every other avatar')
ok(/dp\.setMyAvatar\(/.test(onbCode), '…and uploaded, which is what the booking screens read')
ok(!/photoDataUrl/.test(onbCode), 'the base64 data URL is gone from the form')
ok(!/readAsDataURL/.test(onbCode), '…and nothing reads the file into a string any more')
ok(/getMyAvatarUrl\(\)/.test(onbCode), 'a photograph already on the server satisfies the field')
/* AND IT IS NOT A GATE. "No need for photo yet" was right twice over: it was
   required while nothing uploaded it, so the field could not be satisfied in
   a way anybody would ever see. */
ok(!/errors\.photo = /.test(onbCode), 'and no clinician is held at the form by it')
ok(!/errors\.glcpNumber = /.test(onbCode), 'nor by a GLCP number the door has already asked for')
ok(/glcpNumber: String\(form\.glcpNumber/.test(onbCode), 'and the GLCP number reaches the server, where the reviewer is')
ok(
  /could not be saved/.test(onb),
  'and a failed upload says so instead of losing the picture silently',
)

/* ------------------------------------------------- the two dates -------- */
console.log('\n--- which date is being asked for ---')

ok(/label=\{t\('Insurance expiry date'\)\}/.test(onbCode), 'the insurance date has a label of its own')
ok(/label=\{t\('Insurer and policy number'\)\}/.test(onbCode), '…and the policy reference has another')
ok(
  !/hint=\{t\('expiry date and policy reference'\)\}/.test(onbCode),
  'the one heading over two unlabelled inputs is gone',
)
ok(!/type="date"[\s\S]{0,200}type="date"/.test(onbCode), 'and there is only one date input on the screen')

/* --------------------------------------------------- the way out -------- */
console.log('\n--- the verification screen is not a dead end ---')

const pending = onbCode.slice(onbCode.indexOf('function VerificationPending'), onbCode.indexOf('function Terms'))
ok(pending.length > 0, 'the pending screen is where this suite looks for it')
ok(/signOut\(\)/.test(pending), 'it can be left — every route came back to it and nothing offered a way out')
ok(/setSent\(true\)/.test(pending), 'an upload is acknowledged')
ok(/Document received/.test(pending), '…in words, because the screen said the same thing before and after')
ok(
  /Nothing is needed from you right now/.test(pending),
  'and while a review is merely under way, the upload is not presented as something owed',
)
ok(
  /cred\.status === 'pending' \? ' w-btn--ghost' : ' w-btn--primary'/.test(pending),
  '…which is also why it stops being the primary button',
)

/* ------------------------------------------------- the same door -------- */
console.log('\n--- the four screens stand on the door, not on the old console ---')

ok(/useBackgrounds\(\)\.landing/.test(onbCode), "the picture is the door's own, set from the commercial console")
ok(/'--w-door-photo'/.test(onbCode), '…handed to the stylesheet rather than named in it')
ok(/w-authwrap--door/.test(onbCode), 'and the wrapper says which treatment it wants')

const block = css.slice(css.indexOf('.w-authwrap--door {'))
ok(block.length > 0, 'the treatment exists')
ok(/--w-ink: #faf8df/.test(block), 'the dark token set comes with it, so every --w-* reader follows')
ok(/--w-bg: transparent/.test(block), '…and the pale ground is not painted over the photograph')
ok(/color-scheme: dark/.test(block), "the native date picker is drawn for a dark page, not a light one")
ok(
  /\.w-authwrap--door \.w-input \{[\s\S]{0,200}background: rgba\(4, 20, 14/.test(css),
  'a field is a WELL, darker than the card — both read --w-surface, so without this a form is invisible boxes',
)
ok(
  !/\.w-app \{[^}]*--w-ink: #faf8df/.test(css),
  'and the console itself is untouched: it is cream by decision',
)

console.log(`\n${pass} assertions passed.`)
if (fails.length) {
  console.log(`${fails.length} FAILED:`)
  for (const f of fails) console.log('  -', f)
  process.exit(1)
}
