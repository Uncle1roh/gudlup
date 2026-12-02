-- ============================================================================
-- Good Loop — SCRIPT 49: a therapist belongs to the company that registered
--                        them, and to nobody else
--
-- Copy this whole file into the Supabase SQL editor and press Run.
-- Nothing to edit, nothing to uncomment. Safe to re-run.
-- Run supabase/47 first (it adds `companies.convention_type`).
--
-- ---------------------------------------------------------------------------
-- THE RULE, as the owner stated it on 2026-12-02
--
--   "A empresa fecha um contrato com a gente com acesso a terapeutas, ela tem
--    um ou mais terapeutas os quais fazem um treinamento com a gente, o
--    cadastro desses terapeutas pode ser feito a qualquer momento que o
--    contrato com a empresa foi fechado. Esses terapeutas ficam somente
--    disponíveis para a empresa que os registrou e só."
--
-- Four things, and the product already does three of them:
--
--   · the CONTRACT comes first — `companies.convention_type = 'self-use-plus'`
--     (script 47), which is what puts the Terapia stop in an employee's app;
--   · a therapist is VERIFIED BY US before anybody can book them —
--     `therapists.status = 'approved'`, the credential review in the console.
--     The training happens off the platform; the approval is its record here;
--   · they JOIN A COMPANY'S LIST whenever the company gives them an
--     activation code, at any time after the contract is signed. HR issues
--     the code in its own panel, the clinician redeems it in theirs
--     (`redeem_therapist_activation`). An employer can never add a name
--     itself, because a name typed by an employer is not a verified
--     clinician;
--   · AND THEY ARE OFFERED TO THAT COMPANY ALONE. This is the one the
--     database did not do.
--
-- WHAT WAS WRONG. `public_therapists()` had a transitional rule written into
-- it: a company that had enrolled nobody was shown EVERY approved therapist
-- on the platform, "so no tenant loses professional support the day this
-- ships". Under the rule above that is exactly backwards — a company that
-- has registered no therapist has none to offer, and another customer's
-- clinician is never an answer. There is also an older definition of the
-- same function in supabase/5-therapist-booking.sql with no company filter
-- at all; `create or replace` means whichever ran last is the live one, so a
-- database can be running either. This file settles it.
--
-- WHAT YOU WILL SEE AFTER RUNNING IT. An employee whose company has
-- registered no therapist opens "Encontrar um terapeuta" and reads "nenhum
-- terapeuta disponível pela sua empresa ainda — o seu RH pode convidar
-- profissionais". That is the honest state, and the last query below prints
-- which companies are in it so nobody has to find out from an employee.
--
-- NOBODY IN CARE IS CUT OFF. Every rule below steps aside when the clinician
-- and the person are already working together (a row in `patients`): a
-- contract that changes, or a therapist taken off a list, never ends a
-- treatment in progress from underneath it.
-- ============================================================================

-- For a database where script 47 has not been run yet: the column this file
-- reads. Identical to the one in 47, and harmless if it is already there.
alter table companies
  add column if not exists convention_type text not null default 'self-use';

-- ---------------------------------------------------------------------------
-- 1. Who an employee may book
-- ---------------------------------------------------------------------------
-- The therapists their own company registered, approved by us, with a live
-- account, on a contract that includes the therapist side. No company, no
-- list, or no contract → no rows, which is the correct answer and not a
-- failure.
create or replace function public_therapists()
  returns table (id uuid, name text, crp text, avatar_url text)
  language sql
  stable
  security definer
  set search_path = public
as $$
  select p.id, p.name, t.crp, p.avatar_url
    from company_therapists ct
    join companies c on c.id = ct.company_id
    join therapists t on t.id = ct.therapist_id
    join profiles p on p.id = t.id
   where ct.company_id = my_company_id()
     and c.status = 'active'
     and c.convention_type = 'self-use-plus'
     and t.status = 'approved'
     and p.active
$$;

revoke all on function public_therapists() from public;
grant execute on function public_therapists() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. A clinician's own connection code reaches their company's people
-- ---------------------------------------------------------------------------
-- `redeem_therapist_code` is the other door: the clinician hands a person a
-- code and that person types it in the app. It linked ANY account to ANY
-- therapist, which is the same leak by another route.
--
-- Idempotent as before — the same code typed twice links once — and a pair
-- that is already working together is returned untouched, whatever the
-- company says today.
create or replace function redeem_therapist_code(p_code text)
  returns table (patient_id uuid, therapist_id uuid, therapist_name text, crp text)
  language plpgsql volatile security definer set search_path = public as $$
declare
  v_me    uuid := current_profile();
  v_th    uuid;
  v_pid   uuid;
  v_name  text;
  v_co    text;
begin
  if v_me is null then
    raise exception 'not signed in';
  end if;

  select c.therapist_id into v_th
    from therapist_codes c
   where upper(c.code) = upper(trim(p_code)) and c.active;
  if v_th is null then
    raise exception 'unknown code';
  end if;

  -- Already in care together: nothing to check and nothing to change.
  select p.id into v_pid
    from patients p
   where p.therapist_id = v_th and p.b2c_profile_id = v_me
   limit 1;

  if v_pid is null then
    -- A NEW connection. The clinician has to be on this person's own
    -- company's list: a therapist is available to the company that
    -- registered them and to nobody else.
    select pr.company_id into v_co from profiles pr where pr.id = v_me;
    if v_co is null then
      raise exception 'this code belongs to a company''s therapist, and this account has no company code'
        using errcode = 'P0001', hint = 'NO_COMPANY';
    end if;
    if not exists (
      select 1 from company_therapists ct
       where ct.company_id = v_co and ct.therapist_id = v_th
    ) then
      raise exception 'this professional is not on your company''s list'
        using errcode = 'P0001', hint = 'NOT_YOUR_COMPANY_THERAPIST';
    end if;

    select p.name into v_name from profiles p where p.id = v_me;
    insert into patients (therapist_id, b2c_profile_id, name, reason)
    values (v_th, v_me, coalesce(v_name, 'Paziente'), 'Connected by code')
    returning id into v_pid;
  end if;

  return query
    select v_pid, v_th, p.name, t.crp
      from profiles p
      join therapists t on t.id = p.id
     where p.id = v_th;
end $$;

revoke all on function redeem_therapist_code(text) from public;
grant execute on function redeem_therapist_code(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. And the same rule on the booking itself
-- ---------------------------------------------------------------------------
-- The two doors above are what the app offers; this is what the database
-- accepts, so the rule holds when the app is bypassed and not only when a
-- screen is drawn. Steps aside for a pair already in care, so a treatment in
-- progress keeps its sessions whatever happens to the contract.
create or replace function appointments_only_our_therapists() returns trigger
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  v_co text;
begin
  if exists (
    select 1 from patients pt
     where pt.therapist_id = new.therapist_id and pt.b2c_profile_id = new.profile_id
  ) then
    return new;
  end if;

  select p.company_id into v_co from profiles p where p.id = new.profile_id;
  if v_co is null then
    raise exception 'an appointment needs a company that offers this professional'
      using errcode = 'P0001', hint = 'NO_COMPANY';
  end if;

  if not exists (
    select 1
      from company_therapists ct
      join companies c on c.id = ct.company_id
     where ct.company_id = v_co
       and ct.therapist_id = new.therapist_id
       and c.status = 'active'
       and c.convention_type = 'self-use-plus'
  ) then
    raise exception 'this professional is not on this company''s list'
      using errcode = 'P0001', hint = 'NOT_YOUR_COMPANY_THERAPIST';
  end if;

  return new;
end $$;

drop trigger if exists appointments_only_our_therapists on appointments;
create trigger appointments_only_our_therapists
  before insert on appointments
  for each row execute function appointments_only_our_therapists();

-- ---------------------------------------------------------------------------
-- 4. And the list itself is the company's own business
-- ---------------------------------------------------------------------------
-- The table was readable by anybody signed in, from the days when the
-- employee app read it directly; it goes through `public_therapists()` now.
-- Which clinicians a given customer works with is that customer's
-- information, so the row is visible to the company it belongs to, to the
-- clinician it names, and to us.
drop policy if exists company_therapists_read on company_therapists;
create policy company_therapists_read on company_therapists
  for select using (
    company_id = my_company_id()
    or therapist_id = current_profile()
    or is_admin()
  );

-- ---------------------------------------------------------------------------
-- Tell PostgREST the shape changed
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- What the rule means for the data you have today
-- ---------------------------------------------------------------------------

-- Every company on the therapist contract, and how many therapists it has
-- registered. A zero here is a company whose people will see an empty list
-- until it issues an activation code.
select c.id   as company_code,
       c.name,
       c.status,
       count(ct.therapist_id)                                    as therapists_registered,
       count(ct.therapist_id) filter (where t.status = 'approved'
                                        and p.active)            as bookable_today
  from companies c
  left join company_therapists ct on ct.company_id = c.id
  left join therapists t on t.id = ct.therapist_id
  left join profiles p on p.id = t.id
 where c.convention_type = 'self-use-plus'
 group by c.id, c.name, c.status
 order by bookable_today, c.name;

-- Therapists approved by us and registered by nobody. They are bookable
-- nowhere until a company gives them an activation code.
select p.name, p.email, t.status
  from therapists t
  join profiles p on p.id = t.id
 where t.status = 'approved'
   and not exists (select 1 from company_therapists ct where ct.therapist_id = t.id)
 order by p.name;

-- Pairs already in care across a company line. These keep working — the
-- rules above step aside for them — and this is simply who they are.
select pr.email      as person,
       pr.company_id as their_company,
       tp.name       as therapist,
       pt.created_at
  from patients pt
  join profiles pr on pr.id = pt.b2c_profile_id
  join profiles tp on tp.id = pt.therapist_id
 where pt.b2c_profile_id is not null
   and not exists (
     select 1 from company_therapists ct
      where ct.company_id = pr.company_id and ct.therapist_id = pt.therapist_id
   )
 order by pt.created_at desc;
