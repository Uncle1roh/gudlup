-- ============================================================================
-- What a self-registered account can and cannot make of itself.
--
-- Every assertion in this file FAILED against the schema as it stood on
-- 2026-12-03, which is why the file exists. The holes are described in
-- supabase/51; this is the proof that each one is shut, and the thing that
-- will say so again if a later policy reopens one.
--
-- Run by tools/db-gate.mjs on its own copy of a freshly built database.
-- ============================================================================

create or replace function pe_as(p_name text) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
                    coalesce((select auth_uid::text from profiles where name = p_name), ''), false)
$$;
create or replace function pe_nobody() returns void language sql as $$
  select set_config('request.jwt.claim.sub', '', false)
$$;
-- Runs a statement AS the authenticated role and reports how it was refused:
-- the hint if the guard set one, otherwise the SQLSTATE. '42501' is RLS.
create or replace function pe_try(p_sql text) returns text language plpgsql as $$
declare h text; st text;
begin
  set local role authenticated;
  execute p_sql;
  reset role;
  return 'ALLOWED';
exception when others then
  get stacked diagnostics h = pg_exception_hint, st = returned_sqlstate;
  return coalesce(nullif(h, ''), st);
end $$;

-- ---- the cast --------------------------------------------------------------
do $$
declare
  uid_att uuid := gen_random_uuid();   -- an ordinary person, up to no good
  uid_vic uuid := gen_random_uuid();   -- their victim
  uid_th  uuid := gen_random_uuid();   -- a clinician on ONE's list
  uid_hr  uuid := gen_random_uuid();   -- ONE's HR admin
  uid_off uuid := gen_random_uuid();   -- an HR admin switched off
  pid_th  uuid;
begin
  insert into companies (id, name, status, convention_type) values
    ('PE-ONE', 'Uma SA', 'active', 'self-use-plus'),
    ('PE-TWO', 'Dois SA', 'active', 'self-use-plus');
  -- ONE has approved exactly one address, and it is the victim's
  insert into company_members (company_id, email, enabled) values
    ('PE-ONE', 'victim@one.test', true),
    ('PE-TWO', 'other@two.test', true);

  insert into auth.users (id, email) values
    (uid_att, 'attacker@evil.test'),
    (uid_vic, 'victim@one.test'),
    (uid_th,  'clin@one.test'),
    (uid_hr,  'hr@one.test'),
    (uid_off, 'off@two.test');

  insert into profiles (auth_uid, role, name, email, company_id) values
    (uid_vic, 'b2c_user', 'pe-victim', 'victim@one.test', 'PE-ONE'),
    (uid_hr,  'hr_admin', 'pe-hr',     'hr@one.test',     'PE-ONE');
  insert into profiles (auth_uid, role, name, email, company_id, active) values
    (uid_off, 'hr_admin', 'pe-off',    'off@two.test',    'PE-TWO', false);
  insert into profiles (auth_uid, role, name, email) values
    (uid_th, 'therapist', 'pe-clin', 'clin@one.test') returning id into pid_th;
  insert into therapists (id, crp, status, approved_at)
       values (pid_th, 'CRP-1', 'approved', now());
  insert into company_therapists (company_id, therapist_id) values ('PE-ONE', pid_th);

  -- the attacker's own account, with their own address, no company
  insert into profiles (auth_uid, role, name, email)
       values (uid_att, 'b2c_user', 'pe-attacker', 'attacker@evil.test');
end $$;

-- ---- 1. a clinician cannot insert itself approved --------------------------
do $$
declare
  failures text := '';
  uid uuid := gen_random_uuid();
  pid uuid;
  r text;
begin
  insert into auth.users (id, email) values (uid, 'selfmade@evil.test');
  perform set_config('request.jwt.claim.sub', uid::text, false);
  -- a clinician, because the closed pilot refuses a b2c_user with no company
  -- (supabase/48) and this is the account that wants to approve itself anyway
  r := pe_try(format('insert into profiles (auth_uid, role, name, email) values (%L, %L, %L, %L)',
                     uid, 'therapist', 'pe-selfmade', 'selfmade@evil.test'));
  if r <> 'ALLOWED' then
    failures := failures || format(E'\n  a clinician account could not be created at all (%s)', r);
  end if;
  select id into pid from profiles where auth_uid = uid;

  -- the whole point: approved, by itself
  r := pe_try(format('insert into therapists (id, crp, status, approved_at) values (%L, %L, %L, now())',
                     pid, 'CRP-FAKE', 'approved'));
  if r = 'ALLOWED' then
    failures := failures || E'\n  an account inserted itself as an APPROVED therapist';
  end if;
  -- the same row, pending, is the ordinary sign-up and must still work
  r := pe_try(format('insert into therapists (id, crp) values (%L, %L)', pid, 'CRP-REAL'));
  if r <> 'ALLOWED' then
    failures := failures || format(E'\n  a clinician could not register as pending (%s)', r);
  end if;
  if (select status::text from therapists where id = pid) <> 'pending' then
    failures := failures || E'\n  the row that was created is not pending';
  end if;
  -- and status is still not self-served afterwards
  r := pe_try(format('update therapists set status = %L where id = %L', 'approved', pid));
  if r = 'ALLOWED' and (select status::text from therapists where id = pid) = 'approved' then
    failures := failures || E'\n  a clinician approved itself by UPDATE';
  end if;

  perform pe_nobody();
  if failures <> '' then raise exception 'self-approval:%', failures; end if;
  raise notice 'ok  : a clinician registers as pending, and cannot approve itself';
end $$;

-- ---- 2. the address a profile carries is the one that signed in -----------
-- The attacker holds attacker@evil.test and wants PE-ONE, which has approved
-- only victim@one.test. They send the victim's address in the profile row.
do $$
declare
  failures text := '';
  uid uuid := gen_random_uuid();
  r text;
begin
  insert into auth.users (id, email) values (uid, 'forger@evil.test');
  perform set_config('request.jwt.claim.sub', uid::text, false);
  r := pe_try(format(
    'insert into profiles (auth_uid, role, name, email, company_id) values (%L, %L, %L, %L, %L)',
    uid, 'b2c_user', 'pe-forger', 'victim@one.test', 'PE-ONE'));
  if r = 'ALLOWED' then
    failures := failures || E'\n  an approved address somebody else holds got an account into the company';
  elsif r <> 'COMPANY_NOT_APPROVED' then
    failures := failures || format(E'\n  refused, but not by the roster guard (%s)', r);
  end if;
  if exists (select 1 from profiles where auth_uid = uid) then
    failures := failures || E'\n  the forged profile row survived';
  end if;

  -- the victim, with their own address, still gets in
  perform set_config('request.jwt.claim.sub',
    (select auth_uid::text from profiles where name = 'pe-victim'), false);
  perform pe_nobody();

  -- and an address cannot be rewritten to an approved one after the fact
  perform set_config('request.jwt.claim.sub',
    (select auth_uid::text from profiles where name = 'pe-attacker'), false);
  r := pe_try(format('update profiles set email = %L where auth_uid = %L',
                     'victim@one.test',
                     (select auth_uid from profiles where name = 'pe-attacker')));
  if (select email from profiles where name = 'pe-attacker') = 'victim@one.test' then
    failures := failures || E'\n  an account rewrote its address to an approved one';
  end if;

  perform pe_nobody();
  if failures <> '' then raise exception 'address forgery:%', failures; end if;
  raise notice 'ok  : the address judged is the address that signed in';
end $$;

-- ---- 3. a person connects themselves, and nobody connects them ------------
do $$
declare
  failures text := '';
  vic uuid;
  att uuid;
  ask uuid;
  r text;
begin
  select id into vic from profiles where name = 'pe-victim';
  -- patients.therapist_id has a foreign key to therapists, so the actor here
  -- is a REAL clinician: the link guard is the only thing between one of them
  -- and any person's self-use sessions.
  select id into att from profiles where name = 'pe-clin';
  perform pe_as('pe-clin');

  -- pointing a patient row at somebody else is the whole attack
  r := pe_try(format(
    'insert into patients (therapist_id, b2c_profile_id, name, reason) values (%L, %L, %L, %L)',
    att, vic, 'mine now', 'x'));
  if r = 'ALLOWED' then
    failures := failures || E'\n  a clinician made another person its patient';
  elsif r <> 'LINK_NOT_YOURS' then
    failures := failures || format(E'\n  refused, but not by the link guard (%s)', r);
  end if;

  -- a private patient with no Good Loop account behind it still works
  r := pe_try(format(
    'insert into patients (therapist_id, name, reason) values (%L, %L, %L)',
    att, 'private', 'x'));
  if r <> 'ALLOWED' then
    failures := failures || format(E'\n  a patient with no account behind it was refused (%s)', r);
  end if;

  -- nor can that row be re-pointed at somebody afterwards
  r := pe_try(format('update patients set b2c_profile_id = %L where therapist_id = %L and name = %L',
                     vic, att, 'private'));
  if exists (select 1 from patients where therapist_id = att and b2c_profile_id = vic) then
    failures := failures || E'\n  an existing patient row was re-pointed at another person';
  end if;

  -- and the legitimate path still runs: the PERSON redeems the clinician's code
  perform pe_nobody();
  insert into therapist_codes (therapist_id, code, active)
       values ((select id from profiles where name = 'pe-clin'), 'PE-CODE-1', true);
  perform pe_as('pe-victim');
  set local role authenticated;
  perform redeem_therapist_code('PE-CODE-1');
  reset role;
  if not exists (select 1 from patients
                  where b2c_profile_id = vic
                    and therapist_id = (select id from profiles where name = 'pe-clin')) then
    failures := failures || E'\n  the person could no longer connect themselves with a code';
  end if;

  -- THE TWO PLACES A CLINICIAN LEGITIMATELY WRITES SOMEBODY ELSE'S ID, which
  -- the first draft of the guard refused: "only your own id" is not the rule.
  -- Both are real call sites, and the first swallows its own error, so it
  -- failed in silence until a probe database was asked the question directly.

  -- (1) patientForAppointment (supabase.ts:625): the person books a time in
  --     this clinician's agenda, and the clinician opens the booking.
  perform pe_as('pe-victim');
  r := pe_try(format(
    'insert into appointments (therapist_id, profile_id, patient_name, company_id, starts_at)
     values (%L, %L, %L, %L, now() + interval ''1 day'')',
    att, vic, 'Victim', 'PE-ONE'));
  if r <> 'ALLOWED' then
    failures := failures || format(E'\n  the person could not book a time at all (%s)', r);
  end if;
  perform pe_as('pe-clin');
  r := pe_try(format(
    'insert into patients (therapist_id, b2c_profile_id, name, reason) values (%L, %L, %L, %L)',
    att, vic, 'Victim', 'Scheduled session'));
  if r <> 'ALLOWED' then
    failures := failures || format(
      E'\n  a clinician could not open the booking the person made (%s)', r);
  end if;

  -- (2) acceptSessionRequest (supabase.ts:840): the person asks for a session,
  --     and a clinician who may read that request accepts it.
  select id into ask from profiles where name = 'pe-attacker';
  perform pe_as('pe-attacker');
  r := pe_try(format(
    'insert into session_requests (profile_id, requester_name, requester_email) values (%L, %L, %L)',
    ask, 'pe-attacker', 'attacker@evil.test'));
  if r <> 'ALLOWED' then
    failures := failures || format(E'\n  the person could not ask for a session (%s)', r);
  end if;
  perform pe_as('pe-clin');
  r := pe_try(format(
    'insert into patients (therapist_id, b2c_profile_id, name, reason) values (%L, %L, %L, %L)',
    att, ask, 'Asked', 'asked for a session'));
  if r <> 'ALLOWED' then
    failures := failures || format(
      E'\n  a clinician could not accept a request the person opened (%s)', r);
  end if;

  perform pe_nobody();
  if failures <> '' then raise exception 'patient linking:%', failures; end if;
  raise notice 'ok  : a person asks; a clinician holds the record; nobody else does';
end $$;

-- ---- 4. an employer removes a clinician, and never adds one ---------------
do $$
declare
  failures text := '';
  clin uuid;
  spare uuid;
  uid uuid := gen_random_uuid();
  r text;
begin
  select id into clin from profiles where name = 'pe-clin';
  -- A clinician on NOBODY's list. (company_id, therapist_id) is the primary key,
  -- so offering one already on the list is refused by the key rather than by the
  -- policy — which is how this block came to pass against the very schema it is
  -- here to indict.
  insert into auth.users (id, email) values (uid, 'spare@nowhere.test');
  insert into profiles (auth_uid, role, name, email)
       values (uid, 'therapist', 'pe-spare', 'spare@nowhere.test') returning id into spare;
  insert into therapists (id, crp, status, approved_at) values (spare, 'CRP-S', 'approved', now());
  perform pe_as('pe-hr');

  r := pe_try(format('insert into company_therapists (company_id, therapist_id) values (%L, %L)',
                     'PE-TWO', spare));
  if exists (select 1 from company_therapists where company_id = 'PE-TWO' and therapist_id = spare) then
    failures := failures || E'\n  HR added a clinician to ANOTHER company''s list';
  end if;
  r := pe_try(format('insert into company_therapists (company_id, therapist_id) values (%L, %L)',
                     'PE-ONE', spare));
  if exists (select 1 from company_therapists where company_id = 'PE-ONE' and therapist_id = spare) then
    failures := failures || E'\n  HR added a clinician to its OWN list, with no activation code';
  end if;

  -- HR still reads its own list, and still removes
  if (select count(*) from (select 1 from company_therapists where company_id = 'PE-ONE') x) <> 1 then
    failures := failures || E'\n  HR cannot see its own list any more';
  end if;
  r := pe_try(format('delete from company_therapists where company_id = %L and therapist_id = %L',
                     'PE-ONE', clin));
  if r <> 'ALLOWED' or exists (select 1 from company_therapists where company_id = 'PE-ONE') then
    failures := failures || format(E'\n  HR could no longer remove a clinician (%s)', r);
  end if;
  insert into company_therapists (company_id, therapist_id) values ('PE-ONE', clin);

  perform pe_nobody();
  if failures <> '' then raise exception 'the employer''s list:%', failures; end if;
  raise notice 'ok  : an employer removes a clinician and never adds one';
end $$;

-- ---- 5. a request is read by the company whose clinician it is ------------
do $$
declare
  failures text := '';
  who text;
begin
  perform pe_nobody();
  insert into session_requests (profile_id, company_id, requester_name, requester_email, note)
    values ((select id from profiles where name = 'pe-victim'), 'PE-ONE', 'Victim', 'victim@one.test', 'mine'),
           ((select id from profiles where name = 'pe-victim'), 'PE-TWO', 'Other',  'other@two.test',  'not mine');

  -- Named, not counted: a count breaks when another block adds a row and says
  -- nothing about WHICH request leaked. 'pe-attacker' is the company-less
  -- request block 3 opened, and it is deliberately still readable — who
  -- answers a request with no company behind it is the owner's question, not
  -- something supabase/51 decided in a policy.
  perform pe_as('pe-clin');
  set local role authenticated;
  -- collate "C": the order is the proof's, not the install's locale.
  select coalesce(string_agg(requester_name, ',' order by requester_name collate "C"), '(none)')
    into who from session_requests;
  reset role;
  if who <> 'Victim,pe-attacker' then
    failures := failures || format(
      E'\n  the clinician reads %s, expected PE-ONE''s request and the company-less one', who);
  end if;

  perform pe_nobody();
  if failures <> '' then raise exception 'session requests:%', failures; end if;
  raise notice 'ok  : a clinician reads its own company''s requests, and no other company''s';
end $$;

-- ---- 6. an appointment cannot be moved to another clinician --------------
do $$
declare
  failures text := '';
  other uuid;
  uid uuid := gen_random_uuid();
  appt uuid;
  r text;
begin
  perform pe_nobody();
  -- a second clinician, on NOBODY's list
  insert into auth.users (id, email) values (uid, 'clin2@two.test');
  insert into profiles (auth_uid, role, name, email) values (uid, 'therapist', 'pe-clin2', 'clin2@two.test')
    returning id into other;
  insert into therapists (id, crp, status, approved_at) values (other, 'CRP-2', 'approved', now());

  insert into appointments (profile_id, therapist_id, starts_at, patient_name, company_id)
    values ((select id from profiles where name = 'pe-victim'),
            (select id from profiles where name = 'pe-clin'),
            now() + interval '1 day', 'Victim', 'PE-ONE')
    returning id into appt;

  perform pe_as('pe-victim');
  r := pe_try(format('update appointments set therapist_id = %L where id = %L', other, appt));
  if (select therapist_id from appointments where id = appt) = other then
    failures := failures || E'\n  an appointment was moved into another clinician''s agenda';
  end if;

  perform pe_nobody();
  if failures <> '' then raise exception 'appointments:%', failures; end if;
  raise notice 'ok  : the company rule on an appointment holds on UPDATE too';
end $$;

-- ---- 7. switched off means switched off ----------------------------------
do $$
declare failures text := '';
begin
  perform pe_as('pe-off');
  set local role authenticated;
  if is_hr() then failures := failures || E'\n  a switched-off HR admin still passes is_hr()'; end if;
  reset role;
  perform pe_as('pe-hr');
  set local role authenticated;
  if not is_hr() then failures := failures || E'\n  a live HR admin stopped passing is_hr()'; end if;
  reset role;

  perform pe_nobody();
  update profiles set active = false where name = 'pe-clin';
  perform pe_as('pe-clin');
  set local role authenticated;
  if is_approved_therapist() then
    failures := failures || E'\n  a switched-off clinician still passes is_approved_therapist()';
  end if;
  reset role;
  perform pe_nobody();
  update profiles set active = true where name = 'pe-clin';

  if failures <> '' then raise exception 'active:%', failures; end if;
  raise notice 'ok  : an account switched off in the console loses its predicate';
end $$;

-- ---- 8. the internal helpers are not an API ------------------------------
do $$
declare
  failures text := '';
  f text;
  sig text;
begin
  for f, sig in
    select * from (values
      ('gam_user_metrics', 'uuid'),
      ('gam_addon_company', 'uuid'),
      ('gam_pathway_challenge_progress', 'uuid, text'),
      ('gam_collective_check', 'uuid'),
      ('gam_benefit_available', 'uuid, uuid'),
      ('gam_multiplier_at', 'uuid, timestamptz'),
      ('gam_geo_consented', 'uuid'),
      ('gam_in_challenge_scope', 'uuid, challenges, timestamptz'),
      ('gam_company_addon', 'text'),
      ('gam_my_minutes', 'uuid, date, boolean')
    ) as t(f, sig)
  loop
    if to_regprocedure(format('%s(%s)', f, sig)) is null then
      failures := failures || format(E'\n  %s(%s) is not there — the proof is naming the wrong signature', f, sig);
    elsif has_function_privilege('authenticated', format('%s(%s)', f, sig), 'execute') then
      failures := failures || format(E'\n  %s is callable by authenticated over /rest/v1/rpc', f);
    end if;
  end loop;
  -- the two that ARE the client's, deliberately
  if not has_function_privilege('authenticated', 'booked_times(uuid, timestamptz, timestamptz)', 'execute') then
    failures := failures || E'\n  booked_times stopped being callable, and the client calls it';
  end if;
  if failures <> '' then raise exception 'rpc surface:%', failures; end if;
  raise notice 'ok  : the internal helpers lost the client grant; the client''s own kept it';
end $$;

drop function pe_as(text);
drop function pe_nobody();
drop function pe_try(text);
