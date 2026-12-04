# Good Loop — working rules

## Stack

Vite + React 18 + TypeScript (strict), custom CSS, Supabase (São Paulo),
ElevenLabs TTS, Vercel (hash routing — no SPA rewrite config needed).

## Hard rules

- NEVER extract or reference `goodloop-admin-slice` — superseded snapshot.
- `tsc --noEmit` must pass before any commit. Vite prod build must succeed.
- Keep `package-lock.json` in sync: run `npm install` after any dep change.
- Supabase schema changes require `notify pgrst, 'reload schema';` in setup.sql.
- Default UI locale is Italian. DASS-21 items stay in English (pending
  validated clinical translations).
- Good Loop is a MITIGATION tool only. Never imply psychosocial risk
  assessment or employer risk-register output.
- NR-1 reporting: aggregates only, k-anonymity suppression. No individual
  records reach the client (NR-1 + LGPD requirement).
- Publishing or editing ONE time signature (6/12/24 min) of a protocol must
  never disturb the others — their timeline, Studio session and attached audio.
  Read per-duration material through `plainFor` / `studioFor` / `mergedPlain`,
  never the legacy `plain` / `studio` fields. See `docs/PROTOCOL_CATALOG.md`.
- `title` is the CLINICAL name; `publicTitle` is the non-therapeutic one a
  person reads. Patient-facing screens print `patientTitle()`. Tags are
  editorial only — never a clinical claim, never a routing decision.
- An EMPLOYEE account needs a company code AND an address that company
  approved. Closed for the pilot in `src/auth/signupPolicy.ts`, enforced by
  supabase/48; the form and the trigger move together. Accounts that
  already exist are never swept.
- The app reads the catalogue WITHOUT its authoring material: no PLAIN
  timeline, Studio session, asset map, datasheet or spec document reaches
  a person's device. `listProtocols` sends the columns the screens print;
  the console uses `listProtocolsFull` and `findProtocol`. Rows read light
  are marked `light` and `saveProtocol` REFUSES them — a catalog write is a
  full-row upsert, so saving one would delete the material it never
  carried.
- WHICH CONTRACT a company is on lives on its own row
  (`companies.convention_type`, supabase/47) and the commercial console sets
  it. `conventionFor` is the resolver: the row decides professional support,
  and the built-in registry plus `VITE_COMPANY_CONVENTIONS` only supply the
  EAP and the term for a pilot with no row. A row that cannot be read is NOT
  an answer — it leaves the registry standing, never takes a plan away.
- A company can buy Good Loop WITHOUT the therapist module. Its employees get
  the audio library alone: no Terapia stop, no Percurso stop, and no
  Terapeutas panel in the employer console. What the product has to say about
  professional support is said once, in Perfil. The exception is a person a
  clinician connected from their own console — a link in use never loses its
  stops, whatever the company contract later says.
- A CLINICIAN REGISTERS ONCE, AT THE DOOR (owner, 2026-12-03). The register,
  the number, its region, the GLCP number and the certificate are asked on the
  sign-up form, beside the name and the address — not on a screen behind it
  that asked for both again. `workspace/Onboarding.tsx` (TH-ON-1) is the way
  back for an account that arrives with no document, never a step on the way
  in, and it asks for nothing the product already has. A credential step that
  fails never undoes the account.
- WHAT A COMPANY READS ABOUT ITS OWN CLINICIANS goes through
  `hr_company_therapists()` and `hr_therapist_activation_codes()`
  (supabase/50). HR may not read `profiles` or `therapists` and never will —
  an employer has no business in either — so joining them is how that panel
  came to be empty while the codes beside it were not. Never widen a policy to
  draw a screen.
- AN ACTIVATION CODE IS REFUSED, AND LEFT UNUSED, for a clinician already on
  that company's list (`ALREADY_ON_LIST`). The pair is the key, so a second
  code never made a second row — it only burned a code and read, on the
  company's own screen, as the same person registering twice. The clinician's
  own code, re-entered, stays idempotent.
- A COMPANY CODE's stem is up to 18 characters and may carry hyphens between
  its parts; the YEAR anchors the shape, never the first hyphen. It was the
  first word of the name and 8 characters, which is where a naming of ours
  stopped fitting.
- A THERAPIST IS AVAILABLE TO THE COMPANY THAT REGISTERED THEM AND TO NOBODY
  ELSE (owner, 2026-12-02). The contract comes first; we approve the
  clinician's credentials; the company issues an activation code, which the
  clinician redeems in their own console, at any time after the contract is
  signed. An employer never adds a name itself. `public_therapists()`,
  `redeem_therapist_code` and the appointments trigger (supabase/49) all read
  that one list — a company that has registered nobody offers nobody, and
  another customer's clinician is never a fallback. All three step aside for
  a pair already in care: a treatment in progress is never ended by a
  contract change.
- The company dashboard shows only what the platform can COUNT. Every
  figure on it used to be generated from the licence count and a hash of
  the company id; that path is `demoAggregates` and is reachable only
  while a demo is being given. Anything with no aggregate behind it says
  “not enough data yet” — never a number, never a chart from an empty array.
- A SQL PROOF PINS THE ECONOMY IT ASSUMES, and never encodes which months
  have ENDED. challenges, geo_privacy and economy_parity each took
  `points_per_completed_session` from the schema default, so setting it to 0
  on 2026-11-02 ("a minute is a Loop") broke all three without touching a
  line of theirs — a 12-minute session went from 22 points to 12 and every
  collective threshold fell out of reach. The same day, an unfinished
  session stopped earning anything, which took a fourth assertion with it.
  And Capital da calma goes to the first city of EVERY ended month, so its
  answer grew by a city on 1 November while the proof still expected
  October to be running. Pin the settings; name the month.
- A STATUS AND AN ADDRESS ARE NOT SELF-SERVICE (supabase/51). A clinician's
  own INSERT must be `pending`, because the policy that asked only for the id
  let an account make itself an APPROVED therapist and read every company's
  session requests. `profiles.email` is bound to auth.users by
  `profiles_bind_email`, because both roster guards judge that column and a
  colleague's approved address, typed into it, opened the closed pilot.
  A CLINICIAN HOLDS THE RECORD OF A PERSON WHO ASKED FOR THEM, and
  `b2c_profile_id` on `patients` says who asked: the person connected
  themselves with the clinician's code, booked a time in that clinician's
  agenda, or opened a session request the clinician may read. "Only the
  caller's own id" was this guard's first draft and it was wrong — it refused
  `patientForAppointment`, whose call site swallows the error, so the plan,
  the prescriptions and the notes silently had nowhere to live. A rule that
  closes a hole is not finished until the legitimate path is PROVED, which is
  what block 3 of the proof now does on both sides. `is_hr()`, `is_sales()` and
  `is_approved_therapist()` all honour `active`, as `is_admin()` has since 44.
- AN INTERNAL HELPER IS NOT AN API. A SECURITY DEFINER function that takes a
  user id and checks no caller is reachable over /rest/v1/rpc unless EXECUTE
  is revoked from `anon, authenticated` — NOT from `public`, which on Supabase
  is not where the grant lives. Ten of them answered anybody: one returned a
  named person's minutes, another paid out a challenge reward. Revoke from
  both client roles beside every such definition, and add the function to
  `supabase/tests/privilege_escalation.sql`, which asserts the whole surface.
- WHAT setup.sql IS FOR. It is the file a new project is built from, so every
  numbered script's effect belongs in it — `docs/ENVIRONMENTS.md` promises
  exactly that. Scripts 41, 42 and 44 are NOT in it today, which means an
  environment built as documented still lets a signed-in account PATCH its own
  role to `admin`, and re-running setup.sql on a hardened database puts
  `is_admin()` back to ignoring `active`. Mirror a script into setup.sql in
  the same commit that writes it.

## Audio engine

- PLAIN Timeline Excel is the canonical protocol format: one row per clip,
  six track types (Soundscape, Music, Binaural, Bilateral, Solfeggio, Voice).
- `volume_db` is literal gain, −60…+12 dB, audio-taper faders. Source
  normalization is upstream (POs), not in the engine.
- Crossfades are real clip overlaps with equal-power sin/cos ramps.
- Signal order: EQ → calibration → fades.
- Music assets −18 LUFS, soundscapes −24 LUFS. Master to −16 LUFS with
  −1 dBTP true-peak limiter (BS.1770-4).
- Music/soundscape drawn randomly from tagged asset pools, not fixed phase maps.
- Excel `fx` column activates the Studio rack (eco / riverbero / coro /
  saturazione / filtro) per track; `sequenza` places a non-uniform loop.
  Grammar in `docs/EXCEL_FX.md`.
- Breathing pacer is retired — all protocols are voice-guided.
- In `assets/heartbeat` and `assets/bowl` the FILENAME decides which pool a
  file joins, not the folder — the live library keeps every singing bowl in
  the heartbeat folder (`specialKind` in `src/admin/assets.ts`).

## Voices

Nine archetypes; the live list is the connected account's own voices
(`src/tts/voiceCatalog.ts`). Defaults: ITA Maternal (primary) and ITA Paternal
(secondary), read from the registry — never hard-coded ids.

The ElevenLabs account is ONE and fixed in the code: `ACTIVE_ACCOUNT_ID` in
`src/tts/voiceAccounts.ts` (goodloop — Giovanni Bartegno). Never point the
engine at another workspace, and never hard-code an id of the legacy account:
its ids stay in the registry only so old protocols resolve to their twins.

## Style

Terse. Edit files directly — no diffs or patch proposals. Ask only when a
fact genuinely can't be inferred.
