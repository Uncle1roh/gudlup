/* ============================================================================
   Good Loop — which environment is this?

   One question, asked from four places: the banner across the top, the
   feature switches, the seed and reset tooling, and anything that must
   refuse to run against production.

   It is answered by `VITE_APP_ENV`, set per deployment, and NOT inferred
   from the URL. Inference was the first design and it is wrong: a staging
   deployment reached through a preview URL, a production build opened on
   localhost to reproduce a bug, a custom domain pointed at the wrong
   project — every one of those guesses the answer, and the guess is silent.
   A deployment says what it is.

   THE DEFAULT IS THE DANGEROUS PART. An unset variable has to resolve to
   something, and the two candidates fail in opposite directions: default to
   production and a forgotten variable makes staging look like the real
   thing; default to staging and the real thing wears a STAGING banner in
   front of a client.

   The rule here: with no database configured it is `local` — that is a
   developer machine or a preview build with no secrets, and it is already
   running on mock data. With a database configured and no answer given, it
   is `unknown`, which wears a banner saying exactly that. An operator
   reading "ENVIRONMENT NOT DECLARED" goes and sets the variable; an
   operator reading nothing assumes production. The loud default is the
   safe one, and docs/ENVIRONMENTS.md says to set it.

   WHO THAT WARNING IS ADDRESSED TO. The first version of this showed the
   undeclared banner on every surface, and the first production deploy put a
   red "AMBIENTE NON DICHIARATO" across the login page of the real app. A
   person signing in cannot set a build variable; all that strip does is
   tell them something is broken, on the one screen that has to look like it
   works. So the undeclared warning now goes to the surfaces where somebody
   can act on it — the console, the Studio, the therapist workspace, the
   company dashboard — and to the browser console on every surface.

   A DECLARED non-production environment still shows everywhere, which is
   the whole point of declaring it: a demo to a prospect happens in the
   consumer app, and that is exactly where the DEMO strip belongs.
   ============================================================================ */

import { hasSupabaseEnv } from '../auth/supabaseClient'
import { previewing } from '../demo/flag'

export type AppEnv = 'production' | 'staging' | 'demo' | 'local' | 'unknown'

/**
 * Whether this deployment may show the fixtures that claim a RELATIONSHIP the
 * signed-in person does not have: a company, a therapist, that therapist's
 * plan and the bookable directory.
 *
 * It lives here rather than in `data/mock.ts` because it is not only the data
 * layer's business. The mock layer stops HANDING THEM OUT; the app has to
 * stop TRUSTING the ones already on the device, written there by a build
 * where the flag was on — a person who met that build keeps a therapist in
 * their browser for ever otherwise (`selfuse/SelfUseApp.tsx`, the sweep).
 */
export function demoFixturesOn(): boolean {
  /* A DEMO IS BEING GIVEN, so the demo world exists (owner, 2026-11-03).
     This used to be the build variable alone, which meant the commercial
     team needed a deployment of their own to show the product on — and
     until they had one, the walkthrough opened on an account with no
     company and no therapist, which is half the product missing. The flag
     is per-tab and only a console can set it (`demo/flag.ts`), so nothing
     here can reach a person who is not being shown a demo. */
  if (previewing()) return true
  const env = import.meta.env as ImportMetaEnv | undefined
  const v = env?.VITE_DEMO_FIXTURES
  return v === '1' || v === 'true'
}

/** The environments that are not production, in the order of how freely
    their data can be thrown away. */
export const NON_PRODUCTION: AppEnv[] = ['staging', 'demo', 'local', 'unknown']

function declared(): string {
  const raw = (import.meta.env?.VITE_APP_ENV ?? '') as string
  return raw.trim().toLowerCase()
}

let cached: AppEnv | null = null

export function appEnv(): AppEnv {
  if (cached) return cached
  const d = declared()
  if (d === 'production' || d === 'prod') cached = 'production'
  else if (d === 'staging' || d === 'stage') cached = 'staging'
  else if (d === 'demo') cached = 'demo'
  else if (d === 'local' || d === 'development' || d === 'dev') cached = 'local'
  else cached = hasSupabaseEnv() ? 'unknown' : 'local'
  return cached
}

/** Tests and the preview bar need to put it back. Nothing else should. */
export function resetAppEnvCache(): void {
  cached = null
  warned = false
}

export function isProduction(): boolean {
  return appEnv() === 'production'
}

/** Whether a destructive operation — a wipe, a reseed — may run here. */
export function mayDestroyData(): boolean {
  const e = appEnv()
  return e === 'staging' || e === 'demo' || e === 'local'
}

/** The word in the banner. English source strings; the banner translates. */
export function envLabel(e: AppEnv = appEnv()): string {
  switch (e) {
    case 'staging': return 'STAGING'
    case 'demo': return 'DEMO'
    case 'local': return 'LOCAL'
    case 'unknown': return 'ENVIRONMENT NOT DECLARED'
    case 'production': return 'PRODUCTION'
  }
}

/** The sentence under the word. */
export function envNote(e: AppEnv = appEnv()): string {
  switch (e) {
    case 'staging': return 'Test environment. Nothing here is real and everything can be wiped.'
    case 'demo': return 'Demonstration environment with fictional data. Not a real company.'
    case 'local': return 'No database connected — this is mock data that resets when the page reloads.'
    case 'unknown': return 'VITE_APP_ENV is not set on this deployment. Treat the data as real until someone says otherwise.'
    case 'production': return ''
  }
}

/** Where the banner would be drawn. The console, the Studio, the therapist
    workspace and the company dashboard are `team`; the app a person signs
    into is `public`. */
export type Surface = 'team' | 'public'

/**
 * Production shows nothing: a banner that is always there is a banner
 * nobody reads, and the one state that must be unmistakable is the one
 * where the data is NOT real.
 *
 * `unknown` is not that state — it is the state of not knowing, and the
 * person who can end it is on a team surface. See the header.
 */
export function showsBanner(e: AppEnv = appEnv(), surface: Surface = 'team'): boolean {
  if (e === 'production') return false
  if (e === 'unknown') return surface === 'team'
  return true
}

/**
 * Say it once in the browser console, on every surface.
 *
 * The strip is gone from the public app, so this is what is left for
 * whoever opens devtools on a deployment that never declared itself — and
 * it costs nothing on a deployment that did.
 */
let warned = false
export function warnIfUndeclared(): void {
  if (warned || appEnv() !== 'unknown') return
  warned = true
  console.warn(
    `[goodloop] VITE_APP_ENV is not set on this deployment (database ${databaseRef() ?? 'none'}). ` +
    'Set it to production, staging or demo — see docs/ENVIRONMENTS.md.',
  )
}

/** Which Supabase project this build points at, for the banner's tooltip and
    for the tooling's "you are about to change X" confirmations. Just the
    project ref, never the key. */
export function databaseRef(): string | null {
  const url = (import.meta.env?.VITE_SUPABASE_URL ?? '') as string
  if (!url) return null
  const m = url.match(/^https?:\/\/([a-z0-9]+)\./i)
  return m ? m[1] : url.replace(/^https?:\/\//, '').split('/')[0]
}

/* ------------------------------------------- the address to send people ---

   WHICH ADDRESS GOES IN AN INVITATION. Every link the platform puts in
   something a person will receive — the employee invitation, the company
   one, the therapist's code — was built from `window.location.origin`, which
   is the address of the deployment the SENDER happened to be working on. HR
   opening the dashboard on a preview build copied an invitation pointing at
   that preview; the employee who received it created their account on a
   build that may be gone next week, against whichever database it was wired
   to. The link has to name the real app, not the tab it was copied from.

   So it is a deployment fact, like `VITE_APP_ENV`, and not a guess: set
   `VITE_PUBLIC_APP_URL` to the public address of the app (see
   docs/ENVIRONMENTS.md). With nothing set the current origin is used, which
   is right on a developer machine and the thing to fix on anything else —
   `canonicalAppUrl()` answers whether it was set, so the screens that copy
   invitations can say so instead of quietly sending a preview link. */

/**
 * Normalise a base so a caller can append `?code=…` straight onto it.
 *
 * A directory keeps its trailing slash and a file keeps its name:
 * `https://x` → `https://x/`, `https://x/app` → `https://x/app/`, and
 * `https://x/index.html` is left alone. Without this the invitation link was
 * being assembled by string concatenation and came out as either
 * `https://x?code=…` (no path at all) or `https://x/index.html/?code=…`
 * (a directory that does not exist).
 */
function asBase(origin: string, pathname: string): string {
  const path = pathname.replace(/\/+$/, '')
  const last = path.split('/').pop() ?? ''
  /* A last segment with a dot in it is a file, and a file takes the query
     directly. Anything else is a directory and gets its slash back. */
  return last.includes('.') ? `${origin}${path}` : `${origin}${path}/`
}

/** The configured public address, or null when none is set. */
export function canonicalAppUrl(): string | null {
  const raw = ((import.meta.env?.VITE_PUBLIC_APP_URL ?? '') as string).trim()
  if (!raw) return null
  /* A bare host is a configuration mistake worth absorbing rather than
     shipping: `goodloop.com.br/#entrar` is not a link anything can open. */
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try {
    /* The query and the hash of whatever was configured are dropped: the
       callers add their own (`auth/invite.ts` puts the code in the query and
       `#entrar` after it), and two of either is not a URL. */
    const u = new URL(withScheme)
    return asBase(u.origin, u.pathname)
  } catch {
    return null
  }
}

/**
 * The address to write into an invitation, a copied link or a calendar file.
 * Always ends in a `/` or a filename, so `${publicAppUrl()}?code=…` is a URL.
 *
 * Falls back to this tab's own origin so nothing is ever blank — but a
 * caller showing the link to an operator should say which of the two it got,
 * and `canonicalAppUrl()` is how it knows.
 */
export function publicAppUrl(): string {
  const set = canonicalAppUrl()
  if (set) return set
  try {
    return asBase(window.location.origin, window.location.pathname)
  } catch {
    return ''
  }
}
