-- ============================================================================
-- 51 · A STATUS AND AN ADDRESS ARE NOT SELF-SERVICE
--
-- Run this in the Supabase SQL editor, after 49 and 50.
--
-- Found by an audit of the whole schema on 2026-12-03 and each one verified
-- against the file before being written here. Every fix below closes a hole
-- that let a self-registered account become something it is not. None of them
-- changes a product rule, removes a column or touches a row: they are all
-- policies, grants and guards.
--
-- What was open, in the order it mattered:
--
--  1. A clinician could insert their OWN therapists row already `approved`.
--     The comment above the policy says, in the file, that status "must never
--     be self-served" — and the INSERT policy asked only for the id. An
--     approved therapist reads every company's session_requests and every
--     protocol row, and `professional_card()` showed them as verified.
--
--  2. The closed pilot trusted an email the CLIENT writes. Both roster guards
--     passed `new.email` to company_email_status(), and nothing bound
--     profiles.email to the identity that signed in. Sign up with your own
--     mailbox, insert the profile carrying a colleague's approved address plus
--     the company code, and the gate is open.
--
--  3. Any account could make ANY person its patient: the policy on `patients`
--     constrained therapist_id and said nothing about b2c_profile_id. From
--     there the same account wrote that person's sharing consent itself and
--     read their self-use sessions — protocol codes and VAS scores included.
--
--  4. HR could add a clinician to its own list with no activation code, which
--     is the one thing CLAUDE.md says an employer never does.
--
--  5. Every approved clinician read EVERY company's session requests — name,
--     email and the free-text note — against the rule in supabase/49.
--
--  6. The appointment company rule was checked `before insert` only, so the
--     therapist_id could be PATCHed afterwards to any other clinician.
--
--  7. `is_hr()` and `is_sales()` ignored `profiles.active`, so an account
--     switched off in the console kept full REST access. Script 44 fixed
--     exactly this for `is_admin()` and these two were left behind.
--
--  8. Ten SECURITY DEFINER helpers revoked EXECUTE from `public` but not from
--     `anon, authenticated`, which on Supabase is where the grant actually
--     lives. `gam_user_metrics` returned a named person's minutes and night
--     sessions; `gam_pathway_challenge_progress` paid out a reward, so a
--     person could mint Loops. Their siblings credit_session() and gam_award()
--     carry the second revoke; these did not.
--
-- Not in this script, because each needs a decision from you — they are in
-- the report, not here: the `protocol-audio` bucket being public, `hr_admin`
-- being self-service with the employee's own company code, `nr1_report()`
-- ignoring hr_min_cohort, and the authoring columns on `protocols`.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. The address a profile carries is the one that signed in
--
-- `profiles.email` is what both roster guards judge, so it cannot be a free
-- text field the client fills in. This binds it to auth.users, which is the
-- only address the person actually proved they hold.
--
-- The trigger is named to sort FIRST: Postgres fires BEFORE row triggers in
-- alphabetical order, and `profiles_bind_email` has to run before
-- `profiles_company_roster_guard` and `profiles_require_company` read the
-- column. Two deliberate ways past it, the same two those guards already
-- honour: the service role seeding a project (no auth.uid()), and a Good Loop
-- admin provisioning an account by hand.
-- ---------------------------------------------------------------------------
create or replace function profiles_bind_email() returns trigger
  language plpgsql security definer set search_path = public as $$
declare
  v_signed_in text;
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then
    return new;
  end if;
  select u.email into v_signed_in from auth.users u where u.id = auth.uid();
  if v_signed_in is null then return new; end if;
  new.email := lower(v_signed_in);
  return new;
end $$;
drop trigger if exists profiles_bind_email on profiles;
create trigger profiles_bind_email
  before insert or update on profiles
  for each row execute function profiles_bind_email();

-- ---------------------------------------------------------------------------
-- 2. A clinician registers as PENDING, and nothing else
--
-- `submit_credentials()` is SECURITY DEFINER and owns the approved path, so
-- it is unaffected: the owner of a table is not subject to its policies.
-- `status` has a default of 'pending' and a policy's WITH CHECK is evaluated
-- after defaults, so the ordinary sign-up — which sends no status at all —
-- still passes.
-- ---------------------------------------------------------------------------
drop policy if exists therapists_insert_own on therapists;
create policy therapists_insert_own on therapists
  for insert with check (
    id = current_profile()
    and status = 'pending'
    and approved_at is null
    and decided_at is null
  );

-- ---------------------------------------------------------------------------
-- 3. A clinician holds the record of a person who ASKED for them
--
-- The attack: the policy on `patients` constrained therapist_id and said
-- nothing about b2c_profile_id, so any account could point that column at any
-- person, write that person's sharing consent itself, and read their self-use
-- sessions — protocol codes and VAS scores included.
--
-- But "only your own id" is the wrong rule, and the first draft of this guard
-- used it: it refused the two places where a CLINICIAN legitimately writes
-- somebody else's id, and one of them is live. Proved on a probe database —
--   * `patientForAppointment` (supabase.ts:625): the person books, then the
--     clinician opens the booking and the record is created. The call site
--     swallows its error, so this failed SILENTLY and the plan, the
--     prescriptions and the notes simply had nowhere to live.
--   * `acceptSessionRequest` (supabase.ts:840): the person asks for a
--     session, a clinician accepts, the record carries their id.
--
-- So the question is not whose id it is. It is whether that person asked for
-- this clinician, and there are exactly three ways they can have:
--   1. they connected themselves with the clinician's code
--      (`redeem_therapist_code()` writes b2c_profile_id = themselves),
--   2. they booked a time in this clinician's agenda,
--   3. they opened a session request this clinician is allowed to read — the
--      same company scope as `sr_therapist_read` in section 5.
-- Anything else is the attack, and still raises.
--
-- A clinician's own private patient, with no Good Loop account behind it,
-- keeps working: b2c_profile_id stays null.
-- ---------------------------------------------------------------------------
create or replace function patients_link_is_the_persons_own() returns trigger
  language plpgsql security definer set search_path = public as $$
declare
  v_me uuid;
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if tg_op = 'UPDATE' and new.b2c_profile_id is not distinct from old.b2c_profile_id then
    return new;
  end if;
  if new.b2c_profile_id is null then return new; end if;
  v_me := current_profile();

  -- The person connecting THEMSELVES: redeem_therapist_code().
  if new.b2c_profile_id = v_me then return new; end if;

  -- The clinician writing the record of somebody who ASKED FOR THEM: a
  -- booking that person made in their agenda, or a session request this
  -- clinician is allowed to read (the same company scope as sr_therapist_read).
  if new.therapist_id = v_me and (
       exists (select 1 from appointments a
                where a.therapist_id = new.therapist_id
                  and a.profile_id = new.b2c_profile_id)
       or exists (select 1 from session_requests sr
                   where sr.profile_id = new.b2c_profile_id
                     and (sr.claimed_by = new.therapist_id
                          or (sr.status = 'open' and (
                                sr.company_id is null
                                or exists (select 1 from company_therapists ct
                                            where ct.company_id = sr.company_id
                                              and ct.therapist_id = new.therapist_id)))))
     ) then
    return new;
  end if;

  raise exception 'a clinician holds a record only for a person who asked for them'
    using errcode = 'P0001', hint = 'LINK_NOT_YOURS';
end $$;
drop trigger if exists patients_link_is_the_persons_own on patients;
create trigger patients_link_is_the_persons_own
  before insert or update on patients
  for each row execute function patients_link_is_the_persons_own();

-- ---------------------------------------------------------------------------
-- 4. An employer never adds a name to its own list
--
-- CLAUDE.md: "An employer never adds a name itself." The HR policy was
-- `for all`, which let HR insert any therapist uuid — and then
-- `public_therapists()` offered another customer's clinician to its
-- employees. Removal stays; reading already goes through
-- hr_company_therapists() (supabase/50), and `company_therapists_read`
-- still covers the company's own SELECT.
-- ---------------------------------------------------------------------------
drop policy if exists company_therapists_hr on company_therapists;
create policy company_therapists_hr on company_therapists
  for delete using (is_hr() and company_id = my_company_id());

-- ---------------------------------------------------------------------------
-- 5. A request belongs to the company whose clinician reads it
--
-- supabase/49: a therapist serves the company that registered them. A request
-- carrying a company is therefore readable and claimable only by a clinician
-- on that company's list.
--
-- `company_id` is NULLABLE on this table, and a request with no company is
-- left exactly as it was rather than hidden from everyone — who should answer
-- those is a question for the owner, not something to decide in a policy.
-- ---------------------------------------------------------------------------
drop policy if exists sr_therapist_read on session_requests;
create policy sr_therapist_read on session_requests
  for select using (
    is_approved_therapist()
    and (
      session_requests.company_id is null
      or exists (
        select 1 from company_therapists ct
         where ct.company_id = session_requests.company_id
           and ct.therapist_id = current_profile()
      )
    )
  );

drop policy if exists sr_therapist_claim on session_requests;
create policy sr_therapist_claim on session_requests
  for update using (
    is_approved_therapist()
    and (
      session_requests.company_id is null
      or exists (
        select 1 from company_therapists ct
         where ct.company_id = session_requests.company_id
           and ct.therapist_id = current_profile()
      )
    )
  )
  with check (claimed_by = current_profile());

-- ---------------------------------------------------------------------------
-- 6. The appointment rule holds on UPDATE too
--
-- The function is unchanged; only when it fires. Booking an allowed clinician
-- and then PATCHing therapist_id was enough to land a row, with a chosen
-- patient_name, in any clinician's agenda.
-- ---------------------------------------------------------------------------
drop trigger if exists appointments_only_our_therapists on appointments;
create trigger appointments_only_our_therapists
  before insert or update of therapist_id, profile_id on appointments
  for each row execute function appointments_only_our_therapists();

-- ---------------------------------------------------------------------------
-- 7. Switched off means switched off — for HR, for sales, for a clinician
--
-- What script 44 did for is_admin(). `active` defaults to true, so this only
-- reaches an account somebody deliberately switched off in the console.
-- ---------------------------------------------------------------------------
create or replace function is_hr() returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from profiles
                     where auth_uid = auth.uid() and role = 'hr_admin'
                       and coalesce(active, true)) $$;

create or replace function is_sales() returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from profiles
                     where auth_uid = auth.uid() and role::text = 'sales'
                       and coalesce(active, true)) $$;

create or replace function is_approved_therapist() returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from therapists t
                    join profiles p on p.id = t.id
                    where p.auth_uid = auth.uid() and t.status = 'approved'
                      and coalesce(p.active, true)) $$;

-- ---------------------------------------------------------------------------
-- 8. The internal helpers are not an API
--
-- Each of these is SECURITY DEFINER, takes a user id as a parameter and has no
-- caller check, because it was written to be called BY another function that
-- had already decided who was asking. On Supabase the grant lives on `anon`
-- and `authenticated`, not on `public`, so `revoke … from public` alone left
-- every one of them reachable over /rest/v1/rpc.
--
-- Checked before writing this: none of the ten is called from src/ by rpc(),
-- so nothing in the app loses a call. `professional_card()` and
-- `booked_times()` ARE called from the client and are deliberately left as
-- they are.
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
  sig text;
begin
  for f, sig in
    select * from (values
      ('gam_user_metrics',               'uuid'),
      ('gam_my_minutes',                 ''),
      ('gam_addon_company',              'uuid'),
      ('gam_pathway_challenge_progress', 'uuid, text'),
      ('gam_collective_check',           'uuid, text'),
      ('gam_benefit_available',          'uuid, uuid'),
      ('gam_multiplier_at',              'uuid, timestamptz'),
      ('gam_geo_consented',              'uuid'),
      ('gam_in_challenge_scope',         'uuid, uuid'),
      ('gam_company_addon',              'text')
    ) as t(f, sig)
  loop
    -- The signature is not asserted: whatever overloads exist, every one of
    -- them loses the grant. A name that is not there is not an error either.
    begin
      execute format('revoke all on function %I from anon, authenticated', f);
    exception when undefined_function or undefined_object then
      raise notice 'skipped %, not present', f;
    end;
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- After running, these two should return nothing.
-- ---------------------------------------------------------------------------

-- Any therapist row that was self-approved before this script existed.
-- A row here is not proof of an attack: an admin approval looks the same from
-- the outside. It is a list worth READING, not acting on.
select t.id, p.name, p.email, t.status, t.approved_at, t.decided_at
  from therapists t
  join profiles p on p.id = t.id
 where t.status = 'approved' and t.approved_at is null and t.decided_at is null;

-- Any patient linked to a person whose own account never redeemed a code.
select pt.id, pt.name, pt.therapist_id, pt.b2c_profile_id
  from patients pt
 where pt.b2c_profile_id is not null
   and not exists (
     select 1 from company_therapists ct
      join profiles pr on pr.id = pt.b2c_profile_id
      where ct.therapist_id = pt.therapist_id and ct.company_id = pr.company_id
   );
