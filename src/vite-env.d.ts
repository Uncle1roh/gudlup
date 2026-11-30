/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** '1' only in the commercial team's demo build: hands out a company code and a therapist. */
  readonly VITE_DEMO_FIXTURES?: string
  /** Spoken language of the protocol voice lines (BCP-47). See tts/settings.ts. */
  readonly VITE_TTS_LANG?: string
  readonly VITE_AZURE_TTS_KEY?: string
  readonly VITE_AZURE_TTS_REGION?: string
  readonly VITE_AZURE_TTS_VOICE?: string
  /** JSON array of Convention — the company codes this deployment registers.
      See data/convention.ts, "how a code comes to exist". */
  readonly VITE_COMPANY_CONVENTIONS?: string
  /** Which deployment this is: production | staging | demo | local.
      See app/environment.ts and docs/ENVIRONMENTS.md. */
  readonly VITE_APP_ENV?: string
  /** The PUBLIC address of the app, for links that leave the platform —
      invitations, copied links, calendar files. Unset = this tab's origin,
      which on a preview build invites people to the preview. */
  readonly VITE_PUBLIC_APP_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/**
 * True in the bundle Capacitor wraps (VITE_TARGET=app), false on the web.
 *
 * A compile-time constant, not a runtime check: the branch the other target
 * does not use is dropped by the bundler instead of shipped and skipped.
 */
declare const __GL_APP__: boolean
