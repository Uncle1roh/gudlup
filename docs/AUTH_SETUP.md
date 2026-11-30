# Auth setup (email + password)

Good Loop uses Supabase Auth. With no Supabase env vars set, the app runs on the
in-memory mock and **shows no login screen** — exactly as before. Auth turns on
automatically once you point the app at a real Supabase project.

## What it does

- **B2C** (`/`) — a consumer signs up / signs in, and a `profiles` row with role
  `b2c_user` is created. Their sessions are scoped to that profile.
- **B2B** (`/#therapist`) — a clinician signs up with name + CRP. A `profiles`
  row (role `therapist`) **and** a `therapists` row (status `pending`) are
  created. Approval is a privileged step done from the Supabase dashboard.
- **Studio** (`/#studio`) — left ungated; it's an internal authoring tool.
- Auth and the data layer share **one** Supabase client, so a single sign-in
  authenticates every query.

## Turn it on

1. Create a project at supabase.com.
2. SQL editor → run **`docs/DATA_MODEL.sql`**, then **`docs/AUTH_POLICIES.sql`**.
   The second file is required — without it, sign-up and profile lookups are
   blocked by row-level security.
3. **Auth → Providers → Email**: keep *Email* enabled and turn **Confirm email
   OFF** while testing. (With confirmation on, sign-up returns no session and the
   profile row can't be created — the app surfaces a clear error if this happens.)
4. Project settings → API: copy the **Project URL** and the **anon public** key.
5. Copy `.env.example` → `.env.local` and set:
   ```
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR-ANON-KEY
   ```
6. `npm run dev`. You'll now get a sign-in screen on the consumer and clinician
   routes. Create an account to proceed.

## The e-mails Supabase sends, and the two things wrong with them

Reported by a PO, both of them true and neither of them in this repository:

> The email to reset password arrives with a title **Supabase Auth**. I think
> it should be Good Loop, to make it clear with people receiving it. The link
> doesn't work and keeps on giving the same mistake as before.

Password recovery, e-mail confirmation and the magic link are sent **by
Supabase**, not by this app. Nothing in the code decides what they say or
where they point — `auth.resetPassword()` asks Supabase to send its own
template. So both of these are dashboard settings, and both have to be set
per project (production, staging and demo are three projects).

### 1. "Supabase Auth" in the sender and the subject

Two different fields, and the reported one is the first:

- **Project settings → Authentication → SMTP Settings**. Until a real SMTP
  server is configured, Supabase sends from its own shared address with the
  sender name **Supabase Auth**, which is what the PO saw. The built-in
  sender also has a hard rate limit (a handful of mails an hour) and is not
  meant for real users. Set:
  - *Sender name*: `goodloop`
  - *Sender email*: an address on a domain whose DNS you control, so SPF and
    DKIM can be set — a recovery mail that lands in spam is a recovery mail
    that did not arrive. Resend, Postmark, SES and Mailgun all work; the
    credentials go in these fields and nowhere in this repository.
- **Authentication → Emails → Templates → Reset password**. The *Subject*
  field is separate from the sender name; set it to something a person
  recognises, in the language the person reads. Supabase sends ONE template
  per project, so a bilingual product has to choose: either a subject that
  works in both (`goodloop — reset your password / redefinir a sua senha`)
  or a short bilingual body. There is no per-user locale in these templates.

### 2. The link in the mail does not work

The link Supabase builds points at the **Site URL**, and it is only accepted
if it matches one of the **Redirect URLs**. Both are in **Authentication →
URL Configuration**:

- **Site URL** → the public address of the app, the same value as
  `VITE_PUBLIC_APP_URL` (see `docs/ENVIRONMENTS.md`).
- **Redirect URLs** → add every address the app is really opened on. The app
  routes on the hash and reads the recovery token from it, so the entries are
  the origin and a wildcard path:
  ```
  https://goodloop.com.br/**
  http://localhost:5173/**
  ```
  A preview deployment has its own origin, so a link generated from a preview
  will not open on production and vice versa — which is the same confusion
  the invitations had before `VITE_PUBLIC_APP_URL` existed.

**What the app does with the link once it works.** It arrives as
`#access_token=…&type=recovery`; `App.tsx` recognises that hash and opens
`auth/NewPassword.tsx`, which sets the new password and then clears the
token out of the address bar. If the link opens the app but nothing happens,
the hash was stripped on the way — some mail clients and link-wrappers drop
a fragment — and the Redirect URL list is the first thing to check.

**Confirm email is OFF while testing** (step 3 above). Turning it on changes
the sign-up flow: Supabase returns no session, so the profile row cannot be
created in the same breath, and that needs its own pass before it is switched
on in production.

## Notes

- A brand-new clinician sees an **empty roster** in Supabase mode — the demo
  patients live only in the mock. That's expected: it's a real, empty account.
- To approve a clinician: Supabase dashboard → table editor → `therapists` →
  set `status` to `approved` (there's deliberately no client-side control for
  this).
- Magic-link or OAuth can be swapped in later with no data-model change — the
  `profiles.auth_uid` mapping stays the same.
- Sign-out lives in the B2C **Profile** tab and the B2B top bar (both hidden in
  mock mode).
