-- ============================================================================
-- A company and its clinicians: what HR can read, what it cannot, and the
-- second activation code that used to be swallowed.
--
-- Every assertion here failed before supabase/50, against this same fresh
-- database — that is why the file exists. Run by tools/db-gate.mjs on its own
-- copy.
-- ============================================================================

create or replace function ct_as(p_name text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce((select auth_uid::text from profiles where name = p_name), ''), false)
$$;
create or replace function ct_hint(p_sql text) returns text language plpgsql as $$
declare h text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics h = pg_exception_hint;
  return coalesce(nullif(h, ''), sqlerrm);
end $$;

do $$
begin
  insert into companies (id, name, status, convention_type) values
    ('CT-ONE', 'Primeira SA', 'active', 'self-use-plus'),
    ('CT-TWO', 'Segunda SA',  'active', 'self-use-plus');
  insert into profiles (auth_uid, role, name, company_id) values
    (gen_random_uuid(), 'hr_admin', 'ct-hr-one', 'CT-ONE'),
    (gen_random_uuid(), 'hr_admin', 'ct-hr-two', 'CT-TWO');
  insert into profiles (auth_uid, role, name, email) values
    (gen_random_uuid(), 'admin', 'ct-admin', 'ct-admin@goodloop.app');
end $$;

-- ---- a clinician can register at all ---------------------------------------
-- The door creates the profile and the credential row, as the signed-in
-- person, with no company and no code. If this ever stops working, no
-- clinician can join the product at all.
do $$
declare
  failures text := '';
  uid uuid := gen_random_uuid();
  pid uuid;
begin
  insert into auth.users (id, email) values (uid, 'clin1@ct.test');
  perform set_config('request.jwt.claim.sub', uid::text, false);
  set local role authenticated;
  insert into profiles (auth_uid, role, name, email)
       values (uid, 'therapist', 'Dra Uma', 'clin1@ct.test')
    returning id into pid;
  insert into therapists (id, crp, status) values (pid, '', 'pending');
  reset role;
  if not exists (select 1 from therapists where id = pid) then
    failures := failures || E'\n  the credential row was not created';
  end if;
  perform set_config('request.jwt.claim.sub', '', false);
  if failures <> '' then raise exception 'clinician registration failed:%', failures; end if;
  raise notice 'ok  : a clinician registers with no company and no code';
end $$;

-- ---- what HR reads about its own list --------------------------------------
do $$
declare
  failures text := '';
  tid uuid := (select id from profiles where name = 'Dra Uma');
  n int;
  r text;
begin
  update therapists set crp = '06/158342', status = 'approved' where id = tid;
  insert into company_therapists (company_id, therapist_id) values ('CT-ONE', tid);

  perform ct_as('ct-hr-one');
  set local role authenticated;
  -- the list itself, which is what was empty
  select count(*) into n from hr_company_therapists();
  if n <> 1 then failures := failures || format(E'\n  HR sees %s clinicians, not 1', n); end if;
  if not exists (select 1 from hr_company_therapists() where name = 'Dra Uma' and crp = '06/158342' and status = 'approved') then
    failures := failures || E'\n  the row came back without the name, the number or the status';
  end if;
  -- and the raw tables are STILL shut, which is the point of the function
  select count(*) into n from therapists;
  if n <> 0 then failures := failures || E'\n  HR can read the therapists table directly'; end if;
  select count(*) into n from profiles where name = 'Dra Uma';
  if n <> 0 then failures := failures || E'\n  HR can read a clinician profile directly'; end if;
  reset role;

  -- another customer's list is not readable, however it is asked for
  perform ct_as('ct-hr-two');
  set local role authenticated;
  select count(*) into n from hr_company_therapists();
  if n <> 0 then failures := failures || E'\n  a company with nobody on its list sees somebody'; end if;
  reset role;
  r := ct_hint($q$select * from hr_company_therapists('CT-ONE')$q$);
  if r <> 'HR_ONLY' then failures := failures || format(E'\n  HR read another company list by naming it (%s)', r); end if;

  -- an employee never reaches it
  perform ct_as('Dra Uma');
  r := ct_hint($q$select * from hr_company_therapists('CT-ONE')$q$);
  if r <> 'HR_ONLY' then failures := failures || format(E'\n  a clinician reached the HR list (%s)', r); end if;

  -- an admin may ask about any company
  perform ct_as('ct-admin');
  select count(*) into n from hr_company_therapists('CT-ONE');
  if n <> 1 then failures := failures || E'\n  an admin cannot read a company list'; end if;

  perform ct_as('');
  if failures <> '' then raise exception 'the HR list failed:%', failures; end if;
  raise notice 'ok  : HR reads its own list with names; the tables behind it stay shut';
end $$;

-- ---- the activation codes, with who redeemed them --------------------------
do $$
declare
  failures text := '';
  tid uuid := (select id from profiles where name = 'Dra Uma');
begin
  insert into therapist_activation_codes (code, company_id, used_by, used_at)
       values ('CT-USED-1', 'CT-ONE', tid, now());
  perform ct_as('ct-hr-one');
  set local role authenticated;
  if not exists (select 1 from hr_therapist_activation_codes() where code = 'CT-USED-1' and used_by_name = 'Dra Uma') then
    failures := failures || E'\n  a used code does not say who redeemed it';
  end if;
  reset role;
  perform ct_as('ct-hr-two');
  set local role authenticated;
  if exists (select 1 from hr_therapist_activation_codes() where code = 'CT-USED-1') then
    failures := failures || E'\n  one company read another company''s codes';
  end if;
  reset role;
  perform ct_as('');
  if failures <> '' then raise exception 'the codes list failed:%', failures; end if;
  raise notice 'ok  : a used code names the clinician who redeemed it, to its own company only';
end $$;

-- ---- a second code for a company the clinician is already on ---------------
do $$
declare
  failures text := '';
  tid uuid := (select id from profiles where name = 'Dra Uma');
  uid uuid := (select auth_uid from profiles where name = 'Dra Uma');
  r1 text; r2 text; r3 text; n int;
begin
  delete from company_therapists where therapist_id = tid;
  delete from therapist_activation_codes where company_id in ('CT-ONE', 'CT-TWO');
  insert into therapist_activation_codes (code, company_id) values
    ('CT-A', 'CT-ONE'), ('CT-B', 'CT-ONE'), ('CT-C', 'CT-TWO');

  perform set_config('request.jwt.claim.sub', uid::text, false);
  set local role authenticated;
  r1 := redeem_therapist_activation('CT-A');
  r2 := redeem_therapist_activation('CT-B');
  -- the clinician's OWN code again: pressing the button twice is not a
  -- duplicate, and must stay idempotent
  r3 := redeem_therapist_activation('CT-A');
  reset role;

  if r1 <> 'OK:CT-ONE' then failures := failures || format(E'\n  the first code did not work (%s)', r1); end if;
  if r2 <> 'ALREADY_ON_LIST' then failures := failures || format(E'\n  a second code was not refused (%s)', r2); end if;
  if r3 <> 'OK:CT-ONE' then failures := failures || format(E'\n  the clinician''s own code stopped being idempotent (%s)', r3); end if;

  select count(*) into n from therapist_activation_codes where company_id = 'CT-ONE' and used_at is not null;
  if n <> 1 then failures := failures || format(E'\n  %s codes were spent, not 1 — the refused one was burned', n); end if;
  select count(*) into n from company_therapists where therapist_id = tid;
  if n <> 1 then failures := failures || format(E'\n  the clinician is on %s lists, not 1', n); end if;

  -- ANOTHER company's code is a different matter entirely: one clinician may
  -- attend several customers (owner, 2026-12-02), on one account.
  perform set_config('request.jwt.claim.sub', uid::text, false);
  set local role authenticated;
  r1 := redeem_therapist_activation('CT-C');
  reset role;
  if r1 <> 'OK:CT-TWO' then failures := failures || format(E'\n  a second COMPANY was refused (%s)', r1); end if;
  select count(*) into n from company_therapists where therapist_id = tid;
  if n <> 2 then failures := failures || format(E'\n  the clinician is on %s lists, not 2', n); end if;

  perform set_config('request.jwt.claim.sub', '', false);
  if failures <> '' then raise exception 'the activation codes failed:%', failures; end if;
  raise notice 'ok  : a second code for the same company is refused and left unused; another company is not';
end $$;
